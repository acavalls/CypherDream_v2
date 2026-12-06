/*
 * Congelación ON-CHAIN: compra y custodia.
 *
 * Reglas: RN-14, RN-15, RN-16, RN-17, RN-18, RN-19, RN-21.
 * Evidencia: Marketplace.sol:232-273 (purchaseDataset), 284-304
 * (withdrawTransactionBalance), 391-400 (registerPublicKey), 236 (>=),
 * 239-243 (refund), 247 (balance += total), 267 (custodia del comprador).
 * CAMBIO S-03 (decisión A-04): purchaseDataset verifica on-chain que el
 * owner indicado es el propietario registrado; los tests de RN-15 pasan a
 * esperar revert y ausencia de dinero congelado (comportamiento DESTINO).
 *
 * Método: ejecución del bytecode real en la EVM ya instalada con
 * timestamps controlados. Los valores esperados (saldos en wei, gas,
 * refunds) son los que la ejecución REAL produce (2026-12-01).
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES, IDS, WEI, abi, ethUtil } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

// Cuatro datasets a 2 ETH del mismo vendedor, uno por caso de frontera.
const X1 = '0x' + 'a1'.repeat(32);
const X2 = '0x' + 'a2'.repeat(32);
const X3 = '0x' + 'a3'.repeat(32);
const X4 = '0x' + 'a4'.repeat(32);

async function preparar() {
  const m = await mundo();
  await m.llamar({ de: 'vendedorA', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
  await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
  for (const id of [X1, X2, X3, X4]) {
    const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [id, WEI.dosETH] });
    assert.strictEqual(r.ok, true, 'preparación: registro de dataset');
  }
  return m;
}

let preparado = null;
function base() {
  if (!preparado) preparado = preparar();
  return preparado;
}

describe('c03-compra: RN-14 — se paga el precio exacto o más; lo menor revierte; lo mayor devuelve el sobrante', function () {
  it('CONGELA comportamiento actual (RN-14): pagar 1.999999999999999999 ETH (justo debajo) revierte y no mueve dinero', async function () {
    const m = await base();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X1, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.ethe199999,
      timestamp: 3000,
    });
    assert.strictEqual(r.ok, false);
    const despues = await m.saldo('comprador');
    // Sin compra no hay transferencia de valor (solo el gas quemado).
    assert.strictEqual(BigInt(despues), BigInt(antes) - BigInt(r.gasUsed.toString()));
  });

  it('CONGELA comportamiento actual (RN-14): pagar los 2 ETH exactos prospera SIN reembolso', async function () {
    const m = await base();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X1, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 3100,
    });
    assert.strictEqual(r.ok, true);
    const despues = await m.saldo('comprador');
    // El comprador paga exactamente el precio más el gas: sin refund.
    assert.strictEqual(
      BigInt(despues),
      BigInt(antes) - BigInt(WEI.dosETH) - BigInt(r.gasUsed.toString())
    );
  });

  it('CONGELA comportamiento actual (RN-14/RN-23): pagar 2049999999999999700 wei (lo que el cliente envía por "2.05") devuelve 49999999999999700 wei de sobrante', async function () {
    const m = await base();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X2, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.ethe205,
      timestamp: 3200,
    });
    assert.strictEqual(r.ok, true);
    const despues = await m.saldo('comprador');
    // Pagó 2.05, recibió el sobrante (2.05 - 2): saldo = antes - 2 ETH - gas.
    assert.strictEqual(
      BigInt(despues),
      BigInt(antes) - BigInt(WEI.dosETH) - BigInt(r.gasUsed.toString())
    );
    // El sobrante exacto que devuelve el contrato:
    assert.strictEqual(
      BigInt(WEI.ethe205) - BigInt(WEI.dosETH),
      BigInt('49999999999999700')
    );
  });

  it('CONGELA comportamiento actual (RN-14): pagar 2.5 ETH devuelve 0.5 ETH de sobrante en la misma TX', async function () {
    const m = await base();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X3, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.ethe25,
      timestamp: 3300,
    });
    assert.strictEqual(r.ok, true);
    const despues = await m.saldo('comprador');
    assert.strictEqual(
      BigInt(despues),
      BigInt(antes) - BigInt(WEI.dosETH) - BigInt(r.gasUsed.toString())
    );
  });
});

describe('c03-compra: RN-17 — lo que queda en custodia es el precio, no lo pagado', function () {
  it('CONGELA comportamiento actual (RN-17): tras pagar 2.5 ETH por precio 2 ETH, la custodia registra 2 ETH', async function () {
    const m = await base();
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [X3, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), WEI.dosETH);
  });
});

describe('c03-compra: RN-18 — pagar confiere el derecho de acceso de inmediato', function () {
  it('CONGELA comportamiento actual (RN-18): tras pagar, isDataBuyer es true y el id entra en la lista del comprador', async function () {
    const m = await base();
    const esComprador = await m.leer({
      de: 'comprador',
      funcion: 'isDataBuyer',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X2],
    });
    assert.strictEqual(m.uint(esComprador), '1');
    const lista = await m.leer({
      de: 'comprador',
      funcion: 'getBuyerDatasetsList',
      tipos: ['address'],
      args: [DIRECCIONES.comprador.hex],
    });
    const crudos = abi.rawDecode(['bytes32[]'], lista)[0].map((b) => ethUtil.bufferToHex(b));
    assert.strictEqual(crudos.includes(X2), true);
  });

  it('CONGELA comportamiento actual (RN-18): sin entregar nada aún, la contraseña está sin enviar (false)', async function () {
    const m = await base();
    const r = await m.leer({
      de: 'comprador',
      funcion: 'getPasswordUploadStatus',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X2],
    });
    assert.strictEqual(m.uint(r), '0');
  });
});

describe('c03-compra: RN-19 — el reloj de recuperación del comprador arranca en el pago', function () {
  it('CONGELA comportamiento actual (RN-19): el checkpoint del comprador es el timestamp del BLOQUE del pago', async function () {
    const m = await base();
    const r = await m.leer({
      de: 'comprador',
      funcion: 'getWithdrawalCheckpointStartBuyer',
      tipos: ['bytes32', 'address', 'address'],
      args: [X2, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(r), '3200');
  });
});

// CAMBIO con decisión A-04 (modernización S-03): la compra verifica
// on-chain que el owner indicado es el propietario registrado. El
// comportamiento congelado original (comprar a un owner erróneo prospera y
// congela el dinero) queda sustituido por el DESTINO.
describe('c03-compra: RN-15/A-04 — la compra verifica on-chain que el owner indicado es el propietario', function () {
  it('CONGELA comportamiento DESTINO (RN-15/A-04): comprar un dataset de vendedorA "a" vendedorB revierte y no mueve dinero', async function () {
    const m = await base();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X4, DIRECCIONES.vendedorB.hex],
      valorWei: WEI.dosETH,
      timestamp: 3400,
    });
    // A-04: vendedorB no es el propietario registrado del dataset: revierte.
    assert.strictEqual(r.ok, false);
    const despues = await m.saldo('comprador');
    // Sin compra no hay transferencia de valor (solo el gas quemado).
    assert.strictEqual(BigInt(despues), BigInt(antes) - BigInt(r.gasUsed.toString()));
    // No queda custodia ni para el owner erróneo ni para el real:
    for (const owner of ['vendedorB', 'vendedorA']) {
      const bal = await m.leer({
        de: 'comprador',
        funcion: 'getTransactionBalance',
        tipos: ['bytes32', 'address', 'address'],
        args: [X4, DIRECCIONES.comprador.hex, DIRECCIONES[owner].hex],
      });
      assert.strictEqual(m.uint(bal), '0');
    }
  });

  it('CONGELA comportamiento DESTINO (RN-15/A-04): comprar al propietario REAL prospera y la custodia queda ligada a él', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X4, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 3500,
    });
    assert.strictEqual(r.ok, true);
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [X4, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), WEI.dosETH);
    const balErroneo = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [X4, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorB.hex],
    });
    assert.strictEqual(m.uint(balErroneo), '0');
  });

  it('CONGELA comportamiento DESTINO (RN-15/A-04): el owner erróneo no puede retirar y no retiene custodia (sin dinero congelado)', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorB',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X4],
      timestamp: 8000,
    });
    // onlyDataOwner: vendedorB no es propietario del dataset.
    assert.strictEqual(r.ok, false);
    // La única custodia es la del propietario real, intacta:
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [X4, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), WEI.dosETH);
  });
});

describe('c03-compra: RN-16 — el mismo comprador no paga dos veces; recomprar exige recuperar antes', function () {
  it('CONGELA comportamiento actual (RN-16): la segunda compra del mismo trío (owner, dataset, comprador) revierte', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X1, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 3500,
    });
    assert.strictEqual(r.ok, false);
  });
});

describe('c03-compra: RN-21 — la clave pública se deduce de la firma y solo se registra una vez', function () {
  it('CONGELA comportamiento actual (RN-21): registerPublicKey SIN compra previa revierte', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'vendedorB',
      funcion: 'registerPublicKey',
      tipos: ['address', 'bytes32', 'string'],
      args: [DIRECCIONES.vendedorA.hex, X1, 'clavePublicaFicticia'],
    });
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento actual (RN-21): tras comprar, el registro prospera y getPublicKey devuelve la cadena', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'registerPublicKey',
      tipos: ['address', 'bytes32', 'string'],
      args: [DIRECCIONES.vendedorA.hex, X1, 'clavePublicaFicticia'],
    });
    assert.strictEqual(r.ok, true);
    const pk = await m.leer({ de: 'owner', funcion: 'getPublicKey', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    const cadena = m.decodificar(['string'], pk)[0];
    assert.strictEqual(cadena, 'clavePublicaFicticia');
  });

  it('CONGELA comportamiento actual (RN-21): el segundo registro revierte (publicKeyStatus ya true)', async function () {
    const m = await base();
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'registerPublicKey',
      tipos: ['address', 'bytes32', 'string'],
      args: [DIRECCIONES.vendedorA.hex, X1, 'OTRAclave'],
    });
    assert.strictEqual(r.ok, false);
    // Y la clave registrada sigue siendo la primera:
    const pk = await m.leer({ de: 'owner', funcion: 'getPublicKey', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    assert.strictEqual(m.decodificar(['string'], pk)[0], 'clavePublicaFicticia');
  });

  it('CONGELA comportamiento actual (RN-22): un comprador sin clave pública registrada devuelve ""', async function () {
    const m = await base();
    const pk = await m.leer({ de: 'owner', funcion: 'getPublicKey', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    assert.strictEqual(m.decodificar(['string'], pk)[0], '');
  });
});
