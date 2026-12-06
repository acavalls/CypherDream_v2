/*
 * Escenario fijo del golden master ON-CHAIN: el flujo completo del
 * mercado ejecutado contra el bytecode real en la EVM ya instalada,
 * con timestamps de bloque controlados. Es LA referencia congelada del
 * comportamiento del contrato (Marketplace.sol).
 *
 * Lo usan generar.js (regeneración, SOLO con decisión de negocio
 * documentada) y master-contrato.test.js (comparación profunda).
 *
 * Ramas congeladas:
 *  - Flujo feliz completo: publicar -> comprar (2.05) -> registrar clave
 *    -> entregar -> autorizar -> retirar (95/5) -> cobro de fees.
 *  - Recuperación: comprar y recuperar el 100 % tras los 5 días (frontera
 *    inclusiva, P11).
 *  - Baja efectiva (P6/A-03): dataset retirado, compra bloqueada.
 *  - Solicitud duplicada (P13, Fase 1 spec 012): la repetición REVIERE;
 *    no hay zombis ni apilado (comportamiento DESTINO autorizado por
 *    P13/P24, acta 2026-11-18).
 */

'use strict';

const { Mundo, DIRECCIONES, WEI, abi, ethUtil } = require('../harness');

const X = '0x' + 'f1'.repeat(32); // flujo feliz
const Y = '0x' + 'f2'.repeat(32); // recuperación
const Z = '0x' + 'f3'.repeat(32); // deal fantasma

function hexStr(b) {
  return '0x' + b.toString('hex');
}

async function ejecutarEscenario() {
  const m = await Mundo.crear();
  const pasos = [];
  pasos.push({
    paso: 'despliegue del contrato (lo paga el owner)',
    de: 'owner',
    ok: true,
    gasUsed: m.gasDespliegue,
    timestamp: 1000,
  });

  async function paso(nombre, opciones) {
    const r = await m.llamar(opciones);
    pasos.push({
      paso: nombre,
      de: opciones.de,
      ok: r.ok,
      gasUsed: r.gasUsed.toString(),
      timestamp: opciones.timestamp || 1000,
    });
    return r;
  }

  // ---- Flujo feliz -------------------------------------------------------
  await paso('vendedorA solicita condición de vendedor', {
    de: 'vendedorA', funcion: 'requestDataOwnerStatus', tipos: [], args: [], timestamp: 9000,
  });
  await paso('owner aprueba a vendedorA (por identidad, P13)', {
    de: 'owner', funcion: 'addDataOwnerStatus', tipos: ['address'],
    args: [DIRECCIONES.vendedorA.hex], timestamp: 9001,
  });
  await paso('vendedorA publica X a 2 ETH', {
    de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'],
    args: [X, WEI.dosETH], timestamp: 9010,
  });
  await paso('tercero pide ser vendedor (única, P13)', {
    de: 'tercero', funcion: 'requestDataOwnerStatus', tipos: [], args: [], timestamp: 9020,
  });
  await paso('tercero pide ser vendedor OTRA VEZ (revierte: P13 sin duplicados)', {
    de: 'tercero', funcion: 'requestDataOwnerStatus', tipos: [], args: [], timestamp: 9021,
  });
  await paso('tercero pide ser vendedor UNA VEZ MÁS (revierte: P13 sin duplicados)', {
    de: 'tercero', funcion: 'requestDataOwnerStatus', tipos: [], args: [], timestamp: 9022,
  });
  await paso('comprador compra X pagando 2.05 (el cliente flota: RN-23)', {
    de: 'comprador', funcion: 'purchaseDataset', tipos: ['bytes32', 'address'],
    args: [X, DIRECCIONES.vendedorA.hex], valorWei: WEI.ethe205, timestamp: 9030,
  });
  await paso('comprador registra su clave pública', {
    de: 'comprador', funcion: 'registerPublicKey', tipos: ['address', 'bytes32', 'string'],
    args: [DIRECCIONES.vendedorA.hex, X, 'clavePublicaDelComprador'], timestamp: 9040,
  });
  await paso('vendedorA entrega IV y clave cifradas', {
    de: 'vendedorA', funcion: 'passwordUpload', tipos: ['address', 'bytes32', 'string', 'string'],
    args: [DIRECCIONES.comprador.hex, X, 'aXY=', 'aKk='], timestamp: 9050,
  });
  await paso('comprador autoriza el retiro (puerta 1)', {
    de: 'comprador', funcion: 'allowWithdrawal', tipos: ['bytes32'],
    args: [X], timestamp: 9060,
  });
  await paso('vendedorA retira su 95 %', {
    de: 'vendedorA', funcion: 'withdrawTransactionBalance', tipos: ['address', 'bytes32'],
    args: [DIRECCIONES.comprador.hex, X], timestamp: 9070,
  });
  await paso('owner cobra las fees', {
    de: 'owner', funcion: 'ownerWithdrawal', tipos: [], args: [], timestamp: 9080,
  });

  // ---- Rama de recuperación ---------------------------------------------
  await paso('vendedorA publica Y a 1 ETH', {
    de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'],
    args: [Y, WEI.unETH], timestamp: 9100,
  });
  await paso('comprador compra Y con 1 ETH exacto', {
    de: 'comprador', funcion: 'purchaseDataset', tipos: ['bytes32', 'address'],
    args: [Y, DIRECCIONES.vendedorA.hex], valorWei: WEI.unETH, timestamp: 9110,
  });
  await paso('comprador recupera Y (9110 + 432000, inclusivo, 100 %)', {
    de: 'comprador', funcion: 'recoverTransactionBalance', tipos: ['address', 'bytes32'],
    args: [DIRECCIONES.vendedorA.hex, Y], timestamp: 441110,
  });

  // ---- Rama de baja efectiva (P6/A-03) ----------------------------------
  await paso('vendedorA publica Z a 1 ETH', {
    de: 'vendedorA', funcion: 'registerDataset', tipos: ['bytes32', 'uint256'],
    args: [Z, WEI.unETH], timestamp: 9500,
  });
  await paso('vendedorA retira Z del catálogo (sin compras en curso)', {
    de: 'vendedorA', funcion: 'removeDataset', tipos: ['bytes32'], args: [Z], timestamp: 9510,
  });
  await paso('comprador intenta comprar Z retirado (revierte, P6/A-03)', {
    de: 'comprador', funcion: 'purchaseDataset', tipos: ['bytes32', 'address'],
    args: [Z, DIRECCIONES.vendedorA.hex], valorWei: WEI.unETH, timestamp: 9520,
  });

  // ---- Estado final congelado -------------------------------------------
  async function leerUint(nombre, opciones) {
    const r = await m.leer(opciones);
    return m.uint(r);
  }
  async function leerCadena(opciones) {
    const r = await m.leer(opciones);
    return m.decodificar(['string'], r)[0];
  }

  const estadoFinal = {
    saldos: {
      owner: await m.saldo('owner'),
      admin: await m.saldo('admin'),
      vendedorA: await m.saldo('vendedorA'),
      vendedorB: await m.saldo('vendedorB'),
      comprador: await m.saldo('comprador'),
      tercero: await m.saldo('tercero'),
      contrato: await m.saldoContrato(),
    },
    estados: {
      // Catálogo
      precioX: await leerUint('precioX', { de: 'owner', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [X] }),
      precioY: await leerUint('precioY', { de: 'owner', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [Y] }),
      precioZ: await leerUint('precioZ (borrado)', { de: 'owner', funcion: 'getDatasetPrice', tipos: ['bytes32'], args: [Z] }),
      activoZ: await leerUint('activoZ (retirado)', { de: 'owner', funcion: 'isDatasetActive', tipos: ['bytes32'], args: [Z] }),
      vendedorAesDatasetOwnerZ: await m
        .leer({ de: 'owner', funcion: 'getDatasetOwner', tipos: ['bytes32'], args: [Z] })
        .then((r) => {
          const a = abi.rawDecode(['address'], r)[0];
          if (typeof a === 'string') return (a.startsWith('0x') ? a : '0x' + a).toLowerCase();
          return ethUtil.bufferToHex(a).toLowerCase();
        }),
      totalDatasets: await leerUint('totalDatasets', { de: 'owner', funcion: 'getTotalDatasetsCount', tipos: [], args: [] }),
      // Roles
      vendedorAesVendedor: await leerUint('vendedorAesVendedor', { de: 'owner', funcion: 'checkDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.vendedorA.hex] }),
      terceroEsVendedor: await leerUint('terceroEsVendedor', { de: 'owner', funcion: 'checkDataOwnerStatus', tipos: ['address'], args: [DIRECCIONES.tercero.hex] }),
      solicitudesPendientes: await leerUint('solicitudesPendientes (P13: única, sin zombis)', { de: 'owner', funcion: 'getDataOwnerRequestStatusLength', tipos: [], args: [] }),
      // Deal feliz (X)
      esCompradorX: await leerUint('esCompradorX', { de: 'owner', funcion: 'isDataBuyer', tipos: ['address', 'bytes32'], args: [DIRECCIONES.comprador.hex, X] }),
      passwordEnviadaX: await leerUint('passwordEnviadaX', { de: 'owner', funcion: 'getPasswordUploadStatus', tipos: ['address', 'bytes32'], args: [DIRECCIONES.comprador.hex, X] }),
      retiroAutorizadoX: await leerUint('retiroAutorizadoX', { de: 'owner', funcion: 'getWithdrawalStatus', tipos: ['address', 'bytes32'], args: [DIRECCIONES.comprador.hex, X] }),
      custodiaX: await leerUint('custodiaX (tras retiro)', {
        de: 'comprador', funcion: 'getTransactionBalance', tipos: ['bytes32', 'address', 'address'],
        args: [X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
      }),
      checkpointOwnerX: await leerUint('checkpointOwnerX', {
        de: 'owner', funcion: 'getWithdrawalCheckpointStartOwner', tipos: ['bytes32', 'address', 'address'],
        args: [X, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
      }),
      clavePublicaComprador: await leerCadena({ de: 'owner', funcion: 'getPublicKey', tipos: ['address'], args: [DIRECCIONES.comprador.hex] }),
      ivX: await leerCadena({
        de: 'tercero', funcion: 'getEncryptedIV', tipos: ['address', 'bytes32'],
        args: [DIRECCIONES.comprador.hex, X],
      }),
      claveX: await leerCadena({
        de: 'tercero', funcion: 'getEncryptedKey', tipos: ['address', 'bytes32'],
        args: [DIRECCIONES.comprador.hex, X],
      }),
      // Deal recuperada (Y)
      esCompradorY: await leerUint('esCompradorY (tras recuperación)', { de: 'owner', funcion: 'isDataBuyer', tipos: ['address', 'bytes32'], args: [DIRECCIONES.comprador.hex, Y] }),
      custodiaY: await leerUint('custodiaY (tras recuperación)', {
        de: 'comprador', funcion: 'getTransactionBalance', tipos: ['bytes32', 'address', 'address'],
        args: [Y, DIRECCIONES.comprador.hex, DIRECCIONES.vendedorA.hex],
      }),
      // Deal fantasma (Z)
      esCompradorZ: await leerUint('esCompradorZ (deal fantasma)', { de: 'owner', funcion: 'isDataBuyer', tipos: ['address', 'bytes32'], args: [DIRECCIONES.comprador.hex, Z] }),
      vendedorAesOwnerZ: await leerUint('vendedorAesOwnerZ (ya no)', { de: 'owner', funcion: 'isDatasetOwner', tipos: ['address', 'bytes32'], args: [DIRECCIONES.vendedorA.hex, Z] }),
      // Listas
      listaComprador: await m
        .leer({ de: 'comprador', funcion: 'getBuyerDatasetsList', tipos: ['address'], args: [DIRECCIONES.comprador.hex] })
        .then((r) => require('../harness').abi.rawDecode(['bytes32[]'], r)[0].map((b) => hexStr(b))),
    },
  };

  return {
    descripcion: 'Golden master ON-CHAIN del contrato Marketplace.sol (bytecode real en EVM in-process)',
    // Regenerado el 2026-12-06: S-04, decisiones A-10 (reparto sin
    // huérfanos), A-44 (getFees) y A-45 (sin flag en el retiro del vendedor).
    fechaCongelacion: '2026-12-06',
    cuentas: {
      owner: DIRECCIONES.owner.hex,
      admin: DIRECCIONES.admin.hex,
      vendedorA: DIRECCIONES.vendedorA.hex,
      vendedorB: DIRECCIONES.vendedorB.hex,
      comprador: DIRECCIONES.comprador.hex,
      tercero: DIRECCIONES.tercero.hex,
    },
    contrato: m.contratoHex,
    pasos,
    estadoFinal,
  };
}

module.exports = { ejecutarEscenario, X, Y, Z };

const path = require('path'); // eslint-disable-line
