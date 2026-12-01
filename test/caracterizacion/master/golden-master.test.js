/*
 * Test del GOLDEN MASTER del flujo central de negocio.
 *
 * Regenera, con las transcripciones congeladas (utilidades.js), la salida
 * completa de los 10 casos fijos y la compara en profundidad contra
 * master/golden-master.json. El mensaje de fallo señala el CASO y el
 * CAMPO exactos.
 *
 * Qué es el master y cuándo regenerarlo: master/LEEME.md.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const u = require('../utilidades');

const BASE = {
  R1: { Age: '30', Country: 'España', Data: 'VCF' },
  R2: { Age: '40', Country: 'Francia', Data: 'VCF' },
  R3: { Age: '30', Country: 'SPAIN', Data: 'BAM' },
};

function claves(resultados) {
  return resultados.map((r) => r.Age + '/' + r.Country + '/' + r.Data);
}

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

  if (numeroPartes > 0 && numeroPartes <= 12) {
    for (let c = 1; c <= numeroPartes; c++) {
      salida.receta.nombresPartes.push(u.nombreParte(c));
    }
  }

  return salida;
}

function ordenar(valor) {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor && typeof valor === 'object') {
    const out = {};
    for (const k of Object.keys(valor).sort()) out[k] = ordenar(valor[k]);
    return out;
  }
  return valor;
}

// Comparación en profundidad que acumula diferencias señalando caso y ruta.
function comparar(rutaEsperada, rutaReal, esperado, real, diferencias) {
  if (JSON.stringify(esperado) === JSON.stringify(real)) return;
  const ambosObjeto =
    esperado && real && typeof esperado === 'object' && typeof real === 'object' &&
    !Array.isArray(esperado) === !Array.isArray(real);
  if (ambosObjeto && !Array.isArray(esperado)) {
    const clavesUnidas = new Set([
      ...Object.keys(esperado),
      ...Object.keys(real),
    ]);
    for (const k of Array.from(clavesUnidas).sort()) {
      comparar(
        rutaEsperada + '.' + k,
        rutaReal + '.' + k,
        esperado[k],
        real[k],
        diferencias
      );
    }
    return;
  }
  diferencias.push(
    'CASO ' +
      rutaEsperada.split('.')[1] +
      ' — campo ' +
      rutaEsperada +
      '\n    esperado (master): ' +
      JSON.stringify(esperado) +
      '\n    real (regenerado): ' +
      JSON.stringify(real)
  );
}

describe('09-golden-master: regeneración y comparación en profundidad del master', function () {
  const masterPath = path.join(__dirname, 'golden-master.json');
  const master = JSON.parse(fs.readFileSync(masterPath, 'utf8'));

  it('el master contiene exactamente los 10 casos fijos', function () {
    assert.strictEqual(master.casos.length, 10);
    assert.deepStrictEqual(
      master.casos.map((c) => c.caso),
      ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10']
    );
  });

  it('CONGELA comportamiento actual: la regeneración completa coincide byte a byte con el master', function () {
    const diferencias = [];
    for (const caso of master.casos) {
      const regenerada = ordenar(salidaDeCaso(caso.entrada));
      const esperada = ordenar(caso.salida);
      comparar(
        caso.caso + '.salida',
        caso.caso + '.salida',
        esperada,
        regenerada,
        diferencias
      );
    }
    assert.strictEqual(
      diferencias.length,
      0,
      'El master NO coincide con la regeneración (' +
        diferencias.length +
        ' divergencias):\n\n' +
        diferencias.join('\n\n') +
        '\n\nSi el código de producción cambió a propósito, el master solo ' +
        'se regenera con decisión de negocio documentada (ver LEEME.md).'
    );
  });
});
