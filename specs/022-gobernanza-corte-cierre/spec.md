# Especificación de la feature: Gobernanza, corte y cierre (modernizado)

**Feature Branch**: `022-gobernanza-corte-cierre`
**Fecha**: 2026-12-07
**Fase**: 11 (enmienda del plan 2026-12-07; antes era Fase 10)
**Status**: Draft
**Input**: Fase 11 del plan de modernización
(`specs/000-reconocimiento/plan-de-modernizacion.md:109-120`): **S-10
Gobernanza, corte y cierre**. Contrato de origen: la spec inversa
`specs/010-gobernanza-infraestructura-deuda/spec.md` (IR-001..IR-014).

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO del corte. No cambia
comportamiento de negocio: retira material sensible, limpia deuda accidental y
ejecuta el cutover del legado, manteniendo el árbitro en 235/235. Cualquier
cambio de comportamiento exigiría decisión de negocio (Principio I).

## Decisiones que la amparan

- **Rotación total de credenciales en el corte**: acta de cierre 2026-12-01 §2.7
  (decisión delegada, ratificada); `secret.js` fuera del repositorio y material
  antiguo nunca reutilizado.
- **Truffle/Ganache descartados**: `decisiones-de-diseno-stack.md` §2; el
  despliegue moderno es Hardhat (`blockchain/`).
- **Cutover del cliente viejo y `server.js`**: plan de modernización, Fase 11.
- **A-29** (nueve trabajos abandonados): tratamiento «borrado en modernización».
- **A-31** (test Solidity histórico): decisión del negocio (titular del
  repositorio, 2026-12-07) que deroga P23: se RETIRA `test/TestMarketplace.*`.
  No lo usa la app nueva ni el árbitro; el histórico permanece en git.
- **A-13** (`npm audit` pendiente): ejecutarla y documentar el resultado.
- **Limpieza «solo versión nueva»** (decisión del negocio, titular del
  repositorio, 2026-12-07): se retira todo el árbol legado que la app nueva no
  usa (`contracts/`, `installed_contracts/`, `migrations/`, `build/`) y se podan
  las dependencias legadas de la raíz. El contrato nuevo (`blockchain/`) pasa a
  ser la única fuente y su artefacto se versiona como referencia del árbitro.

## Hallazgos de investigación (evidencia)

1. El árbitro importa `bs58` desde `client/node_modules`
   (`test/caracterizacion/utilidades.js:22`). La raíz tiene `bs58` 3.1.0 y el
   cliente 4.0.1; se verificó (2026-12-07) que **ambas versiones producen la
   misma codificación** para los IDs congelados, por lo que se puede apuntar a la
   raíz sin cambiar comportamiento.
2. El harness del contrato requiere paquetes presentes en `node_modules` raíz
   pero **no declarados** en `package.json` (`ethereumjs-vm`, `-account`,
   `-block`, `-abi`, `levelup`; `harness.js:36-42`).
3. El harness usa `blockchain/artifacts/...` si existe; en un clon limpio
   recurre a `build/contracts/Marketplace.json` (`harness.js:65-75`).
   `git ls-files blockchain/artifacts` = 0. Para poder retirar `build/`, se
   versiona `blockchain/artifacts/contracts/Marketplace.sol/Marketplace.json`
   y se elimina el fallback legado del harness (FR-008).
4. `npm audit` (2026-12-07): raíz **104 vulnerabilidades** (5 low, 18 moderate,
   40 high, 41 critical), casi todas del legado; `client-v2` **10** (4 moderate,
   4 high, 2 critical; `ethers`→`ws`). Corregirlas requiere cambios breaking.
5. Material sensible versionado: `secret.js`, `truffle.js` (ID de Infura
   publicado), `truffle-config.js`, `server.js`, `client/` (54 257 ficheros,
   casi todos `node_modules`), `node_modules` raíz (9 918 ficheros rastreados).

## Requisitos funcionales

- **FR-001 Desacople del árbitro**: `utilidades.js` toma `bs58` de la raíz
  (misma salida verificada); `npm test` sigue 235/235.
- **FR-002 Higiene de credenciales (repo)**: retirar `secret.js` del árbol y
  añadirlo a `.gitignore`; retirar `truffle.js`/`truffle-config.js` (ID de
  Infura publicado). La **rotación real** del proyecto de Infura la ejecuta el
  negocio fuera del repositorio; el material histórico queda invalidado.
- **FR-003 Cutover**: retirar `client/` y `server.js`; actualizar `package.json`
  (`main`, `scripts`) para que no apunten a ficheros eliminados.
- **FR-004 Preservar el árbitro**: versionar el artefacto nuevo
  (`blockchain/artifacts/contracts/Marketplace.sol/Marketplace.json`), adaptar
  `harness.js` para que sea su única referencia y retirar
  `test/TestMarketplace.*` (A-31 derogada, 2026-12-07). No cambiar el
  comportamiento congelado.
- **FR-005 Auditoría**: registrar el resultado de `npm audit` (A-13) en la spec
  o en el registro de anomalías. No aplicar `audit fix --force`.
- **FR-006 Documentación**: actualizar `AGENTS.md` (estructura y comandos) y el
  plan; no reescribir specs cerradas.
- **FR-007 Cierre**: revisión de cumplimiento constitucional con el árbitro en
  verde y evidencia de que no queda material sensible en `HEAD`.
- **FR-008 Retirada del árbol legado**: eliminar `contracts/`,
  `installed_contracts/`, `migrations/` y `build/` (no los usa la app nueva);
  retirar/reapuntar `verificar-artefacto.js` y actualizar sus referencias
  documentales. `npm test` sigue 235/235.
- **FR-009 Poda de dependencias**: quitar de `package.json` raíz las
  dependencias legadas sin uso y declarar las que el árbitro usa pero hoy no
  están declaradas (`ethereumjs-vm/-tx/-account/-block/-util/-abi`, `levelup`,
  `bignumber.js`), con aprobación registrada (Principio IV).

## Fuera de alcance

- Corregir las vulnerabilidades de `npm audit` que exigen cambios breaking.
- Cambiar comportamiento de negocio o golden masters.
- Regenerar credenciales reales de Infura (acción del negocio).
- Dejar de rastrear `node_modules` raíz solo si `npm ci` no reproduce el árbol
  del árbitro; si no se puede verificar, se conserva y se documenta como deuda.

## Criterios de aceptación

1. `npm test` (raíz) = **235/235** y `npm run build` de `client-v2` en verde.
2. `git ls-files secret.js` vacío; `secret.js` ignorado; sin ID de Infura en el
   árbol.
3. `client/` y `server.js` fuera del árbol; `package.json` coherente.
4. `contracts/`, `installed_contracts/`, `migrations/`, `build/` y
   `test/TestMarketplace.*` fuera del árbol; el artefacto nuevo versionado y el
   harness sin fallback legado.
5. Revisión constitucional de cierre documentada y aprobada por el negocio.
