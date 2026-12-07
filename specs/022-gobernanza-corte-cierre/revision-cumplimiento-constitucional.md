# Revisión de cumplimiento constitucional — Fase 11 (gobernanza, corte y cierre)

**Feature**: `022-gobernanza-corte-cierre` · **Fecha**: 2026-12-07 ·
**Resultado**: **PASS** (corte, retirada del legado, poda de dependencias,
árbitro y cliente nuevo en verde).

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`,
fase de modernización). La Fase 11 no cambia comportamiento de negocio: retira
material sensible y legado, deja una sola versión (la modernizada) y conserva el
árbitro en verde.

## 1. Alcance y decisiones que amparan los cambios

| Cambio | Decisión autorizante |
|---|---|
| Retirar `secret.js`, `truffle*.js`, `server.js` y el cliente legado `client/` | acta de cierre 2026-12-01 §2.7 (rotación total) y §2.5-2.6 (índice y clúster extintos); plan Fase 11 |
| Retirar `contracts/`, `installed_contracts/`, `migrations/`, `build/` | decisión del negocio (titular del repositorio, 2026-12-07): «solo la versión nueva, limpiar lo innecesario» |
| Retirar `test/TestMarketplace.*` (A-31) | decisión del negocio (titular, 2026-12-07) que deroga P23; histórico en git |
| Versionar el artefacto portado y quitar el fallback legado del harness | Fase 0 (decisión §3) + Fase 11 (única referencia del árbitro) |
| Podar dependencias legadas y declarar las del árbitro | Principio IV; aprobación registrada en FR-009 de la spec 022 |
| Dejar de rastrear `node_modules` raíz | higiene del repositorio; reproducibilidad verificada con `npm ci` |

No se modifica ningún golden master ni ningún test `CONGELA`: el artefacto
versionado es el mismo que ya usaba el árbitro desde la Fase 0.

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- No cambia lógica de negocio, contrato, rutas ni textos: solo se retira
  material no usado por la app nueva.
- El contrato de referencia sigue siendo el portado
  (`blockchain/contracts/Marketplace.sol`, Solidity 0.8) y su artefacto es
  exactamente el que el árbitro ya desplegaba (`harness.js` prefería
  `blockchain/artifacts/...`). El fallback legado a `build/` solo aplicaba en un
  clon sin artefacto; ahora el artefacto está versionado.

### Principio II — Los tests de caracterización son el árbitro

- `npm test` (raíz) = **235/235, 0 fallos**.
- Los `.test.js` congelados **no** cambian de aserciones; en
  `c01-roles.test.js` solo se actualiza un comentario de cabecera.
- Cambios en `test/caracterizacion/`, todos autorizados por la propia spec 022:
  - `utilidades.js`: `bs58` vendorizado (desacople del cliente legado).
  - `harness.js`: artefacto portado como única referencia; hardfork
    `constantinople`.
  - `LEEME.md`: evidencia actualizada.
  - `verificar-artefacto.js`: retirado (dependía del árbol legado).
- `test/caracterizacion/vendor/bs58/` (nuevo): copia literal de la dependencia
  ya usada por el árbitro.

### Principio III — Estrangulamiento antes que reescritura

- Un solo módulo activo (Fase 11). No se reescribe ningún dominio de negocio.
- El corte elimina el sistema viejo una vez que la app nueva ya lo sustituye;
  el material retirado queda en el historial git.

### Principio IV — Dependencias con justificación y aprobación

- Se retiran de `package.json` raíz dependencias legadas sin uso (`express`,
  `body-parser`, `interface-ipfs-core`, `stream-buffers`, `streamsaver`,
  `web-streams-polyfill`, `truffle-hdwallet-provider`, `aes-wasm`, `bn.js`).
- Se declaran las que el árbitro ya usaba sin estar declaradas:
  `ethereumjs-vm 2.4.0`, `ethereumjs-tx 1.3.7`, `ethereumjs-account 2.0.5`,
  `ethereumjs-block 1.7.1`, `ethereumjs-util 6.0.0`, `ethereumjs-abi 0.6.7`,
  `levelup 1.3.9`, `bignumber.js 8.0.1`.
- No son dependencias nuevas descargadas: ya estaban instaladas y ahora quedan
  declaradas y bloqueadas en `package-lock.json` (regenerado, v3).
- Verificación de reproducibilidad: `npm ci` limpio en directorio temporal +
  suite completa = **235/235** (ver §3).

### Principio V — Idiomas

- Código e identificadores en inglés; documentación, spec y este informe en
  español de España. Los comentarios tocados en tests siguen la convención
  existente.

### Evidencia y secretos

- `git ls-files secret.js` = **0**; `secret.js` no existe en el árbol y está en
  `.gitignore`.
- Sin ID de Infura en el árbol: el único literal que quedaba
  (`registro-riesgos.md` R3) se redacta el 2026-12-07. El negocio (titular,
  2026-12-07) declara que ya no dispone del proyecto de Infura, por lo que el
  ID publicado no es una credencial activa; T013 queda cerrada. El material
  sensible solo permanece en el historial git.

## 3. Verificación ejecutada

| Comprobación | Comando | Resultado |
|---|---|---|
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Reproducibilidad limpia | `npm ci` + `node test/caracterizacion/run.js` en dir temporal | **235/235 OK** (83 paquetes, sin el árbol legado) |
| Tests del cliente nuevo | `npm test` (`client-v2`) | **364 passed, 1 skipped** (62 archivos) |
| Build del cliente nuevo | `npm run build` (`client-v2`) | **OK** (aviso de chunk > 500 kB, ya existente) |
| Material sensible | `git ls-files secret.js` | **vacío** |
| Raíz sin `node_modules` rastreado | `git ls-files` filtrado | **0** |
| Artefacto del árbitro | `git ls-files blockchain/artifacts/.../Marketplace.json` | **versionado** |
| Árbol legado | `git ls-files contracts installed_contracts migrations build test/TestMarketplace.*` | **vacío** |

## 4. Desviaciones y observaciones

1. **`package-lock.json`**: se regenera de v1 a v3 con npm 10. El lock queda
   reducido al árbol real del árbitro (84 paquetes) en lugar del árbol legado.
2. **`node_modules` raíz**: deja de rastrearse. Se verificó que `npm ci`
   reproduce las dependencias declaradas y que la suite completa pasa 235/235
   usando solo ese árbol.
3. **`verificar-artefacto.js`**: se retira porque compilaba el contrato 0.4
   legado; el artefacto portado ya es la referencia del harness.
4. **Documentación histórica**: `validacion_manual/019-*` y `020-*` mencionan
   rutas del árbol legado como parte de sus comprobaciones de esa fecha; no se
   reescriben (son evidencias históricas). `specs/001..021` tampoco se reescriben.
5. **A-50..A-54**: los bugs del cliente nuevo detectados en fases anteriores no
   forman parte de este módulo; pasan a la Fase 12
   (`specs/023-deuda-cliente-nuevo/`) con decisión registrada.

## 5. Readiness y commits

- Corte, retirada del legado, poda de dependencias y documentación ejecutados;
  árbitro 235/235, cliente nuevo test+build en verde, sin secretos ni ID de
  Infura en el árbol.
- Commits creados por el agente a petición explícita del usuario (2026-12-07);
  la PR, el merge y el despliegue los realiza el negocio.
- T013 (Infura) cerrada el 2026-12-07: el negocio declara que ya no dispone del
  proyecto; el ID publicado deja de ser una credencial activa y se redacta de la
  documentación.
