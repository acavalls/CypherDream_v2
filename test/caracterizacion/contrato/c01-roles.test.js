/*
 * Congelación ON-CHAIN: identidad, roles y permisos.
 *
 * Reglas: RN-01, RN-02, RN-03. Evidencia del contrato:
 * Marketplace.sol:39-42 (constructor), 111-118 (addAdmin onlyAdmin),
 * 120-127 (removeAdmin onlyOwner), 406-425 (lecturas de estado).
 * Tiempos: Marketplace.sol:35 (periodo), 541-546 (getTime).
 *
 * Método: cada valor esperado se transcribió EJECUTANDO el bytecode real
 * (blockchain/artifacts/.../Marketplace.json, portado 0.8) en la EVM ya
 * instalada (ethereumjs-vm 2.4.0) con timestamps de bloque controlados. Los tests
 * están prefijados "CONGELA comportamiento actual:" cuando congelan una
 * anomalía o regla explícita del registro.
 */

'use strict';

const assert = require('assert');
const { Mundo, DIRECCIONES } = require('./harness');

let mundoPromesa = null;
function mundo() {
  if (!mundoPromesa) mundoPromesa = Mundo.crear();
  return mundoPromesa;
}

describe('c01-roles: RN-01 — el desplegador nace admin y propietario a la vez', function () {
  it('CONGELA comportamiento actual (RN-01): checkAdminStatus(owner) es true desde el minuto cero', async function () {
    const m = await mundo();
    const r = await m.leer({ de: 'owner', funcion: 'checkAdminStatus', tipos: ['address'], args: [DIRECCIONES.owner.hex] });
    assert.strictEqual(m.uint(r), '1');
  });

  it('CONGELA comportamiento actual (RN-01): checkMKOwnerStatus(owner) es true desde el minuto cero', async function () {
    const m = await mundo();
    const r = await m.leer({ de: 'owner', funcion: 'checkMKOwnerStatus', tipos: ['address'], args: [DIRECCIONES.owner.hex] });
    assert.strictEqual(m.uint(r), '1');
  });

  it('una cuenta cualquiera no es admin ni propietario', async function () {
    const m = await mundo();
    const r1 = await m.leer({ de: 'tercero', funcion: 'checkAdminStatus', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    const r2 = await m.leer({ de: 'tercero', funcion: 'checkMKOwnerStatus', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(m.uint(r1), '0');
    assert.strictEqual(m.uint(r2), '0');
  });
});

describe('c01-roles: RN-02 — alta de admins potestad de cualquier admin; baja solo del propietario', function () {
  it('addAdmin(admin) desde el propietario prospera y el flag se lee true', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'owner', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(r.ok, true);
    const r2 = await m.leer({ de: 'owner', funcion: 'checkAdminStatus', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(m.uint(r2), '1');
  });

  it('CONGELA comportamiento actual (RN-02): addAdmin desde una cuenta que NO es admin revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'vendedorA', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(r.ok, false);
  });

  it('CONGELA comportamiento actual (RN-02): removeAdmin desde un admin que NO es propietario revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'admin', funcion: 'removeAdmin', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(r.ok, false);
  });

  it('removeAdmin desde el propietario prospera', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'owner', funcion: 'removeAdmin', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(r.ok, true);
    const r2 = await m.leer({ de: 'owner', funcion: 'checkAdminStatus', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(m.uint(r2), '0');
  });

  it('removeAdmin de una cuenta que no es admin revierte', async function () {
    const m = await mundo();
    const r = await m.llamar({ de: 'owner', funcion: 'removeAdmin', tipos: ['address'], args: [DIRECCIONES.tercero.hex] });
    assert.strictEqual(r.ok, false);
  });
});

describe('c01-roles: RN-03 — no existen administradores duplicados', function () {
  it('CONGELA comportamiento actual (RN-03): addAdmin de una cuenta YA admin revierte', async function () {
    const m = await mundo();
    const r1 = await m.llamar({ de: 'owner', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(r1.ok, true);
    const r2 = await m.llamar({ de: 'owner', funcion: 'addAdmin', tipos: ['address'], args: [DIRECCIONES.admin.hex] });
    assert.strictEqual(r2.ok, false);
  });
});

describe('c01-roles: constantes y tiempo del contrato', function () {
  it('CONGELA comportamiento DESTINO (P1/P1b): getWithdrawalPeriod devuelve 432000 (5 días)', async function () {
    const m = await mundo();
    const r = await m.leer({ de: 'owner', funcion: 'getWithdrawalPeriod', tipos: [], args: [] });
    assert.strictEqual(m.uint(r), '432000');
  });

  it('getTime devuelve el timestamp del bloque en el que se ejecuta (RN-45)', async function () {
    const m = await mundo();
    const r = await m.leer({ de: 'owner', funcion: 'getTime', tipos: [], args: [], timestamp: 12345 });
    assert.strictEqual(m.uint(r), '12345');
  });

  it('CONGELA comportamiento actual (A-16, raíz on-chain): el checkpoint de una custodia inexistente es 0', async function () {
    // getWithdrawalCheckpointStartBuyer sin compra previa: devuelve 0 sin
    // tratar el vacío (Marketplace.sol:555-560). Es la raíz del
    // -16666661 mins congelado en el cliente (04-cuenta-atras).
    const m = await mundo();
    const r = await m.leer({
      de: 'owner',
      funcion: 'getWithdrawalCheckpointStartBuyer',
      tipos: ['bytes32', 'address', 'address'],
      args: ['0x' + 'ab'.repeat(32), DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
    });
    assert.strictEqual(m.uint(r), '0');
  });
});
