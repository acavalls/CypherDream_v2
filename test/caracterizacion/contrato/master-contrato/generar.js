/*
 * Regenerador del golden master ON-CHAIN.
 *
 * REGLA DEL MASTER (LEEME): solo se regenera con una decisión de negocio
 * documentada. La ejecución de este script SOBRESCRIBE
 * master-contrato.json.
 *
 * Uso: node test/caracterizacion/contrato/master-contrato/generar.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { ejecutarEscenario } = require('./escenario');

ejecutarEscenario()
  .then((resultado) => {
    const destino = path.join(__dirname, 'master-contrato.json');
    fs.writeFileSync(destino, JSON.stringify(resultado, null, 2) + '\n');
    console.log('Master on-chain regenerado en ' + destino);
  })
  .catch((e) => {
    console.error('FALLO al regenerar el master on-chain:', e);
    process.exit(1);
  });
