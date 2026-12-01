/*
 * Generador del GOLDEN MASTER del flujo central de negocio.
 *
 * El master congela, para un juego FIJO de 10 casos de entrada, la salida
 * completa (con todos los decimales) de las funciones puras congelables
 * del flujo de negocio nominal (mapa-sistema sección 3):
 * publicar (receta + precio -> wei) -> buscar (parcial/total) ->
 * comprar (identificador bytes32 <-> base58) -> plazos (cuenta atrás) ->
 * retirar (reparto 95/5).
 *
 * REGLA DE ORO: los valores que produce este generador son los que el
 * código ACTUAL produce. Si el master deja de coincidir, primero se
 * investiga si el código cambió o si la transcripción estaba mal; NUNCA se
 * corrige el código de producción para que pase. Ver LEEME.md.
 *
 * Uso: node test/caracterizacion/master/generar.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const u = require('../utilidades');

// Base fija del índice de búsqueda (misma que 02-busqueda).
const BASE = {
  R1: { Age: '30', Country: 'España', Data: 'VCF' },
  R2: { Age: '40', Country: 'Francia', Data: 'VCF' },
  R3: { Age: '30', Country: 'SPAIN', Data: 'BAM' },
};

// bytes32 fijos del juego de datos (deterministas).
const BYTES32 = {
  directorioBase: '0x59948439065f29619ef41280cbb932be52c56d99c5966b65e0111239f098bbef',
  cero: '0x' + '00'.repeat(32),
  maximo: '0x' + 'ff'.repeat(32),
  alterno1: '0x' + 'ab'.repeat(32),
  alterno2: '0x' + '12'.repeat(32),
  alterno3: '0xdeadbeef' + 'cd'.repeat(28),
  alterno4: '0x' + '01' + '23'.repeat(15) + 'ff',
  alterno5: '0x' + 'a5'.repeat(31) + '5a',
  alterno6: '0x' + 'f0'.repeat(16) + '0f'.repeat(16),
  alterno7: '0x1234567890abcdef' + 'ef'.repeat(12) + '00',
};

const T = 1000; // instante de bloque leído una vez
const PERIODO = 300; // Marketplace.sol:35

function claves(resultados) {
  return resultados.map((r) => r.Age + '/' + r.Country + '/' + r.Data);
}

// El juego fijo de 10 casos: entre todos ejercitan las reglas y anomalías
// principales de las funciones puras congelables.
const CASOS = [
  {
    caso: 'C1',
    entrada: {
      bytes32: BYTES32.directorioBase,
      bytesFichero: 70000000,
      precioEth: '2.05',
      consulta: { Address: '', Age: '30', Country: 'Francia', Data: 'VCF', Gender: '' },
      checkpointInicioCustodia: T - 300,
      saldoCustodiaWei: '99',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C2',
    entrada: {
      bytes32: BYTES32.cero,
      bytesFichero: 30000000,
      precioEth: '8.2',
      consulta: { Address: '', Age: '', Country: '', Data: 'VCF', Gender: '' },
      checkpointInicioCustodia: 0,
      saldoCustodiaWei: '20',
      tiempoBloque: 1000000000,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C3',
    entrada: {
      bytes32: BYTES32.maximo,
      bytesFichero: 1,
      precioEth: '0.07',
      consulta: { Address: '', Age: '', Country: '', Data: '', Gender: '' },
      checkpointInicioCustodia: T - 301,
      saldoCustodiaWei: '1',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C4',
    entrada: {
      bytes32: BYTES32.alterno1,
      bytesFichero: 30000000,
      precioEth: '0',
      consulta: { Address: '', Age: '', Country: 'España', Data: '', Gender: '' },
      checkpointInicioCustodia: T,
      saldoCustodiaWei: '0',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C5',
    entrada: {
      bytes32: BYTES32.alterno2,
      bytesFichero: 30000001,
      precioEth: '',
      consulta: { Address: '', Age: '30', Country: 'España', Data: '', Gender: '' },
      checkpointInicioCustodia: T - 360,
      saldoCustodiaWei: '19',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C6',
    entrada: {
      bytes32: BYTES32.alterno3,
      bytesFichero: 90000000,
      precioEth: '1.1',
      consulta: { Address: '', Age: '', Country: '', Data: '', Gender: 'Male' },
      checkpointInicioCustodia: T - 299,
      saldoCustodiaWei: '100',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C7',
    entrada: {
      bytes32: BYTES32.alterno4,
      bytesFichero: 65000000,
      precioEth: '3.14',
      consulta: { Address: '', Age: '', Country: 'SPAIN', Data: '', Gender: '' },
      checkpointInicioCustodia: T - 3600,
      saldoCustodiaWei: '21',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C8',
    entrada: {
      bytes32: BYTES32.alterno5,
      bytesFichero: 0,
      precioEth: '0.5',
      consulta: { Address: '', Age: '40', Country: '', Data: 'BAM', Gender: '' },
      checkpointInicioCustodia: T - 60,
      saldoCustodiaWei: '40',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C9',
    entrada: {
      bytes32: BYTES32.alterno6,
      bytesFichero: 70000000,
      precioEth: '123.456789',
      consulta: { Address: '', Age: '', Country: '', Data: 'BAM', Gender: '' },
      checkpointInicioCustodia: 0,
      saldoCustodiaWei: '101',
      tiempoBloque: 0,
      periodoRetirada: PERIODO,
    },
  },
  {
    caso: 'C10',
    entrada: {
      bytes32: BYTES32.alterno7,
      bytesFichero: 29999999,
      precioEth: '1e-7',
      consulta: { Address: '', Age: '40', Country: 'España', Data: 'VCF', Gender: '' },
      checkpointInicioCustodia: T - 301,
      saldoCustodiaWei: '19',
      tiempoBloque: T,
      periodoRetirada: PERIODO,
    },
  },
];

function salidaDeCaso(entrada) {
  const numeroPartes = u.numeroDePartes(entrada.bytesFichero);
  const weiFormulario = u.precioAWeiFormulario(entrada.precioEth);

  const salida = {
    busquedaParcial: claves(u.busquedaParcialGenomics(u.formulario(entrada.consulta), BASE)),
    busquedaTotal: claves(u.busquedaTotalGenomics(u.formulario(entrada.consulta), BASE)),
    idBase58: u.bytes32ABase58(entrada.bytes32),
    minutosRestantesComprador: String(
      u.minutosRestantesBuyer(
        entrada.checkpointInicioCustodia,
        entrada.tiempoBloque,
        entrada.periodoRetirada
      )
    ),
    minutosRestantesVendedor: String(
      u.minutosRestantesMyDeals(
        entrada.checkpointInicioCustodia,
        entrada.tiempoBloque,
        entrada.periodoRetirada
      )
    ),
    precioMostrado: String(u.precioMostrado(Number(weiFormulario.toString()))),
    receta: {
      chunkSize: u.CHUNK_SIZE,
      directorioBase: u.DIRECTORIO_BASE_VACIO,
      nombresPartes: [],
      numeroPartes: numeroPartes,
      sizeEnlaceDeclarado: u.SIZE_ENLACE_DECLARADO,
    },
    reparto95y5: u.reparto95y5(entrada.saldoCustodiaWei),
    weiCompraDicom: String(u.precioAWeiCrudoDicom(entrada.precioEth)),
    weiCompraGenomics: String(u.precioAWeiCrudoGenomics(entrada.precioEth)),
    weiFormulario: weiFormulario.toString(),
  };

  // Los nombres se congelan solo si son pocos (evita un master kilométrico
  // con cientos de partes); los umbrales 10/100/1000 están congelados por
  // separado en 05-receta-dataset.test.js.
  if (numeroPartes > 0 && numeroPartes <= 12) {
    for (let c = 1; c <= numeroPartes; c++) {
      salida.receta.nombresPartes.push(u.nombreParte(c));
    }
  }

  return salida;
}

// Ordena recursivamente las claves para un formato estable.
function ordenar(valor) {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor && typeof valor === 'object') {
    const out = {};
    for (const k of Object.keys(valor).sort()) out[k] = ordenar(valor[k]);
    return out;
  }
  return valor;
}

const master = { casos: [] };
for (const caso of CASOS) {
  master.casos.push({ caso: caso.caso, entrada: ordenar(caso.entrada), salida: ordenar(salidaDeCaso(caso.entrada)) });
}

const destino = path.join(__dirname, 'golden-master.json');
fs.writeFileSync(destino, JSON.stringify(ordenar(master), null, 2) + '\n', 'utf8');
console.log('Master generado: ' + destino);
console.log('Casos: ' + master.casos.length);
