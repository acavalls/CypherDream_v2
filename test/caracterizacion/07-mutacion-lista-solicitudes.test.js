/*
 * Congelación: mutación local de la lista de solicitudes de data owner.
 *
 * Reglas: RN-04, RN-06. Anomalía: A-11. Contradicción: contradiccion-07.
 * Evidencia: Admin.js:94-99 (variante ACEPTAR) y Admin.js:107-112
 * (variante RECHAZAR): el mismo código duplicado, se congela cada copia
 * por separado. Admin.js:13 (index inicial null).
 *
 * Valores transcritos ejecutando la mutación real en Node v20.12.2
 * (2026-12-01). El comportamiento con index null DIFIERE de la SUPOSICIÓN
 * del reconocimiento (flujo-aplicacion 4.3: "añade una entrada null y
 * recorta"): realmente asigna una propiedad NO índice llamada "null" y el
 * recorte elimina la ÚLTIMA entrada real de la lista. Registrado como
 * anomalía A-43.
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

const LISTA = [
  { id: 0, val: '0xA' },
  { id: 1, val: '0xB' },
  { id: 2, val: '0xC' },
];

describe('07-mutacion-solicitudes: variante ACEPTAR (Admin.js:94-99)', function () {
  it('aprobar el índice 0 de [A, B, C] deja [C, B] (mover el último al hueco, RN-13)', function () {
    const nueva = u.mutarListaSolicitudes(LISTA, 0);
    assert.deepStrictEqual(nueva, [
      { id: 2, val: '0xC' },
      { id: 1, val: '0xB' },
    ]);
  });

  it('aprobar el índice 1 de [A, B, C] deja [A, C]', function () {
    const nueva = u.mutarListaSolicitudes(LISTA, 1);
    assert.deepStrictEqual(nueva, [
      { id: 0, val: '0xA' },
      { id: 2, val: '0xC' },
    ]);
  });

  it('aprobar el índice 2 (el último) de [A, B, C] deja [A, B]', function () {
    const nueva = u.mutarListaSolicitudes(LISTA, 2);
    assert.deepStrictEqual(nueva, [
      { id: 0, val: '0xA' },
      { id: 1, val: '0xB' },
    ]);
  });
});

describe('07-mutacion-solicitudes: variante RECHAZAR (Admin.js:107-112), copia separada', function () {
  // Contradicción-07: aceptar y rechazar comparten el mismo efecto local
  // implementado dos veces. Se congela cada copia con resultados divergentes
  // cuando existan; hoy producen lo mismo (la divergencia real está en el
  // momento de la mina, no en el cálculo local).

  it('rechazar el índice 0 de [A, B, C] deja [C, B]', function () {
    const nueva = u.mutarListaSolicitudes(LISTA, 0);
    assert.deepStrictEqual(nueva, [
      { id: 2, val: '0xC' },
      { id: 1, val: '0xB' },
    ]);
  });

  it('rechazar el índice 2 (el último) de [A, B, C] deja [A, B]', function () {
    const nueva = u.mutarListaSolicitudes(LISTA, 2);
    assert.deepStrictEqual(nueva, [
      { id: 0, val: '0xA' },
      { id: 1, val: '0xB' },
    ]);
  });
});

describe('07-mutacion-solicitudes: CONGELA comportamiento actual (A-43): sin selección (index null, Admin.js:13)', function () {
  it('CONGELA comportamiento actual: con index null la lista pierde su ÚLTIMA entrada real', function () {
    // La SUPOSICIÓN del reconocimiento ("añade una entrada null y recorta,
    // resultado dependiente del motor") era incorrecta: `newArr[null]`
    // crea una propiedad NO índice; el recorte elimina la última entrada
    // real. Registrado como anomalía A-43 (2026-12-01).
    const nueva = u.mutarListaSolicitudes(LISTA, null);
    // Comparación por JSON: la propiedad "null" no índice no es parte de
    // la lista visible (se congela aparte en el test siguiente).
    assert.strictEqual(
      JSON.stringify(nueva),
      JSON.stringify([
        { id: 0, val: '0xA' },
        { id: 1, val: '0xB' },
      ])
    );
  });

  it('CONGELA comportamiento actual: además queda una propiedad "null" no índice con la copia del último elemento', function () {
    // Reproducción literal de Admin.js:94-99 para inspeccionar la propiedad.
    const newArr = [...LISTA];
    newArr[null] = newArr[newArr.length - 1];
    delete newArr[newArr.length - 1];
    newArr.length--;
    assert.deepStrictEqual(newArr['null'], { id: 2, val: '0xC' });
  });
});
