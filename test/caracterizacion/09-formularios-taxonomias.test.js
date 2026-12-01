/*
 * Congelación: taxonomías cerradas y gestión de formularios.
 *
 * Regla: RN-38 (taxonomías cerradas hardcodeadas). Anomalías: A-15
 * (seed sin uso), contradicción-14 (handlers duplicados por rama
 * genomics/dicom en Forms.js).
 * Evidencia: Forms.js:50-153 (opciones y campos de publicación),
 * Forms.js:162-176 (formData por rama), Forms.js:219-244
 * (inputChangedHandler por rama), Forms.js:246-272 (clearFormHandler),
 * Forms.js:274-283 (seed), GenomicsForm.js:16-68 y DicomForm.js:11-64
 * (opciones y campos de búsqueda), Admin.js:56-65 (parseo del select).
 *
 * RN-38: lo que se puede buscar y publicar está fijado por listas
 * cerradas; aquí se congela la lista EXACTA tal cual está en el código.
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('09-taxonomias: listas cerradas de publicación (RN-38, Forms.js:50-153)', function () {
  it('Data genomics ofrece exactamente BAM-FILE y VCF, en ese orden', function () {
    assert.deepStrictEqual(u.OPCIONES_DATA_GENOMICS, [
      { value: 'BAM-FILE', displayValue: 'BAM-FILE' },
      { value: 'VCF', displayValue: 'VCF' },
    ]);
  });

  it('Gender ofrece exactamente Male y Female, en ese orden', function () {
    assert.deepStrictEqual(u.OPCIONES_GENDER, [
      { value: 'Male', displayValue: 'Male' },
      { value: 'Female', displayValue: 'Female' },
    ]);
  });

  it('Data dicom ofrece exactamente XR y PET, en ese orden', function () {
    assert.deepStrictEqual(u.OPCIONES_DATA_DICOM, [
      { value: 'XR', displayValue: 'XR' },
      { value: 'PET', displayValue: 'PET' },
    ]);
  });

  it('Instrument ofrece exactamente Shimadzu y LG Biocare, en ese orden', function () {
    assert.deepStrictEqual(u.OPCIONES_INSTRUMENT, [
      { value: 'Shimadzu', displayValue: 'Shimadzu' },
      { value: 'LG Biocare', displayValue: 'LG Biocare' },
    ]);
  });

  it('Region ofrece exactamente Leg y Pancreas, en ese orden', function () {
    assert.deepStrictEqual(u.OPCIONES_REGION, [
      { value: 'Leg', displayValue: 'Leg' },
      { value: 'Pancreas', displayValue: 'Pancreas' },
    ]);
  });

  it('CONGELA comportamiento actual (RN-38): no existe opción para publicar un PET de otra marca ni otra región (listas cerradas)', function () {
    // Ejemplo del documento RN-38: "un vendedor no puede publicar un
    // dataset PET de Philips, región Hígado".
    const valores = [].concat(
      u.OPCIONES_DATA_DICOM,
      u.OPCIONES_INSTRUMENT,
      u.OPCIONES_REGION
    ).map((o) => o.value);
    assert.strictEqual(valores.includes('Philips'), false);
    assert.strictEqual(valores.includes('Higado'), false);
    assert.strictEqual(valores.includes('Liver'), false);
  });

  it('campos del formulario de publicación genomics: Address, Age, Country, Data, Gender, Price (en ese orden)', function () {
    assert.deepStrictEqual(u.CAMPOS_PUBLICACION_GENOMICS, [
      'Address', 'Age', 'Country', 'Data', 'Gender', 'Price',
    ]);
  });

  it('campos del formulario de publicación dicom: Address, Data, Instrument, Region, Resolution, Price (en ese orden)', function () {
    assert.deepStrictEqual(u.CAMPOS_PUBLICACION_DICOM, [
      'Address', 'Data', 'Instrument', 'Region', 'Resolution', 'Price',
    ]);
  });

  it('campos de búsqueda genomics: los mismos sin Price (GenomicsForm.js:17-68)', function () {
    assert.deepStrictEqual(u.CAMPOS_BUSQUEDA_GENOMICS, [
      'Address', 'Age', 'Country', 'Data', 'Gender',
    ]);
  });

  it('campos de búsqueda dicom: los mismos sin Price (DicomForm.js:12-64)', function () {
    assert.deepStrictEqual(u.CAMPOS_BUSQUEDA_DICOM, [
      'Address', 'Data', 'Instrument', 'Region', 'Resolution',
    ]);
  });
});

describe('09-formularios: construcción de formData para el registro (Forms.js:162-176, contradicción-14)', function () {
  const FORM_GENOMICS = {
    Address: { value: '0xAutor' },
    Age: { value: '30' },
    Country: { value: 'España' },
    Data: { value: 'VCF' },
    Gender: { value: 'Female' },
    Price: { value: '2.05' },
  };

  it('rama genomics: dict de valores + id añadido al final', function () {
    const formData = u.formDataGenomics(FORM_GENOMICS, '0xabc123');
    assert.deepStrictEqual(formData, {
      Address: '0xAutor',
      Age: '30',
      Country: 'España',
      Data: 'VCF',
      Gender: 'Female',
      Price: '2.05',
      id: '0xabc123',
    });
    // "id" es la ÚLTIMA clave: así viaja al índice Firebase (Forms.js:185).
    assert.strictEqual(Object.keys(formData)[Object.keys(formData).length - 1], 'id');
  });

  it('rama dicom: mismo resultado para su propio formulario (copia separada congelada)', function () {
    const FORM_DICOM = {
      Address: { value: '0xAutor' },
      Data: { value: 'PET' },
      Instrument: { value: 'Shimadzu' },
      Region: { value: 'Leg' },
      Resolution: { value: '2.5' },
      Price: { value: '1.1' },
    };
    const formData = u.formDataDicom(FORM_DICOM, '0xdef456');
    assert.deepStrictEqual(formData, {
      Address: '0xAutor',
      Data: 'PET',
      Instrument: 'Shimadzu',
      Region: 'Leg',
      Resolution: '2.5',
      Price: '1.1',
      id: '0xdef456',
    });
  });
});

describe('09-formularios: inputChangedHandler por rama (Forms.js:219-244, contradicción-14)', function () {
  const FORM = {
    Age: { elementType: 'input', elementConfig: { type: 'text' }, value: '' },
    Data: { elementType: 'select', elementConfig: { options: [] }, value: '' },
  };

  it('rama genomics: cambia solo el campo indicado y conserva el resto de propiedades', function () {
    const actualizado = u.inputChangedGenomics(FORM, 'Age', '30');
    assert.strictEqual(actualizado.Age.value, '30');
    assert.deepStrictEqual(actualizado.Age.elementConfig, { type: 'text' });
    assert.strictEqual(actualizado.Data.value, '');
    // El formulario original NO se muta (copia superficial).
    assert.strictEqual(FORM.Age.value, '');
  });

  it('rama dicom: idéntica conducta, copia congelada por separado', function () {
    const actualizado = u.inputChangedDicom(FORM, 'Data', 'PET');
    assert.strictEqual(actualizado.Data.value, 'PET');
    assert.strictEqual(actualizado.Age.value, '');
    assert.strictEqual(FORM.Data.value, '');
  });
});

describe('09-formularios: clearFormHandler (Forms.js:246-272)', function () {
  it('pone todos los value a "" y conserva elementType y elementConfig', function () {
    const FORM = {
      Age: { elementType: 'input', elementConfig: { type: 'text' }, value: '30' },
      Data: { elementType: 'select', elementConfig: { options: [1] }, value: 'VCF' },
    };
    const limpio = u.limpiarFormulario(FORM);
    assert.strictEqual(limpio.Age.value, '');
    assert.strictEqual(limpio.Data.value, '');
    assert.deepStrictEqual(limpio.Data.elementConfig, { options: [1] });
    assert.strictEqual(limpio.Age.elementType, 'input');
    // El original no se muta.
    assert.strictEqual(FORM.Age.value, '30');
  });
});

describe('09-formularios: la seed como puerta de UI (Forms.js:274-283, RN-44/A-15)', function () {
  it('CONGELA comportamiento actual (A-15): seed vacía "" NO confirma (el flujo se detiene en silencio)', function () {
    assert.deepStrictEqual(u.submitSeed(''), {});
  });

  it('seed null NO confirma', function () {
    assert.deepStrictEqual(u.submitSeed(null), {});
  });

  it('seed no vacía confirma (seedConfirmed: true) y no produce ningún otro efecto', function () {
    assert.deepStrictEqual(u.submitSeed('semilla-del-vendedor'), { seedConfirmed: true });
  });

  it('CONGELA comportamiento actual (A-15/RN-44): dos seeds distintas dan el mismo único efecto (la seed no interviene en el cifrado)', function () {
    assert.deepStrictEqual(u.submitSeed('AAA'), u.submitSeed('BBB'));
  });
});

describe('09-formularios: parseo del desplegable de solicitudes del Admin (Admin.js:56-65)', function () {
  it('un value del select {val, id} se re-parsea a dirección e índice enteros', function () {
    const sel = u.parsearSeleccion('{"val" : "0xABC", "id" : 2}');
    assert.strictEqual(sel.address, '0xABC');
    assert.strictEqual(sel.index, 2);
  });

  it('el índice 0 se parsea como 0 (aprobación por posición: RN-06)', function () {
    const sel = u.parsearSeleccion('{"val" : "0xPrimero", "id" : 0}');
    assert.strictEqual(sel.index, 0);
    assert.strictEqual(sel.address, '0xPrimero');
  });

  it('un id decimal se trunca por parseInt (2.9 -> 2)', function () {
    const sel = u.parsearSeleccion('{"val" : "0xX", "id" : 2.9}');
    assert.strictEqual(sel.index, 2);
  });

  it('un id no numérico produce NaN (que se propagaría como index a la mutación)', function () {
    const sel = u.parsearSeleccion('{"val" : "0xX", "id" : "abc"}');
    assert.strictEqual(Number.isNaN(sel.index), true);
  });
});
