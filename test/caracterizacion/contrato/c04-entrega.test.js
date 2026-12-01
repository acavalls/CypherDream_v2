/*
 * Congelación ON-CHAIN: entrega de IV y clave cifradas.
 *
 * Reglas: RN-22, RN-24, RN-25, RN-26, RN-27. Anomalía A-06 (lectura
 * universal de los secretos). Evidencia: Marketplace.sol:190-212
 * (passwordUpload, rejectPassword), 214-221 (allowWithdrawal),
 * 499-525 (estados y lecturas), 391-400 (registerPublicKey).
 *
 * Método: ejecución del bytecode real en la EVM ya instalada con
 * timestamps controlados (2026-12-01).
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES, WEI, ethUtil } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

const X = '0x' + 'b1'.repeat(32); // flujo normal
const Y = '0x' + 'b2'.repeat(32); // sin clave pública del comprador
const Z = '0x' + 'b3'.repeat(32); // flujo con rechazo

async function preparar() {
  const m = await mundo();
  await m.llamar({ de: 'vendedorA', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
  await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address', 'uint256'], args: [DIRECCIONES.vendedorA.hex, 0] });
  for (const id of [X, Y, Z]) {
    const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [id, WEI.dosETH] });
    assert.strictEqual(r.ok, true, 'preparación: registro');
  }
  // Compras: X en t=4000, Y en t=4050, Z en t=4100.
  for (const [id, t] of [[X, 4000], [Y, 4050], [Z, 4100]]) {
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [id, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: t,
    });
    assert.strictEqual(r.ok, true, 'preparación: compra de ' + id.slice(0, 8));
  }
  // Clave pública del comprador solo para X.
  const r = await m.llamar({
    de: 'comprador',
    funcion: 'registerPublicKey',
    tipos: ['address', 'bytes32', 'string'],
    args: [DIRECCIONES.vendedorA.hex, X, 'clavePublicaComprador'],
  });
  assert.strictEqual(r.ok, true, 'preparación: clave pública');
  return m;
}

let preparado = null;
function base() {
  if (!preparado) preparado = preparar();
  return preparado;
}

describe('c04-entrega: RN-22 — la clave pública es condición de la UI, no del contrato', function () {
  it('CONGELA comportamiento actual (RN-22): el contrato PERMITE enviar la contraseña aunque el comprador no haya registrado clave pública', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, Y, 'IVsinClave=', 'claveSinClave='],
      timestamp: 4200,
    });
    assert.strictEqual(r.ok, true);
    const estado = await m.leer({
      de: 'owner',
      funcion: 'getPasswordUploadStatus',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, Y],
    });
    assert.strictEqual(m.uint(estado), '1');
  });

  it('CONGELA comportamiento actual (RN-22): getPublicKey de quien no la registró devuelve ""', async function () {
    const m = await base();
    const pk = await m.leer({ de: 'owner', funcion: 'getPublicKey', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    assert.strictEqual(m.decodificar(['string'], pk)[0], '');
  });
});

describe('c04-entrega: RN-24 — la contraseña se envía una sola vez por deal', function () {
  it('CONGELA comportamiento actual (RN-24): el primer passwordUpload prospera y registra IV y clave', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, X, 'IVdePrueba=', 'keyDePrueba='],
      timestamp: 4300,
    });
    assert.strictEqual(r.ok, true);
    const iv = await m.leer({
      de: 'owner',
      funcion: 'getEncryptedIV',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    const key = await m.leer({
      de: 'owner',
      funcion: 'getEncryptedKey',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    assert.strictEqual(m.decodificar(['string'], iv)[0], 'IVdePrueba=');
    assert.strictEqual(m.decodificar(['string'], key)[0], 'keyDePrueba=');
  });

  it('CONGELA comportamiento actual (RN-24): el segundo passwordUpload de la misma deal revierte', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, X, 'IVdeNueva=', 'keyDeNueva='],
      timestamp: 4301,
    });
    assert.strictEqual(r.ok, false);
    // Y la primera entrega sigue intacta:
    const iv = await m.leer({
      de: 'owner',
      funcion: 'getEncryptedIV',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    assert.strictEqual(m.decodificar(['string'], iv)[0], 'IVdePrueba=');
  });
});

describe('c04-entrega: RN-25 — el reloj del vendedor arranca al enviar la contraseña', function () {
  it('CONGELA comportamiento actual (RN-25): el checkpoint del owner es el timestamp del BLOQUE del passwordUpload', async function () {
    const m = await base();
    const r = await m.leer({
      de: 'owner',
      funcion: 'getWithdrawalCheckpointStartOwner',
      tipos: ['bytes32', 'address', 'address'],
      args: [X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(r), '4300');
  });
});

describe('c04-entrega: RN-26/A-06 — los secretos son legibles por cualquiera', function () {
  it('CONGELA comportamiento actual (A-06/RN-26): un tercero SIN relación con la deal lee la IV y la clave cifradas', async function () {
    const m = await base();
    const iv = await m.leer({
      de: 'tercero',
      funcion: 'getEncryptedIV',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    const key = await m.leer({
      de: 'tercero',
      funcion: 'getEncryptedKey',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    assert.strictEqual(m.decodificar(['string'], iv)[0], 'IVdePrueba=');
    assert.strictEqual(m.decodificar(['string'], key)[0], 'keyDePrueba=');
  });

  it('CONGELA comportamiento actual (RN-26): antes de la entrega la IV es "" y la clave ""', async function () {
    const m = await base();
    const iv = await m.leer({
      de: 'tercero',
      funcion: 'getEncryptedIV',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, Z],
    });
    const key = await m.leer({
      de: 'tercero',
      funcion: 'getEncryptedKey',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, Z],
    });
    assert.strictEqual(m.decodificar(['string'], iv)[0], '');
    assert.strictEqual(m.decodificar(['string'], key)[0], '');
  });
});

describe('c04-entrega: RN-27 — la autorización del comprador es opcional pero exigible', function () {
  it('CONGELA comportamiento actual (RN-27): allowWithdrawal SIN contraseña enviada revierte', async function () {
    const m = await base();
    const r = await m.llamar({ de: 'comprador', funcion: 'allowWithdrawal', tipos: ['bytes32'], args: [Z], timestamp: 4400 });
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento actual (RN-27): allowWithdrawal con contraseña enviada prospera y es irreversible', async function () {
    const m = await base();
    const r = await m.llamar({ de: 'comprador', funcion: 'allowWithdrawal', tipos: ['bytes32'], args: [X], timestamp: 4401 });
    assert.strictEqual(r.ok, true);
    const estado = await m.leer({
      de: 'owner',
      funcion: 'getWithdrawalStatus',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    assert.strictEqual(m.uint(estado), '1');
    // No existe función de retractación: repetir la autorización vuelve a
    // escribir true y NO revierte (idempotente, comportamiento real).
    const r2 = await m.llamar({ de: 'comprador', funcion: 'allowWithdrawal', tipos: ['bytes32'], args: [X], timestamp: 4402 });
    assert.strictEqual(r2.ok, true, 'segunda autorización prospera (reescritura idempotente)');
    const estado2 = await m.leer({
      de: 'owner',
      funcion: 'getWithdrawalStatus',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    assert.strictEqual(m.uint(estado2), '1');
  });

  it('CONGELA comportamiento actual (RN-27): la autorización no abre la puerta al RETIRO por sí sola... la abre (puerta 1)', async function () {
    // Nota: congelamos el comportamiento REAL observado en c05: con
    // autorización el vendedor retira sin esperar los 5 minutos.
    const m = await base();
    const estado = await m.leer({
      de: 'owner',
      funcion: 'getWithdrawalStatus',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
    });
    assert.strictEqual(m.uint(estado), '1');
  });
});
