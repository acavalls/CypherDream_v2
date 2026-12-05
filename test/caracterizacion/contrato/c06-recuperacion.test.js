/*
 * Congelación ON-CHAIN: recuperación de la custodia por el comprador.
 *
 * Reglas: RN-16, RN-31, RN-34, RN-36, RN-37. Evidencia:
 * blockchain/contracts/Marketplace.sol:368-390 (recoverTransactionBalance:
 * require de passwordSent==false y now >= custodia + periodo con `>=`
 * INCLUSIVO, devolución del 100 %, limpieza con swap-delete, fees intactas),
 * 196-212 (rejectPassword).
 *
 * Método: ejecución del bytecode real en la EVM ya instalada con
 * timestamps controlados (2026-12-01).
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES, WEI, abi, ethUtil } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

const R1 = '0x' + 'd1'.repeat(32); // sin entrega: frontera real de recuperación
const R2 = '0x' + 'd2'.repeat(32); // con entrega: recuperación imposible
const R3 = '0x' + 'd3'.repeat(32); // con rechazo: recuperación tras 5 días
const R4 = '0x' + 'd4'.repeat(32); // swap-delete en la lista del comprador
const R5 = '0x' + 'd5'.repeat(32); // swap-delete en la lista del comprador
const D  = '0x' + 'd6'.repeat(32); // retiro normal para congelar RN-31

async function preparar() {
  const m = await mundo();
  await m.llamar({ de: 'vendedorA', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
  await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
  for (const id of [R1, R2, R3, R4, R5, D]) {
    const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [id, WEI.dosETH] });
    assert.strictEqual(r.ok, true, 'preparación: registro');
  }
  const compras = [[R1, 7000], [R2, 7100], [R3, 7200], [R4, 7300], [R5, 7310], [D, 7400]];
  for (const [id, t] of compras) {
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [id, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: t,
    });
    assert.strictEqual(r.ok, true, 'preparación: compra ' + id.slice(0, 8));
  }
  const entregas = [[R2, 7150], [D, 7410]];
  for (const [id, t] of entregas) {
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, id, 'IV=', 'key='],
      timestamp: t,
    });
    assert.strictEqual(r.ok, true, 'preparación: entrega ' + id.slice(0, 8));
  }
  return m;
}

let preparado = null;
function base() {
  if (!preparado) preparado = preparar();
  return preparado;
}

async function recuperar(m, id, timestamp, quien) {
  const antes = await m.saldo(quien || 'comprador');
  const antesContrato = await m.saldoContrato();
  const r = await m.llamar({
    de: quien || 'comprador',
    funcion: 'recoverTransactionBalance',
    tipos: ['address', 'bytes32'],
    args: [DIRECCIONES.vendedorA.hex, id],
    timestamp,
  });
  const despues = await m.saldo(quien || 'comprador');
  return {
    r,
    delta: BigInt(despues) - BigInt(antes) + BigInt(r.gasUsed.toString()),
    deltaContrato: BigInt(antesContrato) - BigInt(await m.saldoContrato()),
  };
}

describe('c06-recuperacion: RN-34 — la frontera de 5 días es INCLUSIVA (>=)', function () {
  it('CONGELA comportamiento DESTINO (P1/P11): recuperar 1 segundo antes del límite (438999 = 7000 + 431999) revierte', async function () {
    const m = await base();
    const { r } = await recuperar(m, R1, 438999);
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento DESTINO (P1/P11): en el segundo EXACTO (439000 = 7000 + 432000) recupera el 100 % (2 ETH completos)', async function () {
    const m = await base();
    const { r, delta, deltaContrato } = await recuperar(m, R1, 439000);
    assert.strictEqual(r.ok, true, 'Marketplace.sol:373 usa now >= custodia + periodo: inclusivo');
    // A diferencia del retiro del vendedor (95 %), la recuperación
    // devuelve el 100 % de la custodia:
    assert.strictEqual(delta, BigInt(WEI.dosETH));
    assert.strictEqual(deltaContrato, BigInt(WEI.dosETH));
  });
});

describe('c06-recuperacion: RN-34 — con contraseña enviada la recuperación es imposible', function () {
  it('CONGELA comportamiento actual (RN-34): R2 (entregada en 7150) no se recupera NUNCA, ni pasado el plazo', async function () {
    const m = await base();
    const { r } = await recuperar(m, R2, 440000);
    assert.strictEqual(r.ok, false);
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [R2, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), WEI.dosETH);
  });
});

describe('c06-recuperacion: RN-37 — el rechazo borra la entrega y habilita la recuperación', function () {
  it('CONGELA comportamiento actual (RN-37): tras el rechazo del comprador, IV y clave quedan borradas ("")', async function () {
    const m = await base();
    // El comprador recibe una entrega «rápidas» en R3 para poder rechazar:
    const r1 = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, R3, 'IVR3=', 'keyR3='],
      timestamp: 7450,
    });
    assert.strictEqual(r1.ok, true);
    const r2 = await m.llamar({ de: 'comprador', funcion: 'rejectPassword', tipos: ['bytes32'], args: [R3], timestamp: 7460 });
    assert.strictEqual(r2.ok, true);
    const iv = await m.leer({
      de: 'tercero',
      funcion: 'getEncryptedIV',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, R3],
    });
    const key = await m.leer({
      de: 'tercero',
      funcion: 'getEncryptedKey',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, R3],
    });
    assert.strictEqual(m.decodificar(['string'], iv)[0], '');
    assert.strictEqual(m.decodificar(['string'], key)[0], '');
  });

  it('CONGELA comportamiento actual (RN-37/RN-24): tras el rechazo el vendedor NO puede reenviar la contraseña', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, R3, 'IVnueva=', 'keyNueva='],
      timestamp: 7470,
    });
    assert.strictEqual(r.ok, false, 'rejected ya es true: require de passwordUpload lo bloquea');
  });

  it('CONGELA comportamiento DESTINO (P1/P11): tras el rechazo la recuperación vuelve a ser posible al cumplirse el plazo (439200)', async function () {
    const m = await base();
    const { r } = await recuperar(m, R3, 439199);
    assert.strictEqual(r.ok, false, 'en el segundo anterior 439199 aún revierte');
    const { r: r2, delta: delta2 } = await recuperar(m, R3, 439200);
    assert.strictEqual(r2.ok, true);
    assert.strictEqual(delta2, BigInt(WEI.dosETH));
  });
});

describe('c06-recuperacion: RN-34 — solo el comprador puede recuperar', function () {
  it('CONGELA comportamiento actual (RN-34): un tercero no puede recuperar la custodia de otro (onlyBuyer)', async function () {
    const m = await base();
    const { r } = await recuperar(m, R5, 8000, 'tercero');
    assert.strictEqual(r.ok, false);
  });
});

describe('c06-recuperacion: RN-36 — la recuperación deshace el estado de la compra', function () {
  it('CONGELA comportamiento actual (RN-36): tras recuperar R4, isDataBuyer es false y el localizador del comprador se borra', async function () {
    const m = await base();
    const { r } = await recuperar(m, R4, 439300);
    assert.strictEqual(r.ok, true);
    const esComprador = await m.leer({
      de: 'owner',
      funcion: 'isDataBuyer',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, R4],
    });
    assert.strictEqual(m.uint(esComprador), '0');
    const localizador = await m.leer({
      de: 'owner',
      funcion: 'getBuyerTransactionsHistory',
      tipos: ['bytes32', 'address'],
      args: [R4, DIRECCIONES.comprador.hex],
    });
    assert.strictEqual(m.decodificar(['address'], localizador)[0].toString(16), '0'.repeat(40), 'delete del localizador');
  });

  it('CONGELA comportamiento actual (RN-36/RN-13): la lista del comprador pierde R4 con swap-delete: R5 pasa a su hueco', async function () {
    const m = await base();
    const lista = await m.leer({
      de: 'comprador',
      funcion: 'getBuyerDatasetsList',
      tipos: ['address'],
      args: [DIRECCIONES.comprador.hex],
    });
    const ids = abi.rawDecode(['bytes32[]'], lista)[0].map((b) => ethUtil.bufferToHex(b));
    assert.strictEqual(ids.includes(R4), false);
    assert.strictEqual(ids.includes(R5), true);
    // El histórico del vendedor también se vació del comprador:
    const historico = await m.leer({
      de: 'owner',
      funcion: 'getOwnerTransactionsHistory',
      tipos: ['bytes32', 'address'],
      args: [R4, DIRECCIONES.vendedorA.hex],
    });
    const compradores = abi.rawDecode(['address[]'], historico)[0];
    assert.strictEqual(compradores.length, 0);
  });

  it('CONGELA comportamiento actual (RN-36/RN-16): recuperado el importe, el mismo comprador puede recomprar el mismo dataset', async function () {
    const m = await base();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [R1, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 439010,
    });
    assert.strictEqual(r.ok, true);
    const despues = await m.saldo('comprador');
    assert.strictEqual(
      BigInt(despues),
      BigInt(antes) - BigInt(WEI.dosETH) - BigInt(r.gasUsed.toString())
    );
  });
});

describe('c06-recuperacion: RN-31 — la recuperación no toca las fees del propietario', function () {
  it('CONGELA comportamiento actual (RN-31): tras varias recuperaciones las fees son 0; un retiro normal añade las suyas', async function () {
    const m = await base();
    // Hasta aquí solo ha habido recuperaciones (100 %): fees = 0.
    const antesOwner = await m.saldo('owner');
    const antesContrato = await m.saldoContrato();
    const r = await m.llamar({ de: 'owner', funcion: 'ownerWithdrawal', tipos: [], args: [], timestamp: 439420 });
    assert.strictEqual(r.ok, true);
    const despuesOwner = await m.saldo('owner');
    assert.strictEqual(
      BigInt(despuesOwner),
      BigInt(antesOwner) - BigInt(r.gasUsed.toString()),
      'ownerWithdrawal transfiere 0 (las recuperaciones no generan fees)'
    );
    assert.strictEqual(BigInt(antesContrato) - BigInt(await m.saldoContrato()), 0n);
    // Ahora un retiro normal de D genera su 5 %:
    await m.llamar({
      de: 'vendedorA',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, D],
      timestamp: 439410, // entrega en 7410 + 432000, frontera inclusiva
    });
    const antesContrato2 = await m.saldoContrato();
    const r2 = await m.llamar({ de: 'owner', funcion: 'ownerWithdrawal', tipos: [], args: [], timestamp: 439430 });
    assert.strictEqual(r2.ok, true);
    const despuesOwner2 = await m.saldo('owner');
    assert.strictEqual(
      BigInt(despuesOwner2),
      BigInt(antesOwner) + BigInt('100000000000000000') - BigInt(r.gasUsed.toString()) - BigInt(r2.gasUsed.toString())
    );
    assert.strictEqual(BigInt(antesContrato2) - BigInt(await m.saldoContrato()), BigInt('100000000000000000'));
  });
});
