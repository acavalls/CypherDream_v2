/*
 * Congelación ON-CHAIN: retiro del importe en custodia.
 *
 * Reglas: RN-10, RN-29, RN-30, RN-31, RN-32, RN-33. Anomalía A-10
 * (los wei bloqueados). Evidencia: Marketplace.sol:284-304
 * (withdrawTransactionBalance: puerta 1 y puerta 2 con `>` ESTRICTO,
 * split 95/5 con división entera, guard de rechazo), 216-230
 * (ownerWithdrawal transfiere la variable `fees`, SIN getter público),
 * 296 (fees += feeValue), 227-228.
 *
 * Método: ejecución del bytecode real en la EVM ya instalada con
 * timestamps de bloque controlados al segundo (2026-12-01). Las fees
 * no tienen getter: se congelan por aritmética exacta de saldos del
 * contrato (los wei no rastreados quedan en address(this).balance).
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES, WEI } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

const X = '0x' + 'c1'.repeat(32); // puerta 2: frontera real de 5 min
const Y = '0x' + 'c2'.repeat(32); // puerta 1: autorización inmediata
const Z = '0x' + 'c3'.repeat(32); // rechazo: ninguna puerta
const P = '0x' + 'c4'.repeat(32); // 99 wei (A-10)
const Q1 = '0x' + 'c5'.repeat(32); // frontera 19
const Q2 = '0x' + 'c6'.repeat(32); // frontera 20
const Q3 = '0x' + 'c7'.repeat(32); // frontera 21
const W = '0x' + 'c8'.repeat(32); // RN-10: custodia congelada al precio de compra

async function preparar() {
  const m = await mundo();
  await m.llamar({ de: 'vendedorA', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
  await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address', 'uint256'], args: [DIRECCIONES.vendedorA.hex, 0] });

  const precios = [
    [X, WEI.dosETH], [Y, WEI.dosETH], [Z, WEI.dosETH],
    [P, WEI.noventaYNueve], [Q1, WEI.diecinueve], [Q2, WEI.veinte], [Q3, WEI.veintiuno],
    [W, WEI.dosETH],
  ];
  for (const [id, precio] of precios) {
    const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [id, precio] });
    assert.strictEqual(r.ok, true, 'preparación: registro ' + id.slice(0, 8));
  }

  const compras = [
    [X, 5000, WEI.dosETH],
    [Y, 5100, WEI.dosETH],
    [Z, 5200, WEI.dosETH],
    [P, 5300, WEI.noventaYNueve],
    [Q1, 5400, WEI.diecinueve],
    [Q2, 5500, WEI.veinte],
    [Q3, 5600, WEI.veintiuno],
    [W, 5700, WEI.dosETH],
  ];
  for (const [id, t, valor] of compras) {
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [id, DIRECCIONES.vendedorA.hex],
      valorWei: valor,
      timestamp: t,
    });
    assert.strictEqual(r.ok, true, 'preparación: compra ' + id.slice(0, 8));
  }

  const entregas = [[X, 5800], [Y, 5810], [Z, 5820], [P, 5830], [Q1, 5840], [Q2, 5850], [Q3, 5860], [W, 5870]];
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

async function retirar(m, id, timestamp) {
  const antesVendedor = await m.saldo('vendedorA');
  const antesContrato = await m.saldoContrato();
  const r = await m.llamar({
    de: 'vendedorA',
    funcion: 'withdrawTransactionBalance',
    tipos: ['address', 'bytes32'],
    args: [DIRECCIONES.comprador.hex, id],
    timestamp,
  });
  const despuesVendedor = await m.saldo('vendedorA');
  const despuesContrato = await m.saldoContrato();
  return {
    r,
    deltaVendedor: BigInt(despuesVendedor) - BigInt(antesVendedor) + BigInt(r.gasUsed.toString()),
    deltaContrato: BigInt(antesContrato) - BigInt(despuesContrato),
  };
}

describe('c05-retiro: RN-29 puerta 2 — la frontera REAL de los 5 minutos es estricta (>)', function () {
  it('CONGELA comportamiento actual (RN-29/RN-47): retirar 1 segundo antes (6099 = entrega 5800 + 299) revierte', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
      timestamp: 6099,
    });
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento actual (RN-29/RN-47): en el segundo EXACTO (6100 = 5800 + 300) AÚN revierte (comparación estricta)', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
      timestamp: 6100,
    });
    assert.strictEqual(r.ok, false, 'Marketplace.sol:290 usa now > time + periodo: en el segundo exacto aún revierte');
  });

  it('CONGELA comportamiento actual (RN-29/RN-47): 1 segundo después (6101) prospera y paga el 95 % (1.9 ETH)', async function () {
    const m = await base();
    const { r, deltaVendedor, deltaContrato } = await retirar(m, X, 6101);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(deltaVendedor, BigInt('1900000000000000000'));
    // El contrato saca de su balance el importe íntegro transferido:
    assert.strictEqual(deltaContrato, BigInt('1900000000000000000'));
  });

  it('CONGELA comportamiento actual (RN-32): tras el retiro la deal queda cerrada: reintento revierte y la custodia queda a 0', async function () {
    const m = await base();
    const estado = await m.leer({
      de: 'owner',
      funcion: 'getTransactionWithdrawStatus',
      tipos: ['bytes32', 'address', 'address'],
      args: [X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(estado), '1');
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
      timestamp: 6200,
    });
    assert.strictEqual(r.ok, false);
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), '0');
  });
});

describe('c05-retiro: RN-29 puerta 1 — con autorización del comprador, sin espera', function () {
  it('CONGELA comportamiento actual (RN-29): con la puerta 1 abierta el vendedor retira SIN esperar los 5 minutos', async function () {
    const m = await base();
    await m.llamar({ de: 'comprador', funcion: 'allowWithdrawal', tipos: ['bytes32'], args: [Y], timestamp: 6300 });
    const { r, deltaVendedor } = await retirar(m, Y, 6301);
    assert.strictEqual(r.ok, true, '6301 < 5810 + 300: solo la puerta 1 puede permitirlo');
    assert.strictEqual(deltaVendedor, BigInt('1900000000000000000'));
  });
});

describe('c05-retiro: RN-29/RN-37 — con la deal rechazada no se retira nunca', function () {
  it('CONGELA comportamiento actual (RN-29/RN-37): tras rejectPassword DEL COMPRADOR, el vendedor no puede retirar ni pasado el plazo', async function () {
    const m = await base();
    // rejectPassword es onlyBuyer (Marketplace.sol:196): quien rechaza es
    // el comprador, no el vendedor.
    const r1 = await m.llamar({ de: 'comprador', funcion: 'rejectPassword', tipos: ['bytes32'], args: [Z], timestamp: 6400 });
    assert.strictEqual(r1.ok, true);
    const r2 = await m.llamar({
      de: 'vendedorA',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, Z],
      timestamp: 9999,
    });
    assert.strictEqual(r2.ok, false);
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [Z, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), WEI.dosETH);
  });
});

describe('c05-retiro: RN-30/A-10 — el reparto 95/5 con división entera y los wei bloqueados', function () {
  it('CONGELA comportamiento actual (RN-30/A-10): precio 99 wei: al vendedor 94, al contrato quedan 5 (4 de fees + 1 sin dueño)', async function () {
    const m = await base();
    const { r, deltaVendedor, deltaContrato } = await retirar(m, P, 6500);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(deltaVendedor, BigInt('94'));
    // 99 - 94 = 5 wei siguen en el contrato: 4 contabilizados como fees,
    // 1 huérfano (99*95/100 = 94 y 99*5/100 = 4).
    assert.strictEqual(deltaContrato, BigInt('94'));
  });

  it('CONGELA comportamiento actual (RN-30, justo debajo): precio 19 wei: 18 al vendedor, 0 fees, 1 wei huérfano', async function () {
    const m = await base();
    const { r, deltaVendedor, deltaContrato } = await retirar(m, Q1, 6510);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(deltaVendedor, BigInt('18'));
    assert.strictEqual(deltaContrato, BigInt('18'));
  });

  it('CONGELA comportamiento actual (RN-30, frontera exacta): precio 20 wei: 19 al vendedor, 1 fee, 0 huérfanos', async function () {
    const m = await base();
    const { r, deltaVendedor, deltaContrato } = await retirar(m, Q2, 6520);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(deltaVendedor, BigInt('19'));
    assert.strictEqual(deltaContrato, BigInt('19'));
  });

  it('CONGELA comportamiento actual (RN-30, justo encima): precio 21 wei: 19 al vendedor, 1 fee, 1 wei huérfano', async function () {
    const m = await base();
    const { r, deltaVendedor, deltaContrato } = await retirar(m, Q3, 6530);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(deltaVendedor, BigInt('19'));
    assert.strictEqual(deltaContrato, BigInt('19'));
  });
});

describe('c05-retiro: RN-10 — el retiro paga sobre el precio de compra, no el actual', function () {
  it('CONGELA comportamiento actual (RN-10): subido el precio a 5 ETH tras comprar a 2, el retiro paga el 95 % de 2 ETH', async function () {
    const m = await base();
    const r1 = await m.llamar({ de: 'vendedorA', funcion: 'updateDatasetPrice', tipos: ['bytes32', 'uint256'], args: [W, '5000000000000000000'] });
    assert.strictEqual(r1.ok, true);
    const { r, deltaVendedor } = await retirar(m, W, 6600);
    assert.strictEqual(r.ok, true);
    assert.strictEqual(deltaVendedor, BigInt('1900000000000000000'));
  });
});

describe('c05-retiro: RN-33 — cobro de fees por el propietario y wei huérfanos', function () {
  it('CONGELA comportamiento actual (RN-33): ownerWithdrawal transfiere TODAS las fees acumuladas y el contrato conserva solo los wei huérfanos', async function () {
    const m = await base();
    // Fees acumuladas en esta batería: X + Y + W = 3 x 0.1 ETH,
    // P = 4, Q1 = 0, Q2 = 1, Q3 = 1.
    const feesEsperadas = BigInt(3 * 100000000000000000) + 6n;
    const antesOwner = await m.saldo('owner');
    const antesContrato = await m.saldoContrato();
    const r = await m.llamar({ de: 'owner', funcion: 'ownerWithdrawal', tipos: [], args: [], timestamp: 6700 });
    assert.strictEqual(r.ok, true);
    const despuesOwner = await m.saldo('owner');
    const despuesContrato = await m.saldoContrato();
    assert.strictEqual(
      BigInt(despuesOwner),
      BigInt(antesOwner) + feesEsperadas - BigInt(r.gasUsed.toString())
    );
    assert.strictEqual(BigInt(antesContrato) - BigInt(despuesContrato), feesEsperadas);
    // Wei huérfanos que NADIE puede reclamar (A-10): P (1) + Q1 (1) + Q3 (1).
    // Más la custodia íntegra de la deal rechazada Z (2 ETH).
    assert.strictEqual(
      BigInt(despuesContrato),
      BigInt(WEI.dosETH) + 3n
    );
  });

  it('CONGELA comportamiento actual (RN-33): repetir ownerWithdrawal transfiere 0 y NO revierte', async function () {
    const m = await base();
    const antesOwner = await m.saldo('owner');
    const r = await m.llamar({ de: 'owner', funcion: 'ownerWithdrawal', tipos: [], args: [], timestamp: 6701 });
    assert.strictEqual(r.ok, true);
    const despuesOwner = await m.saldo('owner');
    assert.strictEqual(BigInt(despuesOwner), BigInt(antesOwner) - BigInt(r.gasUsed.toString()));
    assert.strictEqual(
      BigInt(await m.saldoContrato()),
      BigInt(WEI.dosETH) + 3n
    );
  });

  it('CONGELA comportamiento actual (RN-31/RN-33): la custodia de la deal rechazada (Z) sigue íntegra tras cobrar fees', async function () {
    const m = await base();
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [Z, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), WEI.dosETH);
    assert.strictEqual(BigInt(await m.saldoContrato()), BigInt(WEI.dosETH) + 3n);
  });
});
