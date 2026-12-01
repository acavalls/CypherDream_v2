/*
 * Congelación: búsqueda parcial (unión) vs total (intersección).
 *
 * Reglas: RN-39, RN-40. Anomalía: A-20 (confirmada INTENCIONAL por el
 * negocio el 2026-11-18). Contradicciones: contradiccion-02 y 03.
 * Evidencia: GenomicsForm.js:98-165 y DicomForm.js:94-161.
 *
 * Base de datos fija de contraste: la del ejemplo de reglas-de-negocio.md
 * (RN-40) ampliada con R3 para la igualdad exacta sin normalización (RN-39).
 * Cada valor esperado se transcribió ejecutando los bucles reales
 * transcritos (2026-12-01).
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

// Base fija del índice (claves de objeto: orden de inserción R1, R2, R3).
const BASE = {
  R1: { Age: '30', Country: 'España', Data: 'VCF' },
  R2: { Age: '40', Country: 'Francia', Data: 'VCF' },
  R3: { Age: '30', Country: 'SPAIN', Data: 'BAM' },
};

function claves(resultados) {
  // Identifica cada registro por su contenido para comparar conjuntos.
  return resultados.map((r) => r.Age + '/' + r.Country + '/' + r.Data).join('|');
}

describe('02-busqueda: ejemplo de contraste del documento (RN-40): 3 criterios rellenos', function () {
  const consulta = u.formulario({ Age: '30', Country: 'Francia', Data: 'VCF' });

  it('CONGELA comportamiento actual: parcial (unión) devuelve R1, R3 y R2 en ese orden', function () {
    // R1 cumple Age; R3 cumple Age; R2 cumple Country. La deduplicación
    // conserva la primera aparición: orden de filtros Age, Country, Data.
    assert.strictEqual(
      claves(u.busquedaParcialGenomics(consulta, BASE)),
      '30/España/VCF|30/SPAIN/BAM|40/Francia/VCF'
    );
  });

  it('CONGELA comportamiento actual: total (intersección) devuelve NINGUNO', function () {
    // R1 falla Country; R2 falla Age; R3 falla Country y Data.
    assert.strictEqual(u.busquedaTotalGenomics(consulta, BASE).length, 0);
  });

  it('la misma entrada con 2+ criterios DIVERGE entre parcial y total (contradicción-02)', function () {
    const parcial = u.busquedaParcialGenomics(consulta, BASE);
    const total = u.busquedaTotalGenomics(consulta, BASE);
    assert.notDeepStrictEqual(claves(parcial), claves(total));
  });
});

describe('02-busqueda: frontera por número de criterios (parcial y total convergen con 0-1, divergen con 2+)', function () {
  it('0 criterios rellenos: parcial devuelve vacío', function () {
    // reduce((a,b)=>a.concat(b)) sobre arrays de filtros vacíos: el primer
    // elemento del reduce es un array vacío (filtro por Age='') -> [].
    const consulta = u.formulario({ Age: '', Country: '', Data: '' });
    assert.deepStrictEqual(u.busquedaParcialGenomics(consulta, BASE), []);
  });

  it('0 criterios rellenos: total devuelve vacío (formData vacío, boolMatch vacío)', function () {
    const consulta = u.formulario({ Age: '', Country: '', Data: '' });
    assert.deepStrictEqual(u.busquedaTotalGenomics(consulta, BASE), []);
  });

  it('1 criterio relleno (Data=VCF): parcial devuelve R1 y R2', function () {
    const consulta = u.formulario({ Age: '', Country: '', Data: 'VCF' });
    assert.strictEqual(
      claves(u.busquedaParcialGenomics(consulta, BASE)),
      '30/España/VCF|40/Francia/VCF'
    );
  });

  it('1 criterio relleno (Data=VCF): total devuelve R1 y R2 (CONVERGENCIA en 1 criterio)', function () {
    const consulta = u.formulario({ Age: '', Country: '', Data: 'VCF' });
    assert.strictEqual(
      claves(u.busquedaTotalGenomics(consulta, BASE)),
      '30/España/VCF|40/Francia/VCF'
    );
  });

  it('2 criterios rellenos (Age=30, Country=España): parcial devuelve R1 y R3', function () {
    const consulta = u.formulario({ Age: '30', Country: 'España', Data: '' });
    assert.strictEqual(
      claves(u.busquedaParcialGenomics(consulta, BASE)),
      '30/España/VCF|30/SPAIN/BAM'
    );
  });

  it('2 criterios rellenos (Age=30, Country=España): total devuelve SOLO R1 (DIVERGENCIA en 2)', function () {
    const consulta = u.formulario({ Age: '30', Country: 'España', Data: '' });
    assert.strictEqual(claves(u.busquedaTotalGenomics(consulta, BASE)), '30/España/VCF');
  });
});

describe('02-busqueda: igualdad exacta sin normalización (RN-39)', function () {
  it('buscar Country=España NO casa con el registro cuyo Country es "SPAIN" (mayúsculas)', function () {
    const consulta = u.formulario({ Age: '', Country: 'España', Data: '' });
    const total = u.busquedaTotalGenomics(consulta, BASE);
    // R3 (SPAIN) queda fuera; solo R1 tiene España exacta.
    assert.strictEqual(claves(total), '30/España/VCF');
  });

  it('parcial con Country=SPAIN: solo R3', function () {
    const consulta = u.formulario({ Age: '', Country: 'SPAIN', Data: '' });
    assert.strictEqual(
      claves(u.busquedaParcialGenomics(consulta, BASE)),
      '30/SPAIN/BAM'
    );
  });

  it('criterio de campo que no existe en los registros: parcial y total devuelven vacío', function () {
    const consulta = u.formulario({ Region: 'Leg', Age: '', Country: '', Data: '' });
    assert.deepStrictEqual(u.busquedaParcialGenomics(consulta, BASE), []);
    assert.deepStrictEqual(u.busquedaTotalGenomics(consulta, BASE), []);
  });

  it('valor undefined en la consulta: su filtro no casa con nada, pero el resto de criterios sí (parcial devuelve R1)', function () {
    const consulta = u.formulario({ Age: undefined, Country: 'España', Data: '' });
    // El campo Age=undefined genera un filtro vacío (=== estricto no casa);
    // los arrays vacíos "no estorban" en la unión y Country=España aporta R1.
    assert.strictEqual(
      claves(u.busquedaParcialGenomics(consulta, BASE)),
      '30/España/VCF'
    );
  });
});

describe('02-busqueda: copia DICOM (DicomForm.js:94-161), congelada por separado (contradicción-03)', function () {
  it('parcial DICOM con el ejemplo de contraste: R1, R3, R2 en ese orden', function () {
    const consulta = u.formulario({ Age: '30', Country: 'Francia', Data: 'VCF' });
    assert.strictEqual(
      claves(u.busquedaParcialDicom(consulta, BASE)),
      '30/España/VCF|30/SPAIN/BAM|40/Francia/VCF'
    );
  });

  it('total DICOM con el ejemplo de contraste: NINGUNO', function () {
    const consulta = u.formulario({ Age: '30', Country: 'Francia', Data: 'VCF' });
    assert.strictEqual(u.busquedaTotalDicom(consulta, BASE).length, 0);
  });

  it('1 criterio DICOM: parcial y total convergen (R1, R2)', function () {
    const consulta = u.formulario({ Age: '', Country: '', Data: 'VCF' });
    assert.strictEqual(
      claves(u.busquedaParcialDicom(consulta, BASE)),
      '30/España/VCF|40/Francia/VCF'
    );
    assert.strictEqual(
      claves(u.busquedaTotalDicom(consulta, BASE)),
      '30/España/VCF|40/Francia/VCF'
    );
  });

  it('2 criterios DICOM: parcial (R1, R3) y total (R1) divergen igual que la copia GENOMICS', function () {
    const consulta = u.formulario({ Age: '30', Country: 'España', Data: '' });
    assert.strictEqual(
      claves(u.busquedaParcialDicom(consulta, BASE)),
      '30/España/VCF|30/SPAIN/BAM'
    );
    assert.strictEqual(claves(u.busquedaTotalDicom(consulta, BASE)), '30/España/VCF');
  });
});
