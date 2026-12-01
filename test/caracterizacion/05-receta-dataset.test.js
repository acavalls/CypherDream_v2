/*
 * Congelación: receta física del dataset.
 *
 * Regla: RN-43. Evidencia: Forms.js:301 (directorio base),
 * Forms.js:313-317 (size: 37), Forms.js:363 (chunk 30000000),
 * Forms.js:414-440 (nombres por umbrales 10/100/1000).
 *
 * Valores transcritos ejecutando los bucles reales en Node v20.12.2
 * (2026-12-01).
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('05-receta: constantes mágicas congeladas (RN-43)', function () {
  it('directorio base vacío: QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn (Forms.js:301)', function () {
    assert.strictEqual(u.DIRECTORIO_BASE_VACIO, 'QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn');
  });

  it('tamaño de enlace declarado: 37, independiente del tamaño real (Forms.js:315)', function () {
    assert.strictEqual(u.SIZE_ENLACE_DECLARADO, 37);
  });

  it('chunk de cifrado: 30000000 bytes (Forms.js:363)', function () {
    assert.strictEqual(u.CHUNK_SIZE, 30000000);
  });
});

describe('05-receta: número de partes por tamaño de fichero (fronteras alrededor de chunk_size)', function () {
  it('0 bytes produce 0 partes (el stream no emite datos)', function () {
    assert.strictEqual(u.numeroDePartes(0), 0);
  });

  it('1 byte produce 1 parte', function () {
    assert.strictEqual(u.numeroDePartes(1), 1);
  });

  it('CONGELA comportamiento actual (RN-43): justo debajo del umbral, 29999999 bytes produce 1 parte', function () {
    assert.strictEqual(u.numeroDePartes(29999999), 1);
  });

  it('el valor exacto del umbral, 30000000 bytes, produce 1 parte', function () {
    assert.strictEqual(u.numeroDePartes(30000000), 1);
  });

  it('justo encima del umbral, 30000001 bytes produce 2 partes', function () {
    assert.strictEqual(u.numeroDePartes(30000001), 2);
  });

  it('65 MB producen 3 partes (ejemplo de RN-43)', function () {
    assert.strictEqual(u.numeroDePartes(65000000), 3);
  });

  it('70 MB producen 3 partes (ejemplo de RN-43: 3 partes de ~30 MB)', function () {
    assert.strictEqual(u.numeroDePartes(70000000), 3);
  });

  it('90 MB producen 3 partes', function () {
    assert.strictEqual(u.numeroDePartes(90000000), 3);
  });
});

describe('05-receta: nombres de partes con umbrales 10/100/1000 (Forms.js:414-440)', function () {
  // Cada contador se prueba por los dos lados y en el valor exacto de cada
  // umbral.

  it('contador 1 -> part_0000.txt', function () {
    assert.strictEqual(u.nombreParte(1), 'part_0000.txt');
  });

  it('contador 9 (justo debajo del umbral 10) -> part_0008.txt', function () {
    assert.strictEqual(u.nombreParte(9), 'part_0008.txt');
  });

  it('contador 10 (valor exacto del umbral) -> part_0009.txt', function () {
    assert.strictEqual(u.nombreParte(10), 'part_0009.txt');
  });

  it('contador 11 (justo encima del umbral 10) -> part_0010.txt', function () {
    assert.strictEqual(u.nombreParte(11), 'part_0010.txt');
  });

  it('contador 99 (justo debajo del umbral 100) -> part_0098.txt', function () {
    assert.strictEqual(u.nombreParte(99), 'part_0098.txt');
  });

  it('contador 100 (valor exacto del umbral) -> part_0099.txt', function () {
    assert.strictEqual(u.nombreParte(100), 'part_0099.txt');
  });

  it('contador 101 (justo encima del umbral 100) -> part_0100.txt', function () {
    assert.strictEqual(u.nombreParte(101), 'part_0100.txt');
  });

  it('contador 999 (justo debajo del umbral 1000) -> part_0998.txt', function () {
    assert.strictEqual(u.nombreParte(999), 'part_0998.txt');
  });

  it('contador 1000 (valor exacto del umbral) -> part_0999.txt', function () {
    assert.strictEqual(u.nombreParte(1000), 'part_0999.txt');
  });

  it('contador 1001 (justo encima del umbral 1000) -> part_1000.txt', function () {
    assert.strictEqual(u.nombreParte(1001), 'part_1000.txt');
  });
});
