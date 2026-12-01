/*
 * Corredor de tests de caracterización — corredor nativo sin dependencias.
 *
 * Constitución: cero dependencias nuevas. `truffle test` no está disponible
 * en este entorno (truffle no figura en package.json ni está instalado
 * globalmente; AGENTS.md lo marca como SUPOSICIÓN pendiente), así que este
 * corredor ejecuta los mismos ficheros con la API describe/it/assert nativa,
 * que son compatibles con mocha (el corredor de truffle) si algún día se
 * dispone de él: los ficheros solo usan describe/it y assert del núcleo.
 * Los tests asíncronos (baterías on-chain) se ejecutan de forma secuencial
 * esperando su promesa; mocha también lo soporta.
 *
 * Uso: node test/caracterizacion/run.js
 */

'use strict';

const fs = require('fs');
const path = require('path');

const resultados = [];
let fallos = 0;

function registrar(estado, contexto, titulo, error) {
  resultados.push({ estado, contexto, titulo, error });
  if (estado === 'FALLO') fallos += 1;
}

const pruebas = []; // { titulo, cuerpo, contexto }

global.describe = function describe(contexto, cuerpo) {
  cuerpo();
};

global.it = function it(titulo, cuerpo) {
  pruebas.push({ titulo, cuerpo });
};

const directorio = __dirname;

function ficherosTest(dir) {
  const salida = [];
  for (const f of fs.readdirSync(dir).sort()) {
    const ruta = path.join(dir, f);
    if (fs.statSync(ruta).isDirectory()) salida.push(...ficherosTest(ruta));
    else if (f.endsWith('.test.js')) salida.push(ruta);
  }
  return salida.sort();
}

const ficheros = ficherosTest(directorio);

async function main() {
  for (const fichero of ficheros) {
    console.log('\n== ' + fichero + ' ==');
    const antes = resultados.length;
    require(fichero);
    for (let i = antes; i < pruebas.length; i++) {
      const p = pruebas[i];
      try {
        await p.cuerpo();
        console.log('  ok - ' + p.titulo);
        registrar('OK', fichero, p.titulo, null);
      } catch (error) {
        console.log('  FALLO - ' + p.titulo);
        console.log(
          '    ' + String(error && error.message ? error.message : error)
        );
        registrar('FALLO', fichero, p.titulo, error);
      }
    }
  }

  const total = resultados.length;
  const superados = total - fallos;
  console.log('\n==============================');
  console.log(
    'Tests: ' + total + ' | OK: ' + superados + ' | FALLOS: ' + fallos
  );
  console.log('==============================');
  process.exit(fallos > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Error del corredor:', e);
  process.exit(2);
});
