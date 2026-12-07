# Revisión de cumplimiento constitucional — S-09 Emergencia y ciclo de vida

**Feature**: `020-emergencia-ciclo-vida` · **Fecha**: 2026-12-07 ·
**Resultado**: **PASS** (código, tests, build, legado y validación manual
T1–T10). La UI se validó en navegador con MetaMask contra la cadena local el
2026-12-07; registro en `validacion_manual/020-emergencia-ciclo-vida/pruebas-ui.md`
(10/10 ok).

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`, fase
de modernización). El módulo está implementado y verificado con el árbitro, el
runner de Hardhat, Vitest y el build de producción; **no se ha creado ningún
commit** (T028 solo prepara el mensaje, pendiente de confirmación explícita del
usuario).

## 1. Alcance y decisiones que amparan los cambios

Los cambios se limitan a S-09 en `blockchain/` (retirada de `Destructible`),
`client-v2/` (aviso y controles de emergencia), los tests congelados de `c07` y
el golden master on-chain, el kit manual y la documentación de la spec. Cada
cambio observable está amparado por una decisión registrada (Principio I):

| Cambio | Decisión autorizante |
|---|---|
| Conservar la pausa (mutaciones revierten, lecturas vivas, custodia congelada, reversible) | **P11** (acta 2026-11-18; A-34) |
| Retirar `destroy`/`destroyAndSend` (contrato nunca drenable ni destructible) | **P12** (acta 2026-11-18; A-34 CERRADA) |
| Sustituir los 3 casos de destrucción de `c07` y regenerar el master on-chain | **P12**; regla del `LEEME.md` |
| Aviso global de pausa y bloqueo/advertencia de mutaciones | plan Fase 9; tratamiento de **A-47** |
| Controles «Emergency» visibles por identidad `owner()`, no por rol admin | clarificación 2026-12-07 (Q2/Q4) |

Lo no citado se preserva: la semántica de pausa (RN-50) queda idéntica y los 5
casos de pausa de `c07` siguen intactos.

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- El contrato portado ya no hereda `Destructible`: `contract Marketplace is
  Ownable, Pausable` (`blockchain/contracts/Marketplace.sol:42`); `pause()`
  (`:767`) y `unpause()` (`:771`) siguen siendo `onlyOwner`.
- El ABI del cliente conserva `pause`/`paused`/`unpause`
  (`client-v2/src/lib/marketplace-abi.json:1229,1236,1418`) y ya no expone
  `destroy`/`destroyAndSend` (`client-v2/src/lib/marketplace-abi.test.ts:18-20`).
- La pausa se refleja en el cliente con un proveedor público (también sin wallet):
  `PauseProvider`/`usePaused` (`client-v2/src/hooks/usePaused.tsx:17,31-43,85`),
  montado globalmente en `client-v2/src/App.tsx:57-71`, y los controles del
  propietario solo se renderizan si `roles.data.owner`
  (`client-v2/src/pages/Profile.tsx:154`).

### Principio II — Los tests de caracterización son el árbitro

- `npm test` en la raíz = **235/235, 0 fallos**.
- `c07-emergencia` conserva **8 casos**: 5 de pausa intactos y 3 de destrucción
  sustituidos por pruebas de retirada citando P12
  (`test/caracterizacion/contrato/c07-emergencia.test.js:135-160`).
- El golden master se regeneró con P12 y fecha `2026-12-07`
  (`test/caracterizacion/contrato/master-contrato/escenario.js:205-207`;
  `master-contrato.test.js:25-28`), documentado en `LEEME.md`.
- `git diff -- test/caracterizacion/` se limita a `c07`, `LEEME.md`, `escenario.js`
  y el master (los cambios autorizados).
- `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
  server.js secret.js` **vacío**.

### Principio III — Estrangulamiento antes que reescritura

- Solo se ha trabajado en S-09: contrato portado (`blockchain/`), cliente nuevo
  (`client-v2/`) y sus tests. No se toca el legado.
- Se añaden módulos nuevos de emergencia (`lib/read-provider.ts`,
  `hooks/usePaused.tsx`, `hooks/useEmergency.ts`, `components/emergency/*`) y se
  **amplían** las superficies de mutación existentes para deshabilitar/advertir
  mientras el mercado está en pausa.
- No se ha tocado `server.js` (raíz), `client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `build/` ni `secret.js`.

### Principio IV — Dependencias con justificación y aprobación

- **Sin dependencias nuevas.** Se reutilizan `ethers` (`JsonRpcProvider`),
  TanStack Query, Hardhat, OpenZeppelin 5 y Vitest. No se tocan `package.json`
  ni los locks.

### Principio V — Idiomas

- Identificadores, tipos, ficheros de código y textos de interfaz en inglés (por
  ejemplo `Pause`, `Unpause`, `Market paused`, `Emergency`, `Market status
  unknown`).
- Documentación, kit manual y este informe en español de España.

### Evidencia y secretos

- Toda afirmación de este informe cita fichero y línea o una ejecución real.
- No se ha leído, impreso ni copiado `secret.js`.

## 3. Verificación ejecutada (T026)

| Comprobación | Comando | Resultado |
|---|---|---|
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Contrato portado | `npm test` (`blockchain`) | **39 passing, 0 failing** (S-09: 14) |
| Tests del cliente | `npm test` (`client-v2`) | **364 passed, 1 skipped** (61 archivos) |
| Build de producción | `npm run build` (`client-v2`) | **OK** (`tsc -b` + Vite; solo el aviso previo de chunk > 500 kB) |
| Whitespace | `git diff --check` | **sin errores** |
| Legado | `git diff -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js` | **vacío** |
| Tests congelados | `git diff -- test/caracterizacion/` | solo `c07`, `LEEME.md`, `escenario.js` y master (P12) |

Tests nuevos del módulo: `blockchain/test/emergencia.test.ts` (pausa RN-50 y
retirada P12), `client-v2/src/lib/read-provider.test.ts`,
`hooks/usePaused.test.tsx`, `hooks/useEmergency.test.tsx`,
`components/emergency/PausedBanner.test.tsx`,
`components/emergency/EmergencyPanel.test.tsx`, `pages/Profile.test.tsx` y
`lib/marketplace-abi.test.ts`, además de los tests de guarda de las mutaciones.

## 4. Desviaciones y observaciones

1. **Retirada de la destrucción** es el cambio de comportamiento amparado por
   P12; el estado post-destrucción de A-47 deja de ser alcanzable.
2. **Regeneración del golden master**: quitar `Destructible` cambia el gas de
   despliegue; el comportamiento del escenario no cambia y el master se regeneró
   una sola vez citando P12 (regla del `LEEME.md`).
3. **`usePaused` es `.tsx`** (no `.ts`) porque exporta el `PauseProvider` con JSX;
   se ajustó el nombre de fichero en `plan.md`/`tasks.md`. Es un detalle de
   implementación sin impacto en el comportamiento.
4. **Validación manual T1–T10 ejecutada** (2026-12-07; MetaMask en la cadena
   local 31337): **10/10 ok**. T9 se comprobó por RPC (selector inexistente y
   balance intacto); T10 se simuló con `VITE_RPC_URL` apuntando a un puerto caído
   (estado `unknown`) y se revirtió a 8545. Registro en `pruebas-ui.md` §7.

## 5. Readiness y commits

- Código, tests, tipos, build, integridad del legado y tests congelados (solo
  `c07`/master, P12) en verde; sin dependencias nuevas y sin secretos.
- **No se ha creado ningún commit.** El mensaje de T028 está preparado en la
  conversación y queda pendiente de confirmación explícita del usuario.
- Módulo listo para el commit y su integración tras la confirmación; validación
  manual de UI T1–T10 completada (10/10 ok).
