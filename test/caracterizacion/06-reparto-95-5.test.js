/*
 * Congelación: reparto 95 % vendedor / 5 % comisión con división entera.
 *
 * Regla: RN-30. Anomalía: A-10.
 * Evidencia: Marketplace.sol:294-297 (rest = balances*95/100;
 * feeValue = balances*5/100) y Marketplace.sol:223-230 (ownerWithdrawal
 * solo transfiere `fees`).
 *
 * IMPORTANTE: el contrato no es ejecutable en esta red (truffle no está
 * disponible y no se puede instalar: constitución, cero dependencias
 * nuevas). Aquí se congela la ARITMÉTICA ENTERA SIN SIGNO de las líneas
 * 295-296 del contrato, replicada con BigInt (misma división truncada).
 * El test on-chain que ejecute el contrato real queda registrado como
 * cobertura pendiente.
 *
 * Valores transcritos ejecutando la replicación en Node v20.12.2
 * (2026-12-01). El caso 99 wei coincide con el "dato real" de RN-30/A-10.
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('06-reparto-95-5: caso de contraste del documento (RN-30, A-10)', function () {
  it('balance 99 wei -> vendedor 94, comisión 4, repartido 98, 1 wei bloqueado para siempre', function () {
    assert.deepStrictEqual(u.reparto95y5('99'), {
      vendedor: '94',
      comision: '4',
      repartido: '98',
      bloqueado: '1',
    });
  });
});

describe('06-reparto-95-5: fronteras alrededor del múltiplo exacto de 20 wei', function () {
  it('19 wei (justo debajo de 20) -> 18 + 0 = 18; 1 wei bloqueado', function () {
    assert.deepStrictEqual(u.reparto95y5('19'), {
      vendedor: '18',
      comision: '0',
      repartido: '18',
      bloqueado: '1',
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

  it('21 wei (justo encima de 20) -> 19 + 1 = 20; 1 wei bloqueado', function () {
    assert.deepStrictEqual(u.reparto95y5('21'), {
      vendedor: '19',
      comision: '1',
      repartido: '20',
      bloqueado: '1',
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

  it('101 wei -> 95 + 5 = 100; 1 wei bloqueado', function () {
    assert.deepStrictEqual(u.reparto95y5('101'), {
      vendedor: '95',
      comision: '5',
      repartido: '100',
      bloqueado: '1',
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

  it('balance 1 wei -> 0 + 0 = 0; el wei entero bloqueado (el vendedor no recibe nada)', function () {
    assert.deepStrictEqual(u.reparto95y5('1'), {
      vendedor: '0',
      comision: '0',
      repartido: '0',
      bloqueado: '1',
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
