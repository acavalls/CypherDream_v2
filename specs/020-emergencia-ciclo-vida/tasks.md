# Tasks: Emergencia y ciclo de vida (modernizado)

**Input**: Design documents from `/specs/020-emergencia-ciclo-vida/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/emergency-interface.md`, `quickstart.md`

**Tests**: incluidos porque la spec exige SC-001..SC-005 y la constitución exige
el árbitro. Los tests de contrato y de cliente se escriben antes de la
implementación (o como regresión explícita cuando el comportamiento se conserva)
y deben pasar en verde. Los cambios en tests congelados se limitan a los 3 casos
de destrucción de `c07` y al golden master on-chain, ambos amparados por P12.

**Decisiones que amparan los cambios** (constitución, Principio I):

| Cambio | Decisión |
|---|---|
| Conservar la pausa (mutaciones revierten, lecturas vivas, custodia congelada, reversible) | **P11** (acta 2026-11-18; A-34) |
| Retirar `destroy`/`destroyAndSend` (contrato nunca drenable) | **P12** (acta 2026-11-18; A-34 CERRADA) |
| Actualizar los 3 casos de destrucción de `c07` y regenerar el master on-chain | **P12**; regla del `LEEME.md` |
| Aviso global de pausa y deshabilitado de mutaciones (A-47) | plan Fase 9; tratamiento de A-47 |
| Controles "Emergency" visibles por identidad `owner()`, no por rol admin | clarificación 2026-12-07 (Q2/Q4) |

**Sin dependencias nuevas** (Principio IV); se reutilizan `ethers`
(`JsonRpcProvider`), TanStack Query, Hardhat, OpenZeppelin 5 y Vitest.

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias
  pendientes).
- **[Story]**: US1..US3, solo en las fases de historia.
- Todas las tareas incluyen la ruta exacta del fichero, la decisión/FR que las
  ampara y cómo se verifican.

## Path Conventions

- Contrato portado: `blockchain/contracts/` y `blockchain/test/`.
- Cliente nuevo: `client-v2/src/`.
- Árbitro: `test/caracterizacion/contrato/` (solo se tocan `c07` y el master,
  amparados por P12).
- Validación manual: `validacion_manual/020-emergencia-ciclo-vida/`.
- Legado intocable: `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: verificar la rama y preparar el kit de validación.

- [X] T001 Verificar que la rama es `020-emergencia-ciclo-vida`, que
  `.specify/feature.json` apunta a `specs/020-emergencia-ciclo-vida` y que el
  árbol está limpio (`git status`). Verificación: `git branch --show-current`,
  `cat .specify/feature.json`.
- [X] T002 [P] Crear el esqueleto de
  `validacion_manual/020-emergencia-ciclo-vida/` con `README.md` y
  `pruebas-ui.md` (se completan en la fase de pulido). Verificación: los dos
  ficheros existen y no contienen secretos.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: cambio de contrato compartido por todas las historias (P12) y
recompilación del artefacto que consumen el árbitro y el cliente.

**⚠️ CRITICAL**: sin este artefacto recompilado no se puede regenerar el master,
ni verificar el ABI, ni correr el árbitro contra el bytecode nuevo.

- [X] T003 En `blockchain/contracts/Marketplace.sol`, eliminar el `import
  "./Destructible.sol"`, cambiar `contract Marketplace is Ownable, Destructible,
  Pausable` por `contract Marketplace is Ownable, Pausable` y quitar
  `Destructible(msg.sender)` del constructor; eliminar
  `blockchain/contracts/Destructible.sol` (queda sin usos). Conservar
  `pause()`, `unpause()` y `paused()`. FR-006; P12; research R1. Verificación:
  `npm run compile` compila sin errores y `grep -rn Destructible
  blockchain/contracts/` no devuelve usos.
- [X] T004 Ejecutar `cd blockchain && npm run compile` y verificar el artefacto
  `blockchain/artifacts/contracts/Marketplace.sol/Marketplace.json`: contiene
  `pause`, `unpause` y `paused`, y **no** contiene `destroy` ni `destroyAndSend`.
  FR-006; research R2. Verificación: inspección del ABI del artefacto y
  `cd blockchain && npm test` sin regresiones de compilación.

**Checkpoint**: contrato moderno recompilado sin destrucción; las historias
pueden empezar.

---

## Phase 3: User Story 1 — La pausa congela mutaciones y conserva lecturas (P1) 🎯

**Goal**: preservar la semántica exacta de la pausa (P11/RN-50) tras retirar la
herencia `Destructible`: solo el propietario pausa/reanuda; en pausa toda
mutación revierte, las lecturas prosperan y la custodia no se mueve.

**Independent Test**: pausar, comprobar que registro/compra/entrega/retiro/alta
de admin revierten mientras las lecturas responden y el balance queda intacto;
reanudar y comprobar que la operación que falló ahora prospera.

### Tests for US1

- [X] T005 [P] [US1] Crear `blockchain/test/emergencia.test.ts` con la suite de
  pausa: el propietario pausa; con el mercado en pausa revierten
  `registerDataset`, `purchaseDataset`, `passwordUpload`,
  `withdrawTransactionBalance` y `addAdmin`; las lecturas
  (`getWithdrawalPeriod`, `checkAdminStatus`, `getDatasetPrice`,
  `getTransactionBalance`) prosperan; el balance del contrato no cambia; pausar
  desde una cuenta que no es el propietario revierte; `unpause` repara la
  operación fallida; reanudar desde un no-propietario revierte. FR-001..FR-005;
  RN-50; P11; research R8. Verificación: test creado y en verde tras T004
  (regresión del comportamiento conservado).

### Implementation for US1

- [X] T006 [US1] Auditar `blockchain/contracts/Marketplace.sol`: confirmar que
  las 18 funciones de mutación conservan `whenNotPaused`, que los wrappers
  `pause()`/`unpause()` siguen siendo `onlyOwner` y que ninguna lectura quedó
  afectada por la retirada de `Destructible`. FR-001/FR-004/FR-005; RN-50;
  research R1. Verificación: T005 en verde y `cd blockchain && npm test`.

**Checkpoint**: la pausa (P11) queda demostrada sobre el contrato moderno.

---

## Phase 4: User Story 2 — Se retira la destrucción irreversible (P1)

**Goal**: la destrucción ya no existe en contrato, ABI ni árbitro; no hay camino
que drene el balance total ni deje el contrato sin código (A-47 eliminada).

**Independent Test**: inspeccionar el ABI (sin `destroy`/`destroyAndSend`) y
comprobar que llamarlas revierte, que el balance permanece y que el master
on-chain regenerado con P12 coincide byte a byte.

### Tests for US2

- [X] T007 [P] [US2] En `test/caracterizacion/contrato/c07-emergencia.test.js`,
  sustituir los 3 casos de destrucción (`destroyAndSend` desde no-propietario,
  drenaje total y no-ops post-destrucción) por **pruebas de retirada**: llamar a
  `destroy`/`destroyAndSend` revierte (selector inexistente, también para el
  propietario) y el balance/custodia del contrato permanece. Mantener los 5 casos
  de pausa y el total de 8; citar P12 en el comentario del bloque. FR-010;
  SC-001; research R3. Verificación: el grupo `c07` conserva 8 `it` y en verde.
- [X] T008 [P] [US2] Quitar `destroy` y `destroyAndSend` de
  `client-v2/src/lib/marketplace-abi.json`; añadir
  `client-v2/src/lib/marketplace-abi.test.ts` que afirme la ausencia de ambos y
  la presencia de `pause`, `unpause` y `paused`. FR-006; research R2.
  Verificación: `cd client-v2 && npx vitest run src/lib/marketplace-abi.test.ts`
  en verde.
- [X] T009 [P] [US2] Añadir a `blockchain/test/emergencia.test.ts` la suite de
  retirada: el ABI no expone `destroy`/`destroyAndSend`; llamarlas revierte; el
  balance del contrato (custodia) no se puede drenar. FR-006/FR-007; research
  R8. Verificación: `cd blockchain && npx hardhat test test/emergencia.test.ts`
  en verde.

### Implementation for US2

- [X] T010 [US2] Actualizar la congelación del master:
  `test/caracterizacion/contrato/master-contrato/escenario.js` (comentario de
  regeneración y `fechaCongelacion: '2026-12-07'`) y
  `test/caracterizacion/contrato/master-contrato/master-contrato.test.js`
  (aserción de fecha). FR-010; P12; research R3. Verificación: `grep` de la nueva
  fecha en ambos ficheros.
- [X] T011 [US2] Regenerar
  `test/caracterizacion/contrato/master-contrato/master-contrato.json` con
  `node test/caracterizacion/contrato/master-contrato/generar.js` (solo con P12)
  y documentar la regeneración en `test/caracterizacion/contrato/LEEME.md`.
  FR-010; P12; research R3. Depende de T003/T004/T010. Verificación: el master
  declara `2026-12-07` y `master-contrato.test.js` compara byte a byte en verde.
- [X] T012 [US2] Ejecutar el árbitro completo (`npm test` en la raíz = **235**)
  y `cd blockchain && npm test`; comprobar que solo cambian `c07` (3 casos
  sustituidos) y el master, ambos con P12. SC-001/SC-002/SC-003. Verificación:
  235/235 y Hardhat en verde.

**Checkpoint**: el contrato moderno es no destructible y su comportamiento queda
congelado.

---

## Phase 5: User Story 3 — El cliente moderno hace visible la emergencia (P2)

**Goal**: aviso global de pausa (también sin wallet), mutaciones
deshabilitadas/advertidas mientras dure y tarjeta "Emergency" para el propietario
(por `owner()`, no por rol admin).

**Independent Test**: pausar desde `/profile` y comprobar el aviso y el
deshabilitado de mutaciones en todas las páginas; refrescar sin wallet y seguir
viendo el aviso; reanudar y comprobar que desaparece.

### Tests for US3

- [X] T013 [P] [US3] Crear `client-v2/src/lib/read-provider.ts` con
  `new JsonRpcProvider(import.meta.env.VITE_RPC_URL ?? "http://127.0.0.1:8545")`
  y `createReadOnlyContract()` (usa `CONTRACT_ADDRESS`); test
  `client-v2/src/lib/read-provider.test.ts` con `vi.stubEnv` para el RPC por
  defecto y el configurado. FR-008; research R4. Verificación: vitest en verde.
- [X] T014 [P] [US3] Crear `client-v2/src/hooks/usePaused.tsx` con TanStack Query
  (`queryKey ["paused"]`, `staleTime` corto, `refetchInterval` ~15 s y
  `refetchOnWindowFocus`) que lee `paused()` con el proveedor de solo lectura y
  expone `state: "unknown" | "active" | "paused"` (fail-safe en `unknown`); test
  `client-v2/src/hooks/usePaused.test.tsx` (active, paused, error → unknown).
  FR-008; research R5. Verificación: vitest en verde.
- [X] T015 [P] [US3] Crear `client-v2/src/hooks/useEmergency.ts` con mutaciones
  `pause`/`unpause` mediante `createSignedContract(session.signer)`, espera de
  recibo y `invalidateQueries({ queryKey: ["paused"] })`; test
  `client-v2/src/hooks/useEmergency.test.tsx` (éxito, sin sesión de escritura,
  recibo revertido). FR-009; research R7. Verificación: vitest en verde.
- [X] T016 [P] [US3] Crear `client-v2/src/components/emergency/PausedBanner.tsx`
  (aviso `Market paused` cuando `state === "paused"`; aviso de estado no
  confirmado cuando `unknown`; oculto en `active`) y su test
  `PausedBanner.test.tsx`. FR-008; research R6. Textos de interfaz en inglés
  (constitución V). Verificación: vitest en verde.
- [X] T017 [P] [US3] Crear
  `client-v2/src/components/emergency/EmergencyPanel.tsx` (estado actual,
  botones `Pause`/`Unpause` según `canPause`/`canUnpause`, `pending` y errores
  inline) y su test `EmergencyPanel.test.tsx`. FR-009; research R7.
  Verificación: vitest en verde.

### Implementation for US3

- [X] T018 [US3] Montar `<PausedBanner />` junto a `<SessionBanner />` en
  `client-v2/src/App.tsx` (global en todas las rutas) y extender
  `client-v2/src/App.test.tsx` (mockeando `@/hooks/usePaused`) para comprobar que
  el aviso aparece en cualquier ruta con el mercado en pausa y también sin wallet.
  FR-008; research R6. Verificación: `npx vitest run src/App.test.tsx` en verde.
- [X] T019 [US3] En `client-v2/src/pages/Profile.tsx`, renderizar
  `EmergencyPanel` cuando `roles.data.owner` sea verdadero (**independiente** de
  `role === "admin"`); crear `client-v2/src/pages/Profile.test.tsx` con: owner
  no-admin lo ve, admin no-owner no lo ve, vendor/buyer no lo ven. FR-009;
  clarificaciones 2026-12-07 (Q2/Q4); research R7. Verificación: vitest en verde.
- [X] T020 [P] [US3] Defensa en profundidad: en los hooks de mutación
  `usePurchaseDataset`, `useRecovery`, `usePermissions`, `useDeliverKeys`,
  `useOwnerFees`, `useCatalogMutations`, `useWithdrawSale` y
  `useAllowWithdrawal`, rechazar la operación si `usePaused()` no está en
  `active` (fail-safe: `paused` o `unknown`), con mensaje `Market is paused.`;
  extender/crear sus tests mockeando `@/hooks/usePaused`. FR-008; research R6.
  Verificación: vitest de los hooks en verde.
- [X] T021 [P] [US3] En las superficies de mutación, deshabilitar o advertir los
  disparadores con el mercado en pausa (`PurchasePanel`, `DeliverKeysDialog`,
  `BuyerDatasetList`, `SellerSalesList`, `OwnerFeesPanel`, `AdminPanel`,
  `PriceEditor`, `RemoveDatasetDialog`, `PublishDataset` y la solicitud de
  vendedor de `Profile`), mostrando `Market paused`; deshabilitar también si el
  estado es `unknown`. FR-008; research R6. Verificación: tests de componente en
  verde.
- [X] T022 [US3] Ejecutar `cd client-v2 && npm test` y `cd client-v2 && npm run
  build` (tsc + Vite). SC-004. Verificación: Vitest en verde y build limpio.

**Checkpoint**: la emergencia es visible y operable desde el cliente moderno sin
percibirse como éxito silencioso (A-47).

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: validación manual, documentación, revisión constitucional y
verificación final. Sin commits automáticos.

- [X] T023 [P] Completar `validacion_manual/020-emergencia-ciclo-vida/README.md`
  con prerrequisitos, comandos (compilar/desplegar, árbitro, cliente), variables
  `VITE_CONTRACT_ADDRESS`/`VITE_CHAIN_ID`/`VITE_RPC_URL` y escenarios manuales.
- [X] T024 [P] Completar
  `validacion_manual/020-emergencia-ciclo-vida/pruebas-ui.md` con T1–T10 de
  `quickstart.md` §6 (tarjeta Emergency, aviso global, solo lectura,
  deshabilitado de mutaciones, retirada de destroy); registrar fecha y ejecutor.
- [X] T025 [P] Añadir la fila de `020-emergencia-ciclo-vida` en
  `validacion_manual/README.md` (fecha, validaciones y resultado).
- [X] T026 Ejecutar la verificación completa:
  - `npm test` en la raíz = **235/235** en verde.
  - `cd blockchain && npm test` en verde.
  - `cd client-v2 && npm test` (Vitest) en verde.
  - `cd client-v2 && npm run build` (tsc + Vite) limpio.
  - `git diff --check` sin errores.
  - `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
    server.js secret.js` vacío.
  - `git diff -- test/caracterizacion/` limitado a `c07` y al master (P12).
  Cualquier test `CONGELA` en rojo sin decisión que lo ampare ⇒ revertir.
- [X] T027 [P] Redactar
  `specs/020-emergencia-ciclo-vida/revision-cumplimiento-constitucional.md`
  citando P11/P12 (acta 2026-11-18; A-34) y A-47, confirmando legado intacto, sin
  dependencias nuevas, sin secretos y con el árbitro en 235/235.
- [X] T028 Preparar (sin ejecutar) el mensaje de commit en español que cite
  P11/P12 (A-34), A-47 y la regeneración del master on-chain. **No se crea ningún
  commit** sin confirmación explícita del usuario.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)**: sin dependencias.
- **Foundational (Fase 2)**: depende de Setup; BLOQUEA todas las historias
  (contrato recompilado).
- **US1 (P1)**: depende de Foundational; pausa preservada.
- **US2 (P1)**: depende de Foundational; retirada y congelación del master.
- **US3 (P2)**: depende de Foundational (ABI) y de US1 para el estado de pausa
  real; UI de emergencia.
- **Polish (Fase 6)**: depende de todas las historias.

### Critical Path

1. T001 → T002.
2. T003 → T004.
3. T005 → T006 (US1).
4. T007/T008/T009 en paralelo → T010 → T011 → T012 (US2).
5. T013/T014/T015/T016/T017 en paralelo → T018/T019 → T020/T021 → T022 (US3).
6. T023-T025 → T026; T027 en paralelo; T028 al final sin ejecutar.

### Parallel Opportunities

- Setup: T002.
- Foundational: T003 y T004 secuenciales (editar y compilar).
- US1: T005; T006 tras T005.
- US2: T007, T008 y T009 en paralelo (ficheros distintos); T010 → T011; T012 al
  final.
- US3: T013, T014, T015, T016 y T017 en paralelo (ficheros distintos);
  T018/T019 tras ellos; T020/T021 en paralelo; T022 al final.
- Polish: T023, T024, T025 y T027 en paralelo; T026 y T028 al final.

### Within Each User Story

- Tests primero (o regresión explícita del comportamiento conservado).
- Hooks/utilidades antes de componentes.
- Una verificación por historia antes de pasar a la siguiente.

---

## Parallel Example: User Story 3

```bash
# Utilidades y hooks en paralelo (ficheros distintos):
Task: "read-provider.ts + test"
Task: "usePaused.tsx + test"
Task: "useEmergency.ts + test"

# Componentes de emergencia en paralelo:
Task: "PausedBanner.tsx + test"
Task: "EmergencyPanel.tsx + test"
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2)

1. Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. Completar US1 (pausa preservada) y US2 (retirada + master).
3. **PARAR y VALIDAR**: árbitro **235/235**, `c07` = 8, master regenerado con
   P12, contrato sin `destroy`/`destroyAndSend`.
4. Este es el **MVP de emergencia** (contrato seguro y congelado).

### Incremental Delivery

1. Setup + Foundational → contrato recompilado sin destrucción.
2. US1 → pausa preservada → validar.
3. US2 → retirada y congelación (master) → validar (MVP de contrato).
4. US3 → aviso y controles en el cliente → validar.
5. Polish → validación manual, revisión constitucional y verificación final.

---

## Notes

- [P] = ficheros distintos, sin dependencias pendientes.
- No se toca el legado (`client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`).
- Los únicos cambios en tests congelados son los 3 casos de destrucción de `c07`
  y el golden master on-chain, amparados por P12 (citada en el commit).
- Sin dependencias nuevas; se reutilizan `ethers`, TanStack Query, Hardhat y
  Vitest.
- La pausa congela mutaciones pero no lecturas; la custodia no se mueve (RN-50).
- El contrato moderno no es destructible ni drenable (P12; A-47 eliminada).
- No se crea ningún commit automáticamente; T028 solo prepara el mensaje.
