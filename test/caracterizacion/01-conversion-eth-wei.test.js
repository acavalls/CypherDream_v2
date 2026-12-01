/*
 * Congelación: conversión ETH <-> wei del cliente.
 *
 * Reglas: RN-23. Anomalías: A-23. Contradicción: contradiccion-04.
 * Evidencia: Forms.js:180, MyDatasets.js:74, GenomicsForm.js:233,
 * DicomForm.js:232, MyDatasets.js:43, Buyer.js:82, 91.
 *
 * Método: cada valor esperado se transcribió ejecutando la MISMA expresión
 * del código de producción en Node v20.12.2 (2026-12-01), no el valor
 * decimal teórico.
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('01-conversion-eth-wei: conversión del formulario (Forms.js:180 y MyDatasets.js:74)', function () {
  // La fórmula de producción es: new BigNumber(Math.pow(10, 18) * price)
  // El float se calcula ANTES de envolver en BigNumber (RN-23).

  it('precio "2" ETH produce 2000000000000000000 wei exactos', function () {
    assert.strictEqual(u.precioAWeiFormulario('2').toString(), '2000000000000000000');
  });

  it('precio "0.001" ETH produce 1000000000000000 wei exactos', function () {
    assert.strictEqual(u.precioAWeiFormulario('0.001').toString(), '1000000000000000');
  });

  it('precio "8.2" ETH produce 8199999999999999000 wei (desviado del decimal escrito)', function () {
    // Dato real del reconocimiento (RN-23): 8.2 -> 8199999999999999000
    assert.strictEqual(u.precioAWeiFormulario('8.2').toString(), '8199999999999999000');
  });

  it('precio "0.07" ETH produce 70000000000000010 wei (+10 wei por exceso)', function () {
    // Dato real del reconocimiento (RN-23/A-23).
    assert.strictEqual(u.precioAWeiFormulario('0.07').toString(), '70000000000000010');
  });

  it('precio "2.05" ETH produce 2049999999999999700 wei (caso de contraste RN-14)', function () {
    // Dato real del reconocimiento (RN-14 y RN-23).
    assert.strictEqual(u.precioAWeiFormulario('2.05').toString(), '2049999999999999700');
  });

  it('precio "1.1" ETH produce 1100000000000000100 wei (+100 wei por exceso)', function () {
    assert.strictEqual(u.precioAWeiFormulario('1.1').toString(), '1100000000000000100');
  });

  it('precio "3.14" ETH produce 3140000000000000000 wei exactos', function () {
    assert.strictEqual(u.precioAWeiFormulario('3.14').toString(), '3140000000000000000');
  });

  it('precio "0.5" ETH produce 500000000000000000 wei exactos', function () {
    assert.strictEqual(u.precioAWeiFormulario('0.5').toString(), '500000000000000000');
  });

  it('precio "0" ETH produce 0 wei (producto gratuito: RN-09, confirmado por negocio 2026-11-18)', function () {
    assert.strictEqual(u.precioAWeiFormulario('0').toString(), '0');
  });

  it('CONGELA comportamiento actual (A-42): precio vacío "" produce 0 wei, NO NaN', function () {
    // RN-09 y A-08 documentan "entrada vacía -> NaN -> revierte la
    // publicación". La ejecución real de la expresión de producción
    // (Forms.js:180) da `Math.pow(10, 18) * "" === 0`: publica un dataset
    // GRATUITO sin revertir. Hallazgo registrado como A-42.
    assert.strictEqual(u.precioAWeiFormulario('').toString(), '0');
  });

  it('precio undefined produce BigNumber "NaN" (cadena) en bignumber.js 8.0.1, sin lanzar', function () {
    assert.strictEqual(u.precioAWeiFormulario(undefined).toString(), 'NaN');
  });

  it('precio "123.456789" ETH produce 123456789000000000000 wei', function () {
    assert.strictEqual(u.precioAWeiFormulario('123.456789').toString(), '123456789000000000000');
  });

  it('precio "1e-7" ETH produce 100000000000 wei', function () {
    assert.strictEqual(u.precioAWeiFormulario('1e-7').toString(), '100000000000');
  });

  it('precio "0.000000000000000001" ETH produce 1 wei (mínimo representable)', function () {
    assert.strictEqual(u.precioAWeiFormulario('0.000000000000000001').toString(), '1');
  });
});

describe('01-conversion-eth-wei: compra por GENOMICS (GenomicsForm.js:233, crudo sin BigNumber)', function () {
  it('precio "2" ETH produce el float 2000000000000000000', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('2').toString(), '2000000000000000000');
  });

  it('precio "0.07" ETH produce el float 70000000000000010', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('0.07').toString(), '70000000000000010');
  });

  it('precio "2.05" ETH produce el float 2049999999999999700', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('2.05').toString(), '2049999999999999700');
  });

  it('precio "8.2" ETH produce el float 8199999999999999000', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('8.2').toString(), '8199999999999999000');
  });

  it('precio "" produce el float 0 (compra gratuita, no NaN)', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('').toString(), '0');
  });

  it('precio "0" produce el float 0', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('0').toString(), '0');
  });

  it('frontera de desviación: "2" es exacto y "0.07" no lo es (misma fórmula)', function () {
    assert.strictEqual(u.precioAWeiCrudoGenomics('2'), 2000000000000000000);
    assert.notStrictEqual(u.precioAWeiCrudoGenomics('0.07'), 70000000000000000);
  });
});

describe('01-conversion-eth-wei: compra por DICOM (DicomForm.js:232, copia separada de GenomicsForm)', function () {
  // Contradicción-03: DicomForm es un fork de GenomicsForm. Se congela
  // CADA implementación por separado aunque hoy coincidan.

  it('precio "2.05" ETH produce el float 2049999999999999700', function () {
    assert.strictEqual(u.precioAWeiCrudoDicom('2.05').toString(), '2049999999999999700');
  });

  it('precio "0.07" ETH produce el float 70000000000000010', function () {
    assert.strictEqual(u.precioAWeiCrudoDicom('0.07').toString(), '70000000000000010');
  });

  it('precio "8.2" ETH produce el float 8199999999999999000', function () {
    assert.strictEqual(u.precioAWeiCrudoDicom('8.2').toString(), '8199999999999999000');
  });

  it('precio "" produce el float 0', function () {
    assert.strictEqual(u.precioAWeiCrudoDicom('').toString(), '0');
  });
});

describe('01-conversion-eth-wei: precio mostrado al usuario (MyDatasets.js:43, Buyer.js:82 y 91)', function () {
  it('wei 8199999999999999000 se muestra como 8.2', function () {
    assert.strictEqual(u.precioMostrado(8199999999999999000).toString(), '8.2');
  });

  it('wei 70000000000000010 se muestra como 0.07', function () {
    assert.strictEqual(u.precioMostrado(70000000000000010).toString(), '0.07');
  });

  it('wei 2049999999999999700 se muestra como 2.05', function () {
    assert.strictEqual(u.precioMostrado(2049999999999999700).toString(), '2.05');
  });

  it('wei 1000000000000000000 se muestra como 1', function () {
    assert.strictEqual(u.precioMostrado(1000000000000000000).toString(), '1');
  });

  it('wei 0 se muestra como 0', function () {
    assert.strictEqual(u.precioMostrado(0).toString(), '0');
  });
});
