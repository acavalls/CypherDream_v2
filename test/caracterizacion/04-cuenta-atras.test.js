/*
 * Congelación: cuenta atrás mostrada al usuario (plazos).
 *
 * Reglas: RN-45 (foto congelada), RN-46 (custodia inexistente = negativo
 * gigante), RN-47 (frontera estricta). Anomalías: A-16. Contradicción:
 * contradiccion-06.
 * Evidencia: Buyer.js:390 (comprador), MyDeals.js:220 (vendedor);
 * Marketplace.sol:35 (periodo 5 minutos = 300 s), Marketplace.sol:548-560
 * (checkpoint 0 cuando no hay custodia).
 *
 * Simulación realista: `time` es el instante leído UNA vez al montar la
 * página y `checkpoint` el inicio de la custodia (pasado o 0 si no existe).
 * La variante en horas de MyDeals.js:219 está COMENTADA: código muerto, no
 * se congela.
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

const PERIODO = 300; // Marketplace.sol:35: withdrawalWaitPeriod = 5 minutes
const T = 1000; // instante de bloque leído una vez (Buyer.js:55)

describe('04-cuenta-atras: implementación del comprador (Buyer.js:390)', function () {
  it('recién pagado (checkpoint = time): muestra 5 mins', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T, T, PERIODO)), '5');
  });

  it('1 segundo consumido (checkpoint = time - 1): muestra 4 mins (truncado hacia abajo)', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 1, T, PERIODO)), '4');
  });

  it('59 segundos consumidos: sigue mostrando 4 mins (truncado)', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 59, T, PERIODO)), '4');
  });

  it('60 segundos consumidos: muestra 4 mins', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 60, T, PERIODO)), '4');
  });

  it('299 segundos consumidos (1 s para vencer): muestra 0 mins', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 299, T, PERIODO)), '0');
  });

  it('CONGELA comportamiento actual (RN-47): en el instante exacto del vencimiento (checkpoint = time - 300) muestra 0 mins', function () {
    // Frontera estricta del contrato (now > cp + 300); la cuenta atrás del
    // cliente muestra 0 justo en el vencimiento.
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 300, T, PERIODO)), '0');
  });

  it('CONGELA comportamiento actual (A-16): 1 segundo tras el vencimiento muestra "0" (cero negativo de parseInt, no -1)', function () {
    // parseInt(-1/60) = -0; String(-0) = "0". La cuenta atrás se queda en
    // "0mins" durante los primeros 60 s tras vencer.
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 301, T, PERIODO)), '0');
  });

  it('1 minuto tras el vencimiento: muestra -1 mins', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 360, T, PERIODO)), '-1');
  });

  it('55 minutos tras el vencimiento: muestra -55 mins', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(T - 3600, T, PERIODO)), '-55');
  });

  it('CONGELA comportamiento actual (A-16): checkpoint 0 (custodia inexistente) con time ~1.000.000.000 muestra -16666661 mins', function () {
    // Dato real del reconocimiento (RN-46): parseInt(((0 - 1000000000) + 300)/60).
    assert.strictEqual(String(u.minutosRestantesBuyer(0, 1000000000, PERIODO)), '-16666661');
  });

  it('CONGELA comportamiento actual (A-16): checkpoint 0 con time 0 muestra 5 mins (falso "cinco minutos disponibles")', function () {
    assert.strictEqual(String(u.minutosRestantesBuyer(0, 0, PERIODO)), '5');
  });
});

describe('04-cuenta-atras: implementación del vendedor (MyDeals.js:220, copia separada)', function () {
  it('recién entregada la contraseña (checkpoint = time): 5 mins', function () {
    assert.strictEqual(String(u.minutosRestantesMyDeals(T, T, PERIODO)), '5');
  });

  it('CONGELA comportamiento actual (A-16): checkpoint 0 con time ~1.000.000.000 muestra -16666661 mins', function () {
    assert.strictEqual(String(u.minutosRestantesMyDeals(0, 1000000000, PERIODO)), '-16666661');
  });

  it('1 segundo tras el vencimiento: "0" (cero negativo), igual que la copia del comprador', function () {
    assert.strictEqual(String(u.minutosRestantesMyDeals(T - 301, T, PERIODO)), '0');
  });
});
