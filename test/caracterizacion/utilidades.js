/*
 * Utilidades de caracterización.
 *
 * Cada función es una TRANSCRIPCIÓN LITERAL de una expresión o bucle del
 * código de producción, con su evidencia (fichero:líneas). El objetivo es
 * congelar el comportamiento ACTUAL: si el código de producción cambia,
 * estas transcripciones dejan de representarlo y los tests deben
 * revisarse junto con el cambio (ver master/LEEME.md).
 *
 * Nada aquí corrige ni desvía el código original: se copian los bucles tal
 * cual, solo envueltos en funciones para poder invocarlos.
 */

'use strict';

const path = require('path');

// Dependencias YA INSTALADAS en el repositorio (cero dependencias nuevas):
// - bignumber.js ^8.0.1 en node_modules raíz (package.json:15)
// - bs58 ^4.0.1 vendorizado en test/caracterizacion/vendor/bs58 (ver su
//   README): copia literal de client/node_modules/bs58 para no depender del
//   cliente legado.
const BigNumber = require(path.join(__dirname, '..', '..', 'node_modules', 'bignumber.js'));
const bs58 = require(path.join(__dirname, 'vendor', 'bs58'));

// ---------------------------------------------------------------------
// 1. Conversión ETH -> wei (regla RN-23, anomalías A-23, contradicción-04)
// ---------------------------------------------------------------------

// Implementación del FORMULARIO (publicación y cambio de precio):
// Forms.js:180 y MyDatasets.js:74 — el float se calcula ANTES de envolver
// en BigNumber:
//   let finalPrice = new BigNumber(Math.pow(10, 18) * formData["Price"])
function precioAWeiFormulario(price) {
  return new BigNumber(Math.pow(10, 18) * price);
}

// Implementación de la COMPRA por GENOMICS: GenomicsForm.js:233 —
//   value: Math.pow(10, 18) * price  (sin BigNumber)
function precioAWeiCrudoGenomics(price) {
  return Math.pow(10, 18) * price;
}

// Implementación de la COMPRA por DICOM: DicomForm.js:232 —
//   value: Math.pow(10, 18) * price  (misma expresión, copia separada;
//   se congela por separado: contradicción-03)
function precioAWeiCrudoDicom(price) {
  return Math.pow(10, 18) * price;
}

// Precio que se MUESTRA al usuario (wei -> ETH en pantalla):
// MyDatasets.js:43 y Buyer.js:82, 91:
//   Price: (price / Math.pow(10, 18))
function precioMostrado(priceWei) {
  return priceWei / Math.pow(10, 18);
}

// ---------------------------------------------------------------------
// 2. Búsqueda parcial (unión) y total (intersección)
//    (RN-39, RN-40, A-20, contradicciones-02 y 03)
// ---------------------------------------------------------------------

// Transcripción literal de GenomicsForm.js:98-126 ("partial matching").
function busquedaParcialGenomics(searchForm, dataDB) {
  const formData = {};
  for (let formElementIdentifier in searchForm) {
    formData[formElementIdentifier] = searchForm[formElementIdentifier].value;
  }

  const arrayDB = [];
  const copyDB = { ...dataDB };

  for (let key2 in copyDB) {
    arrayDB.push(copyDB[key2]);
  }

  let resultsArray = [];
  for (let key in formData) {
    resultsArray.push(arrayDB.filter((el) => formData[key] === el[key]));
  }

  // REMOVE EMPTY ELEMENTS FROM FILTERING
  resultsArray = resultsArray.reduce((a, b) => a.concat(b));
  // REMOVING DUPLICATES
  resultsArray = resultsArray.reduce((a, b) => (a.includes(b) ? a : a.concat(b)), []);

  return resultsArray;
}

// Transcripción literal de GenomicsForm.js:131-164 ("total matching").
function busquedaTotalGenomics(searchForm, dataDB) {
  const formData = {};
  for (let formElementIdentifier in searchForm) {
    if (searchForm[formElementIdentifier].value)
      formData[formElementIdentifier] = searchForm[formElementIdentifier].value;
  }

  let boolMatch = {};

  for (let key in formData) {
    for (let key2 in dataDB) {
      if (formData[key] !== dataDB[key2][key]) {
        boolMatch[key2] = false;
      } else if (boolMatch[key2] !== false) {
        boolMatch[key2] = true;
      }
    }
  }

  let totalMatch = [];
  let copyDataDB = { ...dataDB };

  for (let key2 in boolMatch) {
    if (boolMatch[key2] === true) {
      totalMatch.push(copyDataDB[key2]);
    }
  }

  return totalMatch;
}

// Transcripción literal de DicomForm.js:94-122 (copia de la parcial).
function busquedaParcialDicom(searchForm, dataDB) {
  const formData = {};
  for (let formElementIdentifier in searchForm) {
    formData[formElementIdentifier] = searchForm[formElementIdentifier].value;
  }

  const arrayDB = [];
  const copyDB = { ...dataDB };

  for (let key2 in copyDB) {
    arrayDB.push(copyDB[key2]);
  }

  let resultsArray = [];
  for (let key in formData) {
    resultsArray.push(arrayDB.filter((el) => formData[key] === el[key]));
  }

  resultsArray = resultsArray.reduce((a, b) => a.concat(b));
  resultsArray = resultsArray.reduce((a, b) => (a.includes(b) ? a : a.concat(b)), []);

  return resultsArray;
}

// Transcripción literal de DicomForm.js:127-160 (copia de la total).
function busquedaTotalDicom(searchForm, dataDB) {
  const formData = {};
  for (let formElementIdentifier in searchForm) {
    if (searchForm[formElementIdentifier].value)
      formData[formElementIdentifier] = searchForm[formElementIdentifier].value;
  }

  let boolMatch = {};

  for (let key in formData) {
    for (let key2 in dataDB) {
      if (formData[key] !== dataDB[key2][key]) {
        boolMatch[key2] = false;
      } else if (boolMatch[key2] !== false) {
        boolMatch[key2] = true;
      }
    }
  }

  let totalMatch = [];
  let copyDataDB = { ...dataDB };

  for (let key2 in boolMatch) {
    if (boolMatch[key2] === true) {
      totalMatch.push(copyDataDB[key2]);
    }
  }

  return totalMatch;
}

// Envoltorio de formulario como lo ve el handler: cada campo con .value
// (GenomicsForm.js:100-102 y 133-136 leen .value de cada elemento).
function formulario(campos) {
  const f = {};
  for (const k in campos) f[k] = { value: campos[k] };
  return f;
}

// ---------------------------------------------------------------------
// 3. Identificador: roundtrip bytes32 <-> base58 con prefijo "1220"
//    (RN-42, A-25, contradicción-05)
// ---------------------------------------------------------------------

// Contrato -> pantalla: MyDatasets.js:36-38 (idéntico en MyDeals.js:49-53
// y Buyer.js:64-68):
//   hashHex = "1220" + bytes32Hex.slice(2);
//   hashBytes = Buffer.from(hashHex, 'hex');
//   hashStr = bs58.encode(hashBytes);
function bytes32ABase58(bytes32Hex) {
  const hashHex = '1220' + bytes32Hex.slice(2);
  const hashBytes = Buffer.from(hashHex, 'hex');
  return bs58.encode(hashBytes);
}

// Pantalla -> contrato: MyDatasets.js:73 (idéntico en MyDeals.js:144, 155
// y Buyer.js:111, 118, 125, 150; origen inverso en Forms.js:335):
//   let id32bytes = "0x" + bs58.decode(id).slice(2).toString('hex');
function base58ABytes32(id) {
  return '0x' + bs58.decode(id).slice(2).toString('hex');
}

// ---------------------------------------------------------------------
// 4. Cuenta atrás mostrada al usuario (RN-45, RN-46, RN-47, A-16,
//    contradicción-06)
// ---------------------------------------------------------------------

// Implementación del COMPRADOR: Buyer.js:390 —
//   parseInt(((element.withdrawalCheckpointStart - element.time) +
//             (element.withdrawalPeriod)) / 60)
function minutosRestantesBuyer(checkpoint, time, periodo) {
  return parseInt((checkpoint - time + periodo) / 60);
}

// Implementación del VENDEDOR: MyDeals.js:220 — misma fórmula, copia
// separada (la variante en horas de MyDeals.js:219 está COMENTADA: código
// muerto, no se congela).
function minutosRestantesMyDeals(checkpoint, time, periodo) {
  return parseInt((checkpoint - time + periodo) / 60);
}

// ---------------------------------------------------------------------
// 5. Receta física del dataset (RN-43)
// ---------------------------------------------------------------------

// Constantes congeladas (Forms.js:301, 313-317, 363):
const DIRECTORIO_BASE_VACIO = 'QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn';
const SIZE_ENLACE_DECLARADO = 37;
const CHUNK_SIZE = 30000000;

// Nombre de cada parte: transcripción literal de Forms.js:414-440
// (umbrales 10/100/1000 sobre el contador de trozos cifrados).
function nombreParte(counter) {
  let path = null;
  if (counter <= 10) {
    path = `part_000${counter - 1}.txt`;
  } else if (counter > 10 && counter <= 100) {
    path = `part_00${counter - 1}.txt`;
  } else if (counter > 100 && counter <= 1000) {
    path = `part_0${counter - 1}.txt`;
  } else {
    path = `part_${counter - 1}.txt`;
  }
  return path;
}

// Número de trozos que produce la lectura por chunk_size
// (Forms.js:363-364: WebFileStream.create_read_stream con
// { chunk_size: chunk }): ceil(bytes / chunk_size); 0 bytes no produce
// trozos (el stream no emite datos).
function numeroDePartes(bytes) {
  if (bytes === 0) return 0;
  return Math.ceil(bytes / CHUNK_SIZE);
}

// ---------------------------------------------------------------------
// 6. Reparto 95/5 del retiro (RN-30, A-10)
//    Marketplace.sol:383-384 (DESTINO S-04, decisión A-10):
//      uint rest = balances * 95 / 100;
//      uint feeValue = balances - rest;
//    Un solo truncado: la comisión absorbe el redondeo y no quedan wei
//    huérfanos. Replicado con BigInt (división entera sin signo).
// ---------------------------------------------------------------------
function reparto95y5(balanceWei) {
  const b = BigInt(balanceWei);
  const rest = (b * 95n) / 100n;
  const fee = b - rest;
  return {
    vendedor: rest.toString(),
    comision: fee.toString(),
    repartido: (rest + fee).toString(),
    bloqueado: (b - rest - fee).toString(),
  };
}

// ---------------------------------------------------------------------
// 7. Mutación local de la lista de solicitudes del Admin
//    (RN-04, RN-06, A-11, contradicción-07)
// ---------------------------------------------------------------------

// Transcripción literal de Admin.js:94-99 (variante ACEPTAR; la variante
// RECHAZAR en Admin.js:107-112 es el mismo código duplicado y se congel
// aparte en el test):
//   let newArr = [...this.state.dataOwnerRequestKV];
//   newArr[this.state.index] = newArr[newArr.length-1];
//   delete newArr[newArr.length-1];
//   newArr.length--;
function mutarListaSolicitudes(kv, index) {
  const newArr = [...kv];
  newArr[index] = newArr[newArr.length - 1];
  delete newArr[newArr.length - 1];
  newArr.length--;
  return newArr;
}

// ---------------------------------------------------------------------
// 8. Derivación de roles en el cliente (RN-48, RN-49, A-41)
// ---------------------------------------------------------------------

// App.js:46-49:
//   let buyer = true;
//   if (admin === true || dataOwner === true) { buyer = false; }
function derivarBuyer(admin, dataOwner) {
  let buyer = true;
  if (admin === true || dataOwner === true) {
    buyer = false;
  }
  return buyer;
}

// Profile.js:13-32: tres `if` encadenados que asignan la MISMA variable
// `message`; el último que aplique gana (RN-49/A-41). Transcripción de la
// decisión pura (qué vista recibe `message`).
function vistaDeProfile(admin, dataOwner, buyer) {
  let message = null;
  if (admin) message = 'Admin';
  if (dataOwner) message = 'DataOwner';
  if (buyer) message = 'Buyer';
  return message;
}

// ---------------------------------------------------------------------
// 9. Taxonomías cerradas y formularios (RN-38, contradicción-14)
// ---------------------------------------------------------------------

// Listas cerradas de opciones congeladas tal cual están escritas en el
// código (no se derivan de ninguna norma): los valores {value, displayValue}
// son idénticos en publicación (Forms.js) y búsqueda (GenomicsForm/DicomForm).
const OPCIONES_DATA_GENOMICS = [
  { value: 'BAM-FILE', displayValue: 'BAM-FILE' },
  { value: 'VCF', displayValue: 'VCF' },
]; // Forms.js:75-79; GenomicsForm.js:49-52
const OPCIONES_GENDER = [
  { value: 'Male', displayValue: 'Male' },
  { value: 'Female', displayValue: 'Female' },
]; // Forms.js:85-88; GenomicsForm.js:60-63
const OPCIONES_DATA_DICOM = [
  { value: 'XR', displayValue: 'XR' },
  { value: 'PET', displayValue: 'PET' },
]; // Forms.js:110-113; DicomForm.js:25-28
const OPCIONES_INSTRUMENT = [
  { value: 'Shimadzu', displayValue: 'Shimadzu' },
  { value: 'LG Biocare', displayValue: 'LG Biocare' },
]; // Forms.js:120-123; DicomForm.js:36-39
const OPCIONES_REGION = [
  { value: 'Leg', displayValue: 'Leg' },
  { value: 'Pancreas', displayValue: 'Pancreas' },
]; // Forms.js:130-133; DicomForm.js:47-50

// Campos de cada formulario, EN EL ORDEN de inserción del estado
// (Forms.js:50-153 publicacion; GenomicsForm.js:17-68 y DicomForm.js:12-64
// busqueda, sin Price).
const CAMPOS_PUBLICACION_GENOMICS = ['Address', 'Age', 'Country', 'Data', 'Gender', 'Price'];
const CAMPOS_PUBLICACION_DICOM = ['Address', 'Data', 'Instrument', 'Region', 'Resolution', 'Price'];
const CAMPOS_BUSQUEDA_GENOMICS = ['Address', 'Age', 'Country', 'Data', 'Gender'];
const CAMPOS_BUSQUEDA_DICOM = ['Address', 'Data', 'Instrument', 'Region', 'Resolution'];

// Construcción de formData para el registro: rama genomics
// (Forms.js:170-176). Cada campo aporta su .value y "id" se añade al final.
function formDataGenomics(formState, ipfsHash) {
  let aux = null;
  const formData = {};
  aux = { ...formState };
  for (let formElementIdentifier in aux) {
    formData[formElementIdentifier] = aux[formElementIdentifier].value;
  }
  formData['id'] = ipfsHash;
  return formData;
}

// Construcción de formData para el registro: rama dicom
// (Forms.js:162-168), copia separada de la genomics (contradicción-14).
function formDataDicom(formState, ipfsHash) {
  let aux = null;
  const formData = {};
  aux = { ...formState };
  for (let formElementIdentifier in aux) {
    formData[formElementIdentifier] = aux[formElementIdentifier].value;
  }
  formData['id'] = ipfsHash;
  return formData;
}

// inputChangedHandler: rama genomics (Forms.js:222-224, 230-235, 237-239).
function inputChangedGenomics(formState, inputIdentifier, nuevoValor) {
  let updatedSearchForm = { ...formState };
  const updatedSearchElement = { ...updatedSearchForm[inputIdentifier] };
  updatedSearchElement.value = nuevoValor;
  updatedSearchForm[inputIdentifier] = updatedSearchElement;
  return updatedSearchForm;
}

// inputChangedHandler: rama dicom (Forms.js:226-228, 230-235, 241-243),
// copia separada (contradicción-14).
function inputChangedDicom(formState, inputIdentifier, nuevoValor) {
  let updatedSearchForm = { ...formState };
  const updatedSearchElement = { ...updatedSearchForm[inputIdentifier] };
  updatedSearchElement.value = nuevoValor;
  updatedSearchForm[inputIdentifier] = updatedSearchElement;
  return updatedSearchForm;
}

// clearFormHandler (Forms.js:257-262): copia cada elemento y pone value a
// "" conservando el resto de propiedades.
function limpiarFormulario(formState) {
  const initialSearchForm = {};
  for (let key in formState) {
    initialSearchForm[key] = { ...formState[key] };
    initialSearchForm[key].value = '';
  }
  return initialSearchForm;
}

// submitSeed (Forms.js:279-283): la seed SOLO actúa como puerta de la UI;
// no interviene en el cifrado (RN-44/A-15).
function submitSeed(seed) {
  if (seed) {
    return { seedConfirmed: true };
  }
  return {};
}

// Parseo de la selección del desplegable de solicitudes del Admin
// (Admin.js:56-65): el value es un JSON serializado a mano que se
// re-parsea; el id pasa por parseInt base 10.
function parsearSeleccion(address) {
  const keys = JSON.parse(address);
  const id = parseInt(keys['id'], 10);
  const add = keys['val'];
  return { address: add, index: id };
}

module.exports = {
  BigNumber,
  bs58,
  precioAWeiFormulario,
  precioAWeiCrudoGenomics,
  precioAWeiCrudoDicom,
  precioMostrado,
  busquedaParcialGenomics,
  busquedaTotalGenomics,
  busquedaParcialDicom,
  busquedaTotalDicom,
  formulario,
  bytes32ABase58,
  base58ABytes32,
  minutosRestantesBuyer,
  minutosRestantesMyDeals,
  DIRECTORIO_BASE_VACIO,
  SIZE_ENLACE_DECLARADO,
  CHUNK_SIZE,
  nombreParte,
  numeroDePartes,
  reparto95y5,
  mutarListaSolicitudes,
  derivarBuyer,
  vistaDeProfile,
  OPCIONES_DATA_GENOMICS,
  OPCIONES_GENDER,
  OPCIONES_DATA_DICOM,
  OPCIONES_INSTRUMENT,
  OPCIONES_REGION,
  CAMPOS_PUBLICACION_GENOMICS,
  CAMPOS_PUBLICACION_DICOM,
  CAMPOS_BUSQUEDA_GENOMICS,
  CAMPOS_BUSQUEDA_DICOM,
  formDataGenomics,
  formDataDicom,
  inputChangedGenomics,
  inputChangedDicom,
  limpiarFormulario,
  submitSeed,
  parsearSeleccion,
};
