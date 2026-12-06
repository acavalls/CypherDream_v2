/*
 * Congelación del golden master ON-CHAIN: el flujo completo del contrato
 * (Marketplace.sol) ejecutado de nuevo contra el bytecode real y comparado
 * byte a byte con master-contrato.json.
 *
 * Si este test falla, el contrato ha cambiado de comportamiento: NO se
 * corrige el master. Se registra la divergencia y solo una decisión de
 * negocio documentada (LEEME) autoriza regenerarlo.
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { ejecutarEscenario } = require('./escenario');

const MASTER = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'master-contrato.json'), 'utf8')
);

describe('c08-master-contrato: congelación byte a byte del flujo completo on-chain', function () {
  it('el master on-chain existe y declara su fecha de congelación', function () {
    assert.strictEqual(MASTER.descripcion.includes('Marketplace.sol'), true);
    // Regenerado el 2026-12-06 con A-10 (reparto 95/5 sin huérfanos),
    // A-44 (getFees) y A-45 (el retiro del vendedor no marca al comprador),
    // sobre el escenario que ya congelaba P1/P11, P6/P8/P10 y P13/P24.
    assert.strictEqual(MASTER.fechaCongelacion, '2026-12-06');
  });

  it('CONGELA comportamiento actual: el flujo completo re-ejecutado coincide byte a byte con el master', async function () {
    const actual = await ejecutarEscenario();
    assert.deepStrictEqual(actual, MASTER);
  });

  it('CONGELA comportamiento actual (RN-33): el 95 % del retiro y las fees cuadran wei a wei con los saldos finales', function () {
    const saldos = MASTER.estadoFinal.saldos;
    const gasDe = (quien) =>
      MASTER.pasos
        .filter((p) => p.de === quien)
        .reduce((acc, p) => acc + BigInt(p.gasUsed), 0n);
    // vendedorA: 100 ETH iniciales + 1.9 ETH del retiro - gas de sus pasos.
    const esperadoVendedor =
      BigInt('100000000000000000000') +
      BigInt('1900000000000000000') -
      gasDe('vendedorA');
    assert.strictEqual(BigInt(saldos.vendedorA), esperadoVendedor);
    // owner: 1000 ETH iniciales + 0.1 ETH de fees - gas de sus pasos
    // (incluido el despliegue, que paga el owner).
    const esperadoOwner =
      BigInt('1000000000000000000000') +
      BigInt('100000000000000000') -
      gasDe('owner');
    assert.strictEqual(BigInt(saldos.owner), esperadoOwner);
    // El comprador: 100 ETH - 2 ETH (X) - 0 fees de Y (recuperada)
    // - gas de sus pasos (la compra de Z revierte y no mueve ETH).
    const esperadoComprador =
      BigInt('100000000000000000000') -
      BigInt('2000000000000000000') -
      gasDe('comprador');
    assert.strictEqual(BigInt(saldos.comprador), esperadoComprador);
    // Contrato: solo quedan las custodias abiertas (ninguna) + huérfanos 0.
    // ('0x' es como el harness imprime un saldo cero real.)
    assert.strictEqual(BigInt(saldos.contrato === '0x' ? '0' : saldos.contrato), 0n);
  });

  it('CONGELA comportamiento DESTINO (RN-36/P6): al final Y no está (recuperada) y Z tampoco (compra bloqueada)', function () {
    const lista = MASTER.estadoFinal.estados.listaComprador;
    assert.strictEqual(lista.includes('0x' + 'f1'.repeat(32)), true);
    assert.strictEqual(lista.includes('0x' + 'f2'.repeat(32)), false);
    assert.strictEqual(lista.includes('0x' + 'f3'.repeat(32)), false);
  });

  it('CONGELA comportamiento DESTINO (P6/A-03): la compra de Z retirado revierte y no hay deal fantasma', function () {
    const pasoZ = MASTER.pasos.find((p) => p.paso.includes('Z retirado'));
    assert.strictEqual(pasoZ.ok, false);
    assert.strictEqual(MASTER.estadoFinal.estados.esCompradorZ, '0');
    assert.strictEqual(MASTER.estadoFinal.estados.vendedorAesOwnerZ, '0');
    assert.strictEqual(MASTER.estadoFinal.estados.precioZ, '0');
    assert.strictEqual(MASTER.estadoFinal.estados.activoZ, '0');
    assert.strictEqual(
      MASTER.estadoFinal.estados.vendedorAesDatasetOwnerZ,
      MASTER.cuentas.vendedorA.toLowerCase()
    );
  });
});
