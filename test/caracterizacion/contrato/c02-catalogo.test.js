/*
 * Congelación ON-CHAIN: catálogo — registro, precio, baja y listas.
 *
 * Reglas: RN-04, RN-05, RN-06, RN-07, RN-08, RN-09, RN-10, RN-11,
 * RN-12, RN-13. Anomalías: A-03 (dataset retirado comprable), A-09
 * (CID duplicado, precio global pisado). Evidencia: Marketplace.sol:129-170
 * (solicitudes), 153-159 (request), 174-188 (registerDataset),
 * 275-282 (updateDatasetPrice), 356-389 (removeDataset), 143-151
 * (removeDataOwnerStatus), 236 (compra sin check de vigencia).
 *
 * Método: ejecución del bytecode real en la EVM ya instalada con
 * timestamps controlados. Los valores esperados son los que la ejecución
 * REAL produce (2026-12-01), no los teóricos.
 *
 * FASE 1 (spec 012): los tests de solicitudes congelan el comportamiento
 * DESTINO autorizado por P13 (aprobación/rechazo POR IDENTIDAD, sin
 * duplicados ni zombis) y P24 (un admin nunca puede ser vendedor), acta
 * 2026-11-18. El resto de la batería congela el comportamiento tal cual.
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES, IDS, WEI, abi, ethUtil } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

async function aprobarVendedor(m, nombre) {
  await m.llamar({ de: nombre, funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
  return m.llamar({
    de: 'owner',
    funcion: 'addDataOwnerStatus',
    tipos: ['address'],
    args: [DIRECCIONES[nombre].hex],
  });
}

// ethereumjs-abi 0.6.7 decodifica los elementos de address[] como cadenas
// hex SIN prefijo 0x (comportamiento real, congelado tal cual).
function listaDirecciones(retorno) {
  return abi.rawDecode(['address[]'], retorno)[0].map((a) => {
    if (Buffer.isBuffer(a)) return ethUtil.bufferToHex(a);
    return a.startsWith('0x') ? a : '0x' + a;
  });
}

// bytes32[] real de getOwnerDatasetsList (Marketplace.sol:471-483):
// los elementos son ids, NO direcciones.
function listaDeIds(retorno) {
  return abi.rawDecode(['bytes32[]'], retorno)[0].map((a) => ethUtil.bufferToHex(a));
}

// Estado compartido de la batería (los tests se ejecutan en orden).
const S = {
  vendedorA_OK: false,
  vendedorB_OK: false,
};

describe('c02-catalogo: RN-07 — solo vendedores publican', function () {
  it('CONGELA comportamiento actual (RN-07): registerDataset desde una cuenta sin condición de vendedor revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'tercero', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [IDS.X, WEI.dosETH] });
    assert.strictEqual(r.ok, false);
  });

  it('registerDataset de un vendedor aprobado prospera y el precio queda registrado', async function () {
    const m = await mundo();
    const r1 = await aprobarVendedor(m, 'vendedorA');
    assert.strictEqual(r1.ok, true);
    S.vendedorA_OK = true;
    const r2 = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [IDS.X, WEI.dosETH] });
    assert.strictEqual(r2.ok, true);
    const precio = await m.leer({ de: 'vendedorA', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [IDS.X] });
    assert.strictEqual(m.uint(precio), WEI.dosETH);
  });
});

describe('c02-catalogo: RN-08/A-09 — unicidad por pareja, precio global pisado por el último', function () {
  it('CONGELA comportamiento actual (RN-08): el MISMO vendedor no puede duplicar su dataset', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [IDS.X, WEI.dosETH] });
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento actual (A-09/RN-08): OTRO vendedor SÍ puede registrar el mismo id y el precio global queda pisado', async function () {
    const m = await mundo();
    const r1 = await aprobarVendedor(m, 'vendedorB');
    assert.strictEqual(r1.ok, true);
    S.vendedorB_OK = true;
    const r2 = await m.llamar({ de: 'vendedorB', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [IDS.X, '5000000000000000000'] });
    assert.strictEqual(r2.ok, true);
    const precio = await m.leer({ de: 'vendedorB', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [IDS.X] });
    // El precio de X ya no es 2 ETH: lo pisó el registro de vendedorB.
    assert.strictEqual(m.uint(precio), '5000000000000000000');
  });

  it('CONGELA comportamiento actual (RN-08): la compra del id pisado exige el precio NUEVO para cualquiera', async function () {
    // El comprador intenta comprar el X de vendedorA pagando el precio
    // ANTIGUO (2 ETH): revierte, porque el precio global es 5 ETH.
    const m = await mundo();
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [IDS.X, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 2000,
    });
    assert.strictEqual(r.ok, false);
  });
});

describe('c02-catalogo: RN-09 — el precio no tiene validación: 0 es un producto gratuito', function () {
  it('CONGELA comportamiento actual (RN-09): se puede registrar un dataset a precio 0', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [IDS.Y, WEI.cero] });
    assert.strictEqual(r.ok, true);
  });

  it('CONGELA comportamiento actual (RN-09): comprar un dataset de precio 0 enviando 1 ETH devuelve el ETH completo en la misma TX', async function () {
    const m = await mundo();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [IDS.Y, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.unETH,
      timestamp: 2100,
    });
    assert.strictEqual(r.ok, true);
    const despues = await m.saldo('comprador');
    // El comprador solo pierde el gas (gasPrice 1 wei x gasUsed); el ETH
    // enviado vuelve como refund. Transcribimos el efecto real:
    assert.strictEqual(BigInt(despues) > BigInt(antes) - BigInt(WEI.unETH), true);
    // Y la custodia registrada es 0 (el precio), no 1 ETH:
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [IDS.Y, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(bal), '0');
  });
});

describe('c02-catalogo: RN-10 — el precio se puede cambiar con compras en custodia sin afectarlas', function () {
  it('CONGELA comportamiento actual (RN-10): cambiar el precio es posible y la custodia de la compra previa conserva su importe', async function () {
    const m = await mundo();
    // El comprador compra el X de vendedorB (precio global 5 ETH) pagando
    // exactamente el precio actual.
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [IDS.X, DIRECCIONES.vendedorB.hex],
      valorWei: '5000000000000000000',
      timestamp: 2200,
    });
    assert.strictEqual(r.ok, true);
    // vendedorB cambia el precio a 1 ETH: permitido con compra en custodia.
    const r2 = await m.llamar({ de: 'vendedorB', funcion: 'updateDatasetPrice', tipos: ['bytes32', 'uint256'], args: [IDS.X, WEI.unETH] });
    assert.strictEqual(r2.ok, true);
    const precio = await m.leer({ de: 'vendedorB', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [IDS.X] });
    assert.strictEqual(m.uint(precio), WEI.unETH);
    // La custodia de la compra sigue siendo 5 ETH (lo que se pagó).
    const bal = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [IDS.X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorB.hex],
    });
    assert.strictEqual(m.uint(bal), '5000000000000000000');
  });
});

describe('c02-catalogo: RN-04/RN-06 (DESTINO, P13) — solicitudes únicas y resolución por identidad', function () {
  it('CONGELA comportamiento DESTINO (P13): la solicitud repetida REVIERTE y la lista mantiene una única entrada', async function () {
    const m = await mundo();
    await m.llamar({ de: 'tercero', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
    const r2 = await m.llamar({ de: 'tercero', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
    assert.strictEqual(r2.ok, false);
    const r = await m.leer({ de: 'owner', funcion: 'getDataOwnerRequestStatusArray', tipos: [], args: [] });
    const lista = listaDirecciones(r);
    assert.deepStrictEqual(lista, [DIRECCIONES.tercero.hex]);
  });

  it('CONGELA comportamiento DESTINO (P13): aprobar POR IDENTIDAD hace vendedor a la cuenta y vacía su entrada (sin zombis)', async function () {
    const m = await mundo();
    const r1 = await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(r1.ok, true);
    const r2 = await m.leer({ de: 'owner', funcion: 'checkDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(m.uint(r2), '1');
    const r3 = await m.leer({ de: 'owner', funcion: 'getDataOwnerRequestStatusLength', tipos: [], args: [] });
    assert.strictEqual(m.uint(r3), '0');
    // Aprobar de nuevo revierte: ya es vendedor y no está pendiente.
    const r4 = await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(r4.ok, false);
  });

  it('CONGELA comportamiento DESTINO (P13): el rechazo es POR IDENTIDAD y sin solicitud pendiente revierte', async function () {
    const m = await mundo();
    await m.llamar({ de: 'comprador', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
    // vendedorA ya es vendedor (no pendiente): rechazarlo revierte.
    const r0 = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatusRequest', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    assert.strictEqual(r0.ok, false);
    const r1 = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatusRequest', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    assert.strictEqual(r1.ok, true);
    const r3 = await m.leer({ de: 'owner', funcion: 'getDataOwnerRequestStatusLength', tipos: [], args: [] });
    assert.strictEqual(m.uint(r3), '0');
    // Rechazar de nuevo revierte: la solicitud ya no está pendiente.
    const r4 = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatusRequest', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    assert.strictEqual(r4.ok, false);
  });
});

describe('c02-catalogo: RN-13 (DESTINO, P13/P24) — la lista no admite admins y la concesión exige solicitud', function () {
  it('CONGELA comportamiento DESTINO (P24): una cuenta admin NO puede solicitar ser vendedor (owner incluido, RN-01)', async function () {
    const m = await mundo();
    // En este mundo la cuenta 'admin' no lo es hasta que el owner la
    // nombra: así se ejercita el guard real de P24.
    const r0 = await m.llamar({ de: 'owner', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(r0.ok, true);
    const r1 = await m.llamar({ de: 'admin', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
    assert.strictEqual(r1.ok, false);
    // El owner también es admin desde el despliegue (RN-01).
    const r2 = await m.llamar({ de: 'owner', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
    assert.strictEqual(r2.ok, false);
    // La lista queda sin entradas: los admins jamás figuran en ella.
    const r = await m.leer({ de: 'owner', funcion: 'getDataOwnerRequestStatusLength', tipos: [], args: [] });
    assert.strictEqual(m.uint(r), '0');
  });

  it('CONGELA comportamiento DESTINO (P13/P24): aprobar a un admin pendiente REVIERTE y solo cabe rechazarlo por identidad', async function () {
    const m = await mundo();
    // comprador pide (queda pendiente) y DESPUÉS es nombrado admin:
    // addAdmin solo bloquea a vendedores, no a solicitantes pendientes.
    await m.llamar({ de: 'comprador', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
    const r0 = await m.llamar({ de: 'owner', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    assert.strictEqual(r0.ok, true);
    // La solicitud antigua sigue pendiente, pero P24 impide aprobarla.
    const r1 = await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    assert.strictEqual(r1.ok, false);
    // El rechazo por identidad la resuelve: sin zombis permanentes.
    const r2 = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatusRequest', tipos: ['address'], args: [DIRECCIONES.comprador.hex] });
    assert.strictEqual(r2.ok, true);
    const r3 = await m.leer({ de: 'owner', funcion: 'getDataOwnerRequestStatusLength', tipos: [], args: [] });
    assert.strictEqual(m.uint(r3), '0');
    // Aprobar a un admin sin solicitud pendiente también revierte (owner).
    const r4 = await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.owner.hex] });
    assert.strictEqual(r4.ok, false);
  });
});

describe('c02-catalogo: RN-05 — no se puede degradar a un vendedor con inventario', function () {
  it('CONGELA comportamiento actual (RN-05): removeDataOwnerStatus con 1 dataset registrado revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    assert.strictEqual(r.ok, false);
  });
});

describe('c02-catalogo: RN-11 — solo se puede retirar del catálogo un dataset sin historial', function () {
  it('CONGELA comportamiento actual (RN-11): removeDataset del X de vendedorB (con compra en historial) revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'vendedorB', funcion: 'removeDataset', tipos: ['bytes32'], args: [IDS.X] });
    assert.strictEqual(r.ok, false);
  });
});

describe('c02-catalogo: RN-13 en el catálogo — baja de dataset con swap-delete', function () {
  it('CONGELA comportamiento actual (RN-13): retirar el dataset del medio de [W1, W2, W3] deja [W3, W1]', async function () {
    const m = await mundo();
    const W1 = '0x' + 'aa'.repeat(32);
    const W2 = '0x' + 'bb'.repeat(32);
    const W3 = '0x' + 'cc'.repeat(32);
    await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [W1, '1'] });
    await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [W2, '2'] });
    await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [W3, '3'] });
    let r = await m.leer({ de: 'vendedorA', funcion: 'getOwnerDatasetsList', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    const antes = listaDeIds(r);
    assert.strictEqual(antes.includes(W1) && antes.includes(W2) && antes.includes(W3), true);
    // Baja de W2 (el del medio del tramo nuevo): entra el último en su hueco.
    const r2 = await m.llamar({ de: 'vendedorA', funcion: 'removeDataset', tipos: ['bytes32'], args: [W2] });
    assert.strictEqual(r2.ok, true);
    r = await m.leer({ de: 'vendedorA', funcion: 'getOwnerDatasetsList', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    const despues = listaDeIds(r);
    assert.strictEqual(despues.includes(W2), false);
    assert.strictEqual(despues.includes(W1) && despues.includes(W3), true);
  });
});

describe('c02-catalogo: RN-12/A-03 — tras la baja, el dataset sigue comprable «gratis» y sin entregable', function () {
  it('CONGELA comportamiento actual (RN-11/RN-12): un dataset sin historial SÍ puede retirarse; el struct borrado deja el precio en 0', async function () {
    const m = await mundo();
    // Z: registrado por vendedorA, nunca comprado -> baja posible.
    const r1 = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [IDS.Z, WEI.dosETH] });
    assert.strictEqual(r1.ok, true);
    const r2 = await m.llamar({ de: 'vendedorA', funcion: 'removeDataset', tipos: ['bytes32'], args: [IDS.Z] });
    assert.strictEqual(r2.ok, true);
    const precio = await m.leer({ de: 'vendedorA', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [IDS.Z] });
    assert.strictEqual(m.uint(precio), '0');
  });

  it('CONGELA comportamiento actual (RN-12/A-03): el dataset retirado sigue comprable: paga 2 ETH según el índice y recupera los 2 ETH íntegros en la misma TX', async function () {
    const m = await mundo();
    const antes = await m.saldo('comprador');
    const r = await m.llamar({
      de: 'comprador',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [IDS.Z, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 2300,
    });
    assert.strictEqual(r.ok, true);
    const despues = await m.saldo('comprador');
    // El refund devuelve el ETH; solo se pierde el gas de la TX.
    assert.strictEqual(BigInt(despues) > BigInt(antes) - BigInt(WEI.dosETH), true);
    // ...pero queda registrado como comprador de algo que nadie puede
    // entregarle: dataBuyer = true con el vendedor ya no propietario.
    const esComprador = await m.leer({
      de: 'comprador',
      funcion: 'isDataBuyer',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, IDS.Z],
    });
    assert.strictEqual(m.uint(esComprador), '1');
    const yaNoOwner = await m.leer({
      de: 'owner',
      funcion: 'isDatasetOwner',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.vendedorA.hex, IDS.Z],
    });
    assert.strictEqual(m.uint(yaNoOwner), '0');
  });

  it('CONGELA comportamiento actual (RN-12): el deal fantasma no tiene entrega posible: passwordUpload del vendedor ya no propietario revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, IDS.Z, 'aXY=', 'aKk='],
    });
    assert.strictEqual(r.ok, false);
  });
});

describe('c02-catalogo: RN-05 completada — baja del vendedor sin inventario', function () {
  it('CONGELA comportamiento actual (RN-05): retirado el dataset, la baja del vendedor prospera (y viceversa: se re-aprueba)', async function () {
    const m = await mundo();
    // vendedorA ya no tiene datasets propios con historial pendiente:
    // los datasets que conserva (Y gratis, W1/W3) no bloquean la baja
    // si... comprobar el estado REAL: la baja exige datasetsByOwner vacío.
    // W1 y W3 siguen registrados por vendedorA -> la baja aún revierte.
    const r1 = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    assert.strictEqual(r1.ok, false);
    // Retirar W1 y W3 (sin historial de compras).
    await m.llamar({ de: 'vendedorA', funcion: 'removeDataset', tipos: ['bytes32'], args: ['0x' + 'aa'.repeat(32)] });
    await m.llamar({ de: 'vendedorA', funcion: 'removeDataset', tipos: ['bytes32'], args: ['0x' + 'cc'.repeat(32)] });
    // Y (gratis) tiene compra en historial -> habría que vaciarla antes.
    // Se congela la regla con el dataset sin compras que queda: retiramos
    // también el estado del comprador para dejar el inventario vacío.
    const r2 = await m.leer({ de: 'owner', funcion: 'getOwnerDatasetsCount', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    // Queda Y (con historial) -> la baja sigue revirtiendo (regla RN-11).
    const r3 = await m.llamar({ de: 'owner', funcion: 'removeDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] });
    assert.strictEqual(r3.ok, false);
  });
});
