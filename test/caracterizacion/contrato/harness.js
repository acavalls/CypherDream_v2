/*
 * Harness de la red de caracterización ON-CHAIN del contrato
 * Marketplace.sol, sobre la EVM real ya instalada en el repositorio
 * (ethereumjs-vm 2.4.0, la misma máquina sobre la que se construyó
 * ganache de la época). Cero dependencias nuevas (constitución,
 * Principio IV).
 *
 * Qué hace:
 *  - Despliega el bytecode real de build/contracts/Marketplace.json
 *    (verificado idéntico al código actual por
 *    verificar-artefacto.js, salvo el hash swarm de metadatos, que no
 *    es código ejecutable).
 *  - Crea cuentas deterministas (claves privadas fijas -> direcciones
 *    fijas congelables) y las financia escribiendo directamente en el
 *    trie del estado.
 *  - Ejecuta transacciones con ethereumjs-tx y encoding ethereumjs-abi.
 *  - CONTROL DEL TIEMPO: cada transacción corre en un bloque con
 *    timestamp explícito, que es lo que el contrato lee como `now`
 *    (Marketplace.sol:267, 290, 311). Así se congelan las fronteras
 *    reales de los 5 minutos con precisión de segundo.
 *
 * Parches de infraestructura del harness (no tocan código de
 * producción): levelup 1.x enruta batch() y el vaciado de checkpoints
 * por createWriteStream() (level-ws), que se cuelga en Node 20
 * ("Callback was already called"); se sustituye por un Writable
 * secuencial equivalente.
 */

'use strict';

const path = require('path');
const Writable = require('stream').Writable;

const RAIZ = path.join(__dirname, '..', '..', '..');

const VM = require(path.join(RAIZ, 'node_modules', 'ethereumjs-vm'));
const Transaction = require(path.join(RAIZ, 'node_modules', 'ethereumjs-tx'));
const Account = require(path.join(RAIZ, 'node_modules', 'ethereumjs-account'));
const Block = require(path.join(RAIZ, 'node_modules', 'ethereumjs-block'));
const ethUtil = require(path.join(RAIZ, 'node_modules', 'ethereumjs-util'));
const abi = require(path.join(RAIZ, 'node_modules', 'ethereumjs-abi'));
const LevelUP = require(path.join(RAIZ, 'node_modules', 'levelup'));

LevelUP.prototype.createWriteStream = function () {
  const db = this;
  const ws = new Writable({ objectMode: true });
  ws._write = (op, enc, next) =>
    db.put(op.key, op.value, { keyEncoding: 'binary', valueEncoding: 'binary' }, next);
  return ws;
};

/*
 * ARTEFACTO: desde la Fase 0 de la modernización (spec 011, decisión §3
 * de decisiones-de-diseno-stack.md), el artefacto de referencia es el
 * portado (blockchain/artifacts/..., Solidity 0.8 + OpenZeppelin 5): el
 * master on-chain se regeneró con esa autorización y el árbitro custodia
 * el comportamiento del contrato de Fase 0. El artefacto histórico
 * congelado (build/contracts/Marketplace.json) sigue ejecutable
 * apuntando ARTEFACTO_011 a él (su master de 2026-12-01 queda en el
 * historial git). El hardfork de la VM se selecciona en consecuencia:
 * constantinople para el portado 0.8 (usa SHL/SHR/SAR/CREATE2, INVALID
 * en byzantium), byzantium (por defecto de la VM 2.4.0) para el
 * histórico.
 */
const RUTA_ARTEFACTO_HISTORICO = path.join(RAIZ, 'build', 'contracts', 'Marketplace.json');
const RUTA_ARTEFACTO_NUEVO = path.join(
  RAIZ, 'blockchain', 'artifacts', 'contracts', 'Marketplace.sol', 'Marketplace.json'
);
const RUTA_ARTEFACTO = process.env.ARTEFACTO_011
  ? path.resolve(process.env.ARTEFACTO_011)
  : (require('fs').existsSync(RUTA_ARTEFACTO_NUEVO)
    ? RUTA_ARTEFACTO_NUEVO
    : RUTA_ARTEFACTO_HISTORICO);
const ES_ARTEFACTO_NUEVO = RUTA_ARTEFACTO === RUTA_ARTEFACTO_NUEVO;
const ARTEFACTO = require(RUTA_ARTEFACTO);

// Claves privadas fijas -> direcciones deterministas congelables.
const CLAVES = {
  owner: '11', // desplegador: nace admin + propietario (RN-01)
  admin: '22',
  vendedorA: '33',
  vendedorB: '44',
  comprador: '55',
  tercero: '66',
};

const DIRECCIONES = {};
for (const nombre of Object.keys(CLAVES)) {
  const clave = Buffer.from(CLAVES[nombre].repeat(32), 'hex');
  DIRECCIONES[nombre] = {
    clave,
    hex: ethUtil.bufferToHex(ethUtil.privateToAddress(clave)),
  };
}

// Fondos iniciales (wei).
const FINANCIACION = {
  owner: 1000e18,
  admin: 100e18,
  vendedorA: 100e18,
  vendedorB: 100e18,
  comprador: 100e18,
  tercero: 100e18,
};

const GAS_DESPLIEGUE = 8000000;
const GAS_LLAMADA = 3000000;
const T0 = 1000; // timestamp del bloque de despliegue

class Mundo {
  constructor(vm, contrato) {
    this.vm = vm;
    this.contrato = contrato; // Buffer de 20 bytes
    this.contratoHex = ethUtil.bufferToHex(contrato);
  }

  static async crear() {
    // Hardfork según artefacto: constantinople para el portado 0.8 (ver
    // comentario del bloque ARTEFACTO arriba), byzantium para el
    // histórico (su hardfork original).
    const vm = new VM(ES_ARTEFACTO_NUEVO ? { hardfork: 'constantinople' } : {});

    // Financiación directa en el trie (warmCache de runTx lee del trie).
    for (const nombre of Object.keys(DIRECCIONES)) {
      const cuenta = new Account({
        nonce: ethUtil.toBuffer(0),
        balance: ethUtil.toBuffer('0x' + FINANCIACION[nombre].toString(16)),
      });
      await new Promise((res, rej) =>
        vm.stateManager.trie.put(
          ethUtil.toBuffer(DIRECCIONES[nombre].hex),
          cuenta.serialize(),
          (e) => (e ? rej(e) : res())
        )
      );
    }

    const mundo = new Mundo(vm, null);
    const r = await mundo.enviar({
      de: 'owner',
      datos: '0x' + ARTEFACTO.bytecode.slice(2),
      gas: GAS_DESPLIEGUE,
      timestamp: T0,
    });
    if (!r.ok) {
      throw new Error(
        'El despliegue del contrato falló en la EVM (gasUsed=' + r.gasUsed.toString() + ')'
      );
    }
    mundo.contrato = r.direccionCreada;
    mundo.contratoHex = ethUtil.bufferToHex(r.direccionCreada);
    mundo.gasDespliegue = r.gasUsed.toString();
    return mundo;
  }

  async _cuenta(nombre) {
    const dir = ethUtil.toBuffer(DIRECCIONES[nombre].hex);
    return new Promise((res, rej) =>
      this.vm.stateManager.getAccount(dir, (e, a) => (e ? rej(e) : res(a)))
    );
  }

  /*
   * Ejecuta una transacción. Opciones:
   *   de:        nombre de cuenta ('owner', 'vendedorA', ...)
   *   datos:     data hex (llamada o despliegue)
   *   valorWei:  valor en wei (número, string o BN); 0 por defecto
   *   timestamp: timestamp del bloque (-> `now` del contrato)
   *   gas:       gasLimit (3000000 por defecto)
   * Devuelve { ok, retorno, gasUsed, direccionCreada }.
   */
  async enviar(opciones) {
    const o = opciones || {};
    const cuenta = await this._cuenta(o.de || 'owner');
    const tx = new Transaction({
      nonce: cuenta.nonce,
      gasPrice: '0x01',
      gasLimit: '0x' + (o.gas || GAS_LLAMADA).toString(16),
      to: o.destino ? ethUtil.toBuffer(o.destino) : this.contrato,
      value: ethUtil.toBuffer('0x' + BigInt(o.valorWei || 0).toString(16)),
      data: o.datos || '0x',
    });
    tx.sign(DIRECCIONES[o.de || 'owner'].clave);
    const bloque = new Block();
    bloque.header.timestamp = ethUtil.toBuffer(o.timestamp || T0);
    bloque.header.number = ethUtil.toBuffer(1);
    bloque.header.gasLimit = ethUtil.toBuffer(12000000);

    const r = await new Promise((res, rej) =>
      this.vm.runTx({ tx, block: bloque }, (e, resultado) => (e ? rej(e) : res(resultado)))
    );
    return {
      ok: r.vm.exception === 1,
      retorno: r.vm.return || Buffer.alloc(0),
      gasUsed: r.gasUsed,
      direccionCreada: r.createdAddress,
    };
  }

  /*
   * Llamada al contrato con encoding ABI. Opciones:
   *   de, funcion, tipos (p. ej. ['address','bytes32']), args,
   *   valorWei, timestamp, gas.
   * Devuelve { ok, retorno (buffer), gasUsed }.
   */
  async llamar(opciones) {
    const o = opciones || {};
    const metodo = abi.methodID(o.funcion, o.tipos || []);
    const datos = o.args
      ? Buffer.concat([metodo, abi.rawEncode(o.tipos || [], o.args)])
      : metodo;
    return this.enviar({
      de: o.de,
      datos: '0x' + datos.toString('hex'),
      valorWei: o.valorWei,
      timestamp: o.timestamp,
      gas: o.gas,
    });
  }

  // Lectura que DEBE tener éxito y devuelve el retorno crudo.
  async leer(opciones) {
    const r = await this.llamar(opciones);
    if (!r.ok) {
      throw new Error(
        'La lectura de ' + opciones.funcion + ' revirtió en la EVM (no debería)'
      );
    }
    return r.retorno;
  }

  // Decodifica un retorno según tipos ABI ('uint256', 'address', ...).
  decodificar(tipos, retorno) {
    if (retorno.length === 0) return [];
    return abi.rawDecode(tipos, retorno);
  }

  // uint como decimal en texto.
  uint(retorno) {
    return this.decodificar(['uint256'], retorno)[0].toString();
  }

  // Saldo leído DIRECTAMENTE del trie del estado (fuente de verdad
  // tras runTx; getAccountBalance del StateManager 2.4.0 devuelve el
  // buffer crudo sin decodificar). Acepta nombre de cuenta ('comprador')
  // o dirección hex.
  async saldo(nombreODireccionHex) {
    const hex = DIRECCIONES[nombreODireccionHex]
      ? DIRECCIONES[nombreODireccionHex].hex
      : nombreODireccionHex;
    const dir = ethUtil.toBuffer(hex);
    const raw = await new Promise((res, rej) =>
      this.vm.stateManager.trie.get(dir, (e, v) => (e ? rej(e) : res(v)))
    );
    if (!raw || raw.length === 0) return '0';
    const AccountLocal = require(path.join(RAIZ, 'node_modules', 'ethereumjs-account'));
    const cta = new AccountLocal(raw);
    return '0x' + cta.balance.toString('hex');
  }

  async saldoContrato() {
    return this.saldo(this.contratoHex);
  }
}

// Códigos bytes32 fijos del juego de datos (deterministas).
const IDS = {
  X: '0x59948439065f29619ef41280cbb932be52c56d99c5966b65e0111239f098bbef',
  Y: '0x' + 'ab'.repeat(32),
  Z: '0x' + 'cd'.repeat(32),
  CERO: '0x' + '00'.repeat(32),
};

const WEI = {
  dosETH: '2000000000000000000',
  unETH: '1000000000000000000',
  ethe205: '2049999999999999700', // lo que el cliente envía por "2.05" ETH (RN-14/RN-23)
  ethe25: '2500000000000000000',
  ethe199999: '1999999999999999999',
  cero: '0',
  noventaYNueve: '99',
  veinte: '20',
  diecinueve: '19',
  veintiuno: '21',
};

module.exports = { Mundo, DIRECCIONES, IDS, WEI, abi, ethUtil };
