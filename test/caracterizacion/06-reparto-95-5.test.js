/*
 * Congelación: reparto 95 % vendedor / 5 % comisión con división entera.
 *
 * Regla: RN-30. Decisión de destino: A-10 (reparto con un solo truncado,
 * sin wei huérfanos; decisión 2026-12-06: la comisión absorbe el redondeo).
 * Evidencia DESTINO: Marketplace.sol:383-384
 *   uint rest = balances * 95 / 100;   // vendedor
 *   uint feeValue = balances - rest;   // comisión (absorbe el redondeo)
 *
 * El reparto anterior truncaba por separado (rest = 95%, fee = 5%) y dejaba
 * wei huérfanos; A-10 lo sustituye por un solo truncado. Aquí se congela la
 * ARITMÉTICA ENTERA SIN SIGNO de las líneas del contrato, replicada con
 * BigInt (misma división truncada). La cobertura on-chain del contrato real
 * está en c05-retiro y en blockchain/test/cobro.test.ts.
 *
 * Valores transcritos ejecutando la replicación en Node v20 (2026-12-06).
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('06-reparto-95-5: caso de contraste del documento (RN-30, A-10)', function () {
  it('balance 99 wei -> vendedor 94, comisión 5, repartido 99, 0 wei bloqueados', function () {
    assert.deepStrictEqual(u.reparto95y5('99'), {
      vendedor: '94',
      comision: '5',
      repartido: '99',
      bloqueado: '0',
    });
  });
});

describe('06-reparto-95-5: fronteras alrededor del múltiplo exacto de 20 wei', function () {
  it('19 wei (justo debajo de 20) -> 18 + 1 = 19; 0 wei bloqueados', function () {
    assert.deepStrictEqual(u.reparto95y5('19'), {
      vendedor: '18',
      comision: '1',
      repartido: '19',
      bloqueado: '0',
    });
  });

  it('20 wei (valor exacto) -> 19 + 1 = 20; nada bloqueado', function () {
    assert.deepStrictEqual(u.reparto95y5('20'), {
      vendedor: '19',
      comision: '1',
      repartido: '20',
      bloqueado: '0',
    });
  });

  it('21 wei (justo encima de 20) -> 19 + 2 = 21; 0 wei bloqueados', function () {
    assert.deepStrictEqual(u.reparto95y5('21'), {
      vendedor: '19',
      comision: '2',
      repartido: '21',
      bloqueado: '0',
    });
  });

  it('100 wei (múltiplo exacto) -> 95 + 5 = 100; nada bloqueado', function () {
    assert.deepStrictEqual(u.reparto95y5('100'), {
      vendedor: '95',
      comision: '5',
      repartido: '100',
      bloqueado: '0',
    });
  });

  it('101 wei -> 95 + 6 = 101; 0 wei bloqueados', function () {
    assert.deepStrictEqual(u.reparto95y5('101'), {
      vendedor: '95',
      comision: '6',
      repartido: '101',
      bloqueado: '0',
    });
  });
});

describe('06-reparto-95-5: casos extremos e importes reales', function () {
  it('balance 0 wei -> 0 + 0 = 0; nada bloqueado (retiro de deal sin saldo)', function () {
    assert.deepStrictEqual(u.reparto95y5('0'), {
      vendedor: '0',
      comision: '0',
      repartido: '0',
      bloqueado: '0',
    });
  });

  it('balance 1 wei -> 0 + 1 = 1; el vendedor no recibe nada y la comisión se queda el wei', function () {
    assert.deepStrictEqual(u.reparto95y5('1'), {
      vendedor: '0',
      comision: '1',
      repartido: '1',
      bloqueado: '0',
    });
  });

  it('0,001 ETH (1000000000000000 wei, importe real de precio decimal) -> reparto exacto, nada bloqueado', function () {
    assert.deepStrictEqual(u.reparto95y5('1000000000000000'), {
      vendedor: '950000000000000',
      comision: '50000000000000',
      repartido: '1000000000000000',
      bloqueado: '0',
    });
  });

  it('2 ETH (2000000000000000000 wei, caso RN-14) -> 1900000000000000000 + 100000000000000000 exactos', function () {
    assert.deepStrictEqual(u.reparto95y5('2000000000000000000'), {
      vendedor: '1900000000000000000',
      comision: '100000000000000000',
      repartido: '2000000000000000000',
      bloqueado: '0',
    });
  });
});
