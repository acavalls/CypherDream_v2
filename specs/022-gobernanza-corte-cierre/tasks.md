# Tareas — Gobernanza, corte y cierre (Fase 11)

## Preparación

- [x] T001 Rama `022-gobernanza-corte-cierre` (hecha).
- [x] T002 Línea base: `npm test` raíz 235/235 (hecha).

## Desacople seguro

- [x] T003 Vendorizar `bs58` 4.0.1 + `base-x` 3.0.5 + `safe-buffer` 5.1.2 en
  `test/caracterizacion/vendor/bs58/` y repuntar `utilidades.js:22`.
  (El repunte a `node_modules` raíz se descartó: la v3 no es compatible con
  la API de la v4 y rompía `03-identificador-roundtrip.test.js`.)
- [x] T004 Verificar 235/235 tras T003 (verde).

## Auditoría

- [x] T005 `npm audit` raíz + `client-v2`; registrar A-13
  (raíz: 104 vulns — 5 low/18 mod/40 high/41 critical; client-v2: 10 —
  4 mod/4 high/2 critical vía ethers→ws).

## Cutover (confirmado por el negocio, 2026-12-07)

- [x] T006 `git rm -r client/`.
- [x] T007 `git rm server.js truffle.js truffle-config.js secret.js`.
- [x] T008 `.gitignore`: añadir `secret.js` y dejar de rastrear `node_modules`.
- [x] T009 `package.json`: retirar `main`/`start` del legado y podar deps.
- [x] T010 Verificar 235/235 y `client-v2` test/build.

## Retirada del árbol legado (decisión del negocio, 2026-12-07)

- [x] T014 A-31 derogada: `git rm test/TestMarketplace.*`.
- [x] T015 `git rm -r contracts/ installed_contracts/ migrations/ build/`.
- [x] T016 Versionar `blockchain/artifacts/.../Marketplace.json` y adaptar
  `harness.js` (sin fallback legado); retirar `verificar-artefacto.js`.
- [x] T017 Podar `package.json` (deps legadas) y declarar las del árbitro;
  regenerar `package-lock.json` (v3) y verificar `npm ci` + 235/235.

## Documentación y cierre

- [x] T011 Actualizar `AGENTS.md` y plan.
- [x] T012 Revisión de cumplimiento constitucional (PASS).
- [x] T013 Confirmar por el negocio la rotación real de Infura (fuera del repo).
  Cerrada el 2026-12-07: el negocio (titular) declara que ya no dispone del
  proyecto de Infura; el ID publicado no es una credencial activa y queda
  redactado en la documentación (A-05/R3).
