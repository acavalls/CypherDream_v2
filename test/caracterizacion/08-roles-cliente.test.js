/*
 * Congelación: derivación de roles en el cliente.
 *
 * Reglas: RN-48, RN-49. Anomalías: A-41 (precedencia de vistas).
 * Evidencia: App.js:46-49 (buyer por negación), Profile.js:13-32 (tres if
 * que asignan la misma variable `message`; el último que aplique gana).
 */

'use strict';

const assert = require('assert');
const u = require('./utilidades');

describe('08-roles: derivación de comprador por negación (App.js:46-49)', function () {
  it('cuenta sin roles: buyer = true', function () {
    assert.strictEqual(u.derivarBuyer(false, false), true);
  });

  it('cuenta solo admin: buyer = false', function () {
    assert.strictEqual(u.derivarBuyer(true, false), false);
  });

  it('cuenta solo vendedor: buyer = false', function () {
    assert.strictEqual(u.derivarBuyer(false, true), false);
  });

  it('cuenta admin y vendedor a la vez: buyer = false', function () {
    assert.strictEqual(u.derivarBuyer(true, true), false);
  });
});

describe('08-roles: precedencia de vistas en Profile (Profile.js:13-32, A-41)', function () {
  it('solo admin: ve Admin', function () {
    assert.strictEqual(u.vistaDeProfile(true, false, false), 'Admin');
  });

  it('solo vendedor: ve DataOwner', function () {
    assert.strictEqual(u.vistaDeProfile(false, true, false), 'DataOwner');
  });

  it('sin roles (comprador): ve Buyer', function () {
    assert.strictEqual(u.vistaDeProfile(false, false, true), 'Buyer');
  });

  it('CONGELA comportamiento actual (A-41/RN-49): admin Y vendedor a la vez ve SOLO DataOwner; la vista Admin es inalcanzable', function () {
    assert.strictEqual(u.vistaDeProfile(true, true, false), 'DataOwner');
  });
});
