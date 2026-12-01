/*
 * Congelación ON-CHAIN: emergencia — pausa y destrucción.
 *
 * Reglas: RN-50, RN-51. Anomalía A-34 (el freezer de capacidad:
 * decisión de negocio de 2026-11-18 — retirarlo en modernización; HOY
 * existe y se congela). Evidencia: Pausable.sol (pause/unpause
 * onlyOwner; cuandoNotPaused en toda mutación), Destructible.sol
 * (destroyAndSend onlyOwner, selfdestruct), Marketplace.sol:113, 131,
 * 156, 176, 193, 199, 218, 226, 234, 277, 287, 309, 358, 393
 * (whenNotPaused en todas las funciones de estado).
 *
 * Método: ejecución del bytecode real en la EVM ya instalada con
 * timestamps controlados (2026-12-01).
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES, WEI } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

const X = '0x' + 'e1'.repeat(32);

async function preparar() {
  const m = await mundo();
  await m.llamar({ de: 'vendedorA', funcion: 'requestDataOwnerStatus', tipos: [], args: [] });
  await m.llamar({ de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address', 'uint256'], args: [DIRECCIONES.vendedorA.hex, 0] });
  const r = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: [X, WEI.dosETH] });
  assert.strictEqual(r.ok, true);
  const r2 = await m.llamar({
    de: 'comprador',
    funcion: 'purchaseDataset',
    tipos: ['bytes32', 'address'],
    args: [X, DIRECCIONES.vendedorA.hex],
    valorWei: WEI.dosETH,
    timestamp: 8100,
  });
  assert.strictEqual(r2.ok, true);
  return m;
}

let preparado = null;
function base() {
  if (!preparado) preparado = preparar();
  return preparado;
}

describe('c07-emergencia: RN-50 — la pausa congela las mutaciones pero no las lecturas', function () {
  it('CONGELA comportamiento actual (RN-50): pause() del propietario prospera', async function () {
    const m = await base();
    const r = await m.llamar({ de: 'owner', funcion: 'pause', tipos: [], args: [], timestamp: 8200 });
    assert.strictEqual(r.ok, true);
    const estado = await m.leer({ de: 'owner', funcion: 'paused', tipos: [], args: [] });
    assert.strictEqual(m.uint(estado), '1');
  });

  it('CONGELA comportamiento actual (RN-50): en pausa, las transacciones de estado revierten (registro, compra, entrega, retiro, addAdmin)', async function () {
    const m = await base();
    const r1 = await m.llamar({ de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'], args: ['0x' + 'e2'.repeat(32), '1'], timestamp: 8201 });
    assert.strictEqual(r1.ok, false);
    const r2 = await m.llamar({
      de: 'tercero',
      funcion: 'purchaseDataset',
      tipos: ['bytes32', 'address'],
      args: [X, DIRECCIONES.vendedorA.hex],
      valorWei: WEI.dosETH,
      timestamp: 8202,
    });
    assert.strictEqual(r2.ok, false);
    const r3 = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, X, 'IV=', 'key='],
      timestamp: 8203,
    });
    assert.strictEqual(r3.ok, false);
    const r4 = await m.llamar({
      de: 'vendedorA',
      funcion: 'withdrawTransactionBalance',
      tipos: ['address', 'bytes32'],
      args: [DIRECCIONES.comprador.hex, X],
      timestamp: 8402,
    });
    assert.strictEqual(r4.ok, false);
    const r5 = await m.llamar({ de: 'owner', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.tercero.hex], timestamp: 8204 });
    assert.strictEqual(r5.ok, false);
    // El dinero en custodia no se mueve mientras dura la pausa:
    assert.strictEqual(BigInt(await m.saldoContrato()), BigInt(WEI.dosETH));
  });

  it('CONGELA comportamiento actual (RN-50): en pausa, las LECTURAS siguen vivas', async function () {
    const m = await base();
    const r1 = await m.leer({ de: 'owner', funcion: 'getWithdrawalPeriod', tipos: [], args: [] });
    assert.strictEqual(m.uint(r1), '300');
    const r2 = await m.leer({ de: 'owner', funcion: 'checkAdminStatus', tipos: ['address'], args: [DIRECCIONES.owner.hex] });
    assert.strictEqual(m.uint(r2), '1');
    const r3 = await m.leer({ de: 'owner', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [X] });
    assert.strictEqual(m.uint(r3), WEI.dosETH);
    const r4 = await m.leer({
      de: 'comprador',
      funcion: 'getTransactionBalance',
      tipos: ['bytes32', 'address', 'address'],
      args: [X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(r4), WEI.dosETH);
  });

  it('CONGELA comportamiento actual (RN-50): pause() desde una cuenta que no es el propietario revierte', async function () {
    const m = await base();
    const r = await m.llamar({ de: 'admin', funcion: 'pause', tipos: [], args: [], timestamp: 8210 });
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento actual (RN-50): unpause() reabre el mercado y la misma operación que falló ahora prospera', async function () {
    const m = await base();
    const r1 = await m.llamar({ de: 'owner', funcion: 'unpause', tipos: [], args: [], timestamp: 8300 });
    assert.strictEqual(r1.ok, true);
    const r2 = await m.llamar({
      de: 'vendedorA',
      funcion: 'passwordUpload',
      tipos: ['address', 'bytes32', 'string', 'string'],
      args: [DIRECCIONES.comprador.hex, X, 'IV=', 'key='],
      timestamp: 8301,
    });
    assert.strictEqual(r2.ok, true);
  });
});

describe('c07-emergencia: RN-51/A-34 — el freezer de capacidad: destroyAndSend drena TODO', function () {
  it('CONGELA comportamiento actual (RN-51): destroyAndSend desde una cuenta que no es el propietario revierte', async function () {
    const m = await base();
    const r = await m.llamar({ de: 'admin', funcion: 'destroyAndSend', tipos: ['address'], args: [DIRECCIONES.admin.hex], timestamp: 8510 });
    assert.strictEqual(r.ok, false);
    assert.strictEqual(BigInt(await m.saldoContrato()) > 0n, true, 'el contrato sigue vivo y con su custodia');
  });

  it('CONGELA comportamiento actual (RN-51/A-34): destroyAndSend transfiere TODO el balance del contrato (incluidas las custodias) a la cuenta designada', async function () {
    const m = await base();
    // Custodia viva de 2 ETH en el contrato + 0 de fees.
    const antesTercero = await m.saldo('tercero');
    const antesContrato = await m.saldoContrato();
    const r = await m.llamar({ de: 'owner', funcion: 'destroyAndSend', tipos: ['address'], args: [DIRECCIONES.tercero.hex], timestamp: 8500 });
    assert.strictEqual(r.ok, true);
    const despuesTercero = await m.saldo('tercero');
    // selfdestruct no cuesta gas al destinatario: el tercero recibe TODO.
    assert.strictEqual(
      BigInt(despuesTercero),
      BigInt(antesTercero) + BigInt(antesContrato)
    );
    // El comprador pierde su custodia sin recuperación posible: el código
    // ya no existe (getTransactionBalance leería del struct destruido).
    assert.strictEqual(BigInt(await m.saldoContrato()), 0n);
  });

  it('CONGELA comportamiento actual (A-47): tras la destrucción, TODAS las llamadas «prosperan» como no-ops silenciosos', async function () {
    const m = await base();
    // El contrato ya fue destruido por el test anterior: sin código, la
    // EVM ejecuta una cuenta vacía y devuelve éxito con retorno vacío.
    const r1 = await m.llamar({ de: 'owner', funcion: 'getWithdrawalPeriod', tipos: [], args: [], timestamp: 8600 });
    assert.strictEqual(r1.ok, true, 'la lectura prospera (no-op)');
    assert.strictEqual(r1.retorno.length, 0, 'retorno vacío: no hay código que responda');
    const r2 = await m.llamar({ de: 'vendedorA', funcion: 'passwordUpload', tipos: ['address', 'bytes32', 'string', 'string'], args: [DIRECCIONES.comprador.hex, X, 'IV=', 'key='], timestamp: 8601 });
    assert.strictEqual(r2.ok, true, 'la escritura también «prospera» (no-op): nada se guarda');
    // La custodia no vuelve: el dinero ya se fue con el selfdestruct.
    assert.strictEqual(BigInt(await m.saldoContrato()), 0n);
  });
});
