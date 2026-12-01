/*
 * Fase 0 — Verificación de artefacto: compila contracts/Marketplace.sol
 * con el solc 0.4.25 ya instalado (node_modules/solc) resolviendo los
 * imports de installed_contracts/zeppelin, y compara el bytecode con
 * build/contracts/Marketplace.json (el artefacto que despliega la app).
 *
 * Uso: node test/caracterizacion/contrato/verificar-artefacto.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const solc = require(path.join(__dirname, '..', '..', '..', 'node_modules', 'solc'));

const RAIZ = path.join(__dirname, '..', '..', '..');

function resolverImport(ruta) {
  // Truffle compila con los contratos locales de installed_contracts en el
  // path: Marketplace.sol:3-7 importa "zeppelin/contracts/...".
  const candidatos = [
    path.resolve(RAIZ, 'contracts', ruta),
    path.resolve(RAIZ, ruta),
  ];
  for (const c of candidatos) {
    if (fs.existsSync(c)) return { contents: fs.readFileSync(c, 'utf8') };
  }
  return { error: 'Fichero no encontrado: ' + ruta };
}

const fuentes = {
  'Marketplace.sol': fs.readFileSync(path.join(RAIZ, 'contracts', 'Marketplace.sol'), 'utf8'),
};

const salida = solc.compile({ sources: fuentes }, 1, resolverImport);

if (salida.errors) {
  for (const e of salida.errors) console.log('AVISO/ERROR solc:', e);
  const fatales = salida.errors.filter((e) => e.startsWith('Marketplace.sol') === false || e.includes('Error'));
  if (salida.errors.some((e) => e.includes('Error'))) {
    process.exit(1);
  }
}

const compilado = salida.contracts['Marketplace.sol:Marketplace'];
const artefacto = JSON.parse(
  fs.readFileSync(path.join(RAIZ, 'build', 'contracts', 'Marketplace.json'), 'utf8')
);

const bytecodeNuevo = '0x' + compilado.bytecode;
console.log('compilador (artefacto):', artefacto.compiler && artefacto.compiler.version);
console.log('bytecode nuevo  :', bytecodeNuevo.length, 'caracteres');
console.log('bytecode artefacto:', artefacto.bytecode.length, 'caracteres');

if (bytecodeNuevo === artefacto.bytecode) {
  console.log('RESULTADO: IDENTICOS — el artefacto build/contracts/Marketplace.json es la compilación fiel del código actual.');
} else {
  // Buscar la primera divergencia para el diagnóstico.
  const a = bytecodeNuevo;
  const b = artefacto.bytecode;
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  console.log('RESULTADO: DIFIEREN en el carácter ' + i);
  console.log('  nuevo    : ...' + a.slice(Math.max(0, i - 20), i + 40));
  console.log('  artefacto: ...' + b.slice(Math.max(0, i - 20), i + 40));
}
