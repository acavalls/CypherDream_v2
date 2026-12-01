/*
 * Congelación: roundtrip bytes32 <-> base58 con prefijo "1220".
 *
 * Regla: RN-42. Anomalía: A-25. Contradicción: contradiccion-05.
 * Evidencia: MyDatasets.js:36-38 (encode), MyDatasets.js:73 (decode);
 * idéntico en MyDeals.js:49-53, 144, 155; Buyer.js:64-68, 111, 118, 125,
 * 150; Forms.js:335.
 *
 * Valores transcritos ejecutando bs58 4.0.1 en Node v20.12.2 (2026-12-01).
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('03-identificador: sentido contrato -> pantalla (encode, MyDatasets.js:36-38)', function () {
  it('el directorio base vacío QmUNLLs... decodificado da el bytes32 0x59948439...bbef', function () {
    // Forms.js:335 en sentido inverso sobre el hash de Forms.js:301.
    const bytes32 = u.base58ABytes32('QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn');
    assert.strictEqual(
      bytes32,
      '0x59948439065f29619ef41280cbb932be52c56d99c5966b65e0111239f098bbef'
    );
  });

  it('bytes32 cero (0x000...000) se codifica como QmNLei78zWmzUdbeRB3CiUfAizWUrbeeZh5K1rhAQKCh51', function () {
    const base58 = u.bytes32ABase58('0x' + '00'.repeat(32));
    assert.strictEqual(base58, 'QmNLei78zWmzUdbeRB3CiUfAizWUrbeeZh5K1rhAQKCh51');
  });

  it('bytes32 máximo (0xfff...fff) se codifica como QmfZy5bvk7a3DQAjCbGNtmrPXWkyVvPrdnZMyBZ5q5ieKG', function () {
    const base58 = u.bytes32ABase58('0x' + 'ff'.repeat(32));
    assert.strictEqual(base58, 'QmfZy5bvk7a3DQAjCbGNtmrPXWkyVvPrdnZMyBZ5q5ieKG');
  });

  it('el bytes32 del directorio base se codifica de vuelta a QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn', function () {
    const base58 = u.bytes32ABase58(
      '0x59948439065f29619ef41280cbb932be52c56d99c5966b65e0111239f098bbef'
    );
    assert.strictEqual(base58, 'QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn');
  });
});

describe('03-identificador: sentido pantalla -> contrato (decode, MyDatasets.js:73)', function () {
  it('roundtrip exacto: encode(decode(QmUNLL...)) devuelve el identificador original', function () {
    const id = 'QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn';
    const bytes32 = u.base58ABytes32(id);
    const vuelta = u.bytes32ABase58(bytes32);
    assert.strictEqual(vuelta, id);
  });

  it('roundtrip exacto con bytes32 cero', function () {
    const bytes32 = '0x' + '00'.repeat(32);
    assert.strictEqual(u.base58ABytes32(u.bytes32ABase58(bytes32)), bytes32);
  });

  it('CONGELA comportamiento actual: un id base58 SIN prefijo multihash sha256 (1220) recorta 1 byte y produce un bytes32 de 60 caracteres (id inexistente, RN-42)', function () {
    // El código hace bs58.decode(id).slice(2) sin validar el prefijo:
    // con un hash cuyo primer byte NO es 0x12, slice(2) recorta un byte
    // de menos/más y el resultado no es un bytes32 válido.
    const idSinPrefijo = u.bs58.encode(Buffer.from('ab' + 'cd'.repeat(31), 'hex'));
    const bytes32 = u.base58ABytes32(idSinPrefijo);
    assert.strictEqual(bytes32.length, 62); // '0x' + 60 hex
    assert.strictEqual(bytes32.startsWith('0xcd'), true);
  });
});
