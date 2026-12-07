# Plan técnico — Gobernanza, corte y cierre (Fase 11)

**Spec**: `specs/022-gobernanza-corte-cierre/spec.md`

## Secuencia (cada paso verifica el árbitro)

1. **Desacople del árbitro (seguro, reversible).**
   - Vendorizar `bs58` 4.0.1 + `base-x` 3.0.5 + `safe-buffer` 5.1.2 en
     `test/caracterizacion/vendor/bs58/` (copias literales de
     `client/node_modules`, MIT, ya versionadas) y reorientar
     `utilidades.js:22` a esa ruta.
   - Se descartó repuntar a `node_modules` raíz: la `bs58` 3.x no es
     compatible con la API de la 4.x (`decode` devuelve un array de bytes, no
     un `Buffer`) y rompía `03-identificador-roundtrip.test.js` (231/235).
   - `npm test` → 235/235 verificado.

2. **Auditoría y registro (A-13).**
   - `npm audit` (raíz) y `npm audit` (`client-v2`); registrar cifras y el
     criterio de no aplicar `--force`.

3. **Limpieza A-29 / cutover del legado.**
   - `git rm -r client/` (el cliente viejo; los assets ya viven en
     `client-v2/public/brand/`).
   - `git rm server.js`.
   - `git rm truffle.js truffle-config.js` (IDs publicados; Truffle descartado).
   - `git rm secret.js`; añadir `secret.js` a `.gitignore`.
   - `package.json`: quitar `main: truffle.js` y el script `start: node
     ./server.js`; dejar `test` intacto.
   - **Conservar** `build/`, `contracts/`, `installed_contracts/`, `migrations/`
     y `test/TestMarketplace.*` (respaldo del harness y A-31).
   - `npm test` → 235/235.

4. **Documentación.**
   - `AGENTS.md`: estructura (sin `client/` ni `server.js`, con Fase 10/11) y
     tabla de comandos.
   - Plan: marcar Fase 11 y estado.
   - Revisión de cumplimiento constitucional.

5. **Verificación final.**
   - Raíz 235/235; `client-v2` `npm test` y `npm run build`.
   - `git ls-files secret.js` vacío; `git grep -i infura` sin el ID publicado en
     el árbol (solo referencias documentales genéricas).
   - Sin material sensible en `HEAD`.

## Riesgos y mitigaciones

- **Romper el árbitro al borrar `client/`**: desacople previo de `bs58` y
  verificación 235 tras cada paso.
- **Artefacto del harness**: `blockchain/artifacts` no está versionado; se
  conserva `build/contracts/Marketplace.json`.
- **A-31**: no borrar `test/TestMarketplace.*`.
- **Credenciales**: el repo solo retira el material; la invalidación real del
  proyecto de Infura la hace el negocio.
- **Historial git**: `secret.js` e IDs siguen en el historial; por eso la
  rotación es obligatoria (acta §2.7).

## Estado

Draft. Requiere confirmación explícita del negocio para el paso 3 (borrado del
legado y retirada de credenciales). Los pasos 1-2 pueden ejecutarse antes.
