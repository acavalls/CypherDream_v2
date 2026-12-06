# Tasks: Entrega de claves, autorización y recuperación (modernizado)

**Input**: Design documents from `/specs/018-entrega-claves-recuperacion/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/delivery-format.md`, `quickstart.md`

**Tests**: incluidos porque la spec exige SC-001..SC-006 y la constitución exige
el árbitro. Los tests de cada historia se escriben antes de la implementación y
deben fallar primero. No se modifica ningún test congelado ni fichero del legado.

**Alcance de esta entrega**: se implementa el comportamiento ACTUAL del dominio
(`c04`/`c06`) más A-14, A-27 y A-19. P2/P2b, la apelación humana y A-01 quedan
en evolución (enmienda 2026-12-06) y NO se implementan.

**Decisiones que amparan los cambios** (constitución, Principio I):

| Cambio | Decisión |
|---|---|
| Entrega ECIES autoconsistente (sin `eth-ecies`) | clarificación 2026-12-06 + P25/corte |
| Clave privada del comprador en memoria y borrada | clarificación 2026-12-06 |
| Vendedor reintroduce IV+clave; no se persisten (A-14) | A-14/P14 + decisión 2026-12-06 |
| Modal único de clave privada (A-27) | A-27 + decisión 2026-12-06 |
| Descarga real también en cerradas (A-19) | A-19 + decisión 2026-12-06 |
| Streaming a disco con `native-file-system-adapter` + SW | stack §9 + decisión 2026-12-06 |
| P2/P2b/A-01 fuera de la modernización | enmienda 2026-12-06 |

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias
  pendientes).
- **[Story]**: US1..US5, solo en las fases de historia.
- Todas las tareas incluyen la ruta exacta del fichero, la decisión/FR que las
  ampara y cómo se verifican.

## Path Conventions

- Cliente: `client-v2/src/`.
- Service Worker y estáticos: `client-v2/public/`.
- Configuración del cliente: `client-v2/vite.config.ts`, `client-v2/package.json`.
- Árbitro: `test/caracterizacion/` (solo lectura; no se toca).
- Validación manual: `validacion_manual/018-entrega-claves-recuperacion/`.
- Legado intocable: `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: dependencia aprobada, kit de validación y verificación de entorno.

- [X] T001 Verificar que la rama es `018-entrega-claves-recuperacion`, que
  `.specify/feature.json` apunta a `specs/018-entrega-claves-recuperacion` y que
  el árbol está limpio (`git status`). Verificación: `git branch --show-current`,
  `cat .specify/feature.json`.
- [X] T002 [P] Añadir `native-file-system-adapter` a `client-v2/package.json` y
  actualizar `client-v2/package-lock.json` con `npm install` (justificación:
  stack §9 y decisión 2026-12-06). No añadir ninguna otra dependencia; no tocar
  `package.json` de la raíz ni `client/package.json`. Verificación:
  `cd client-v2 && npm ls native-file-system-adapter` y
  `git diff -- client/package.json package.json` vacío.
- [X] T003 [P] Crear el esqueleto de
  `validacion_manual/018-entrega-claves-recuperacion/` con `README.md` y
  `pruebas-ui.md` (se completan en la fase de pulido). Verificación: los dos
  ficheros existen y no contienen secretos.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: cripto ECIES y configuración de red compartidas por US1 (entrega) y
US4 (descifrado en descarga).

**⚠️ CRITICAL**: bloquea US1 y US4.

- [X] T004 [P] Crear `client-v2/src/lib/delivery-crypto.test.ts` (test primero)
  para `encryptToPublicKey`/`decryptWithPrivateKey`: roundtrip, vectores fijos,
  clave privada equivocada y byte manipulado fallan, versión desconocida y
  longitudes inválidas rechazadas (FR-005; `contracts/delivery-format.md`;
  clarificación 2026-12-06). Usar `// @vitest-environment node` para
  `crypto.subtle`. Debe fallar antes de implementar. Verificación:
  `cd client-v2 && npx vitest run src/lib/delivery-crypto.test.ts` en rojo.
- [X] T005 Implementar `client-v2/src/lib/delivery-crypto.ts` con el sobre
  `v1 || ephemeralPub(65) || iv(12) || ct||tag` en base64: clave efímera
  secp256k1 con `SigningKey`, `computeSharedSecret`, HKDF-SHA256 (info fijo),
  AES-256-GCM (`tagLength:128`); `encryptToPublicKey` y
  `decryptWithPrivateKey` (depende de T004; FR-005;
  `contracts/delivery-format.md` §2-§5). Verificación: T004 en verde.
- [X] T006 [P] Añadir `client-v2/src/lib/delivery-config.ts` con los timeouts de
  entrega y lectura (`DELIVER_TIMEOUT_MS`, `READ_TIMEOUT_MS`), reutilizando
  `withTimeout` y `visibleErrorMessage` de `dataset-config.ts`, para que toda
  operación de red falle en tiempo finito con mensaje visible (A-17 reutilizado;
  FR-005/FR-015). Verificación: `npx tsc -b` sin errores.

**Checkpoint**: ECIES y configuración de red listos; las historias pueden
empezar.

---

## Phase 3: User Story 1 — El vendedor entrega las claves una sola vez (P1) 🎯

**Goal**: el vendedor reintroduce IV+clave, se cifran a la clave pública del
comprador y se suben con `passwordUpload`; entrega única; reloj al bloque de la
entrega.

**Independent Test**: entregar IV+clave y comprobar que quedan registradas;
reintentar y comprobar el rechazo; entregar sin clave pública registrada y
comprobar el aviso de UI; verificar `c04-entrega` (10 tests).

### Tests for US1

- [X] T007 [P] [US1] Crear `client-v2/src/hooks/useDeliverKeys.test.tsx`:
  cifra IV y clave y llama a `passwordUpload(buyer, id, encIV, encKey)`;
  deshabilita la segunda entrega; aviso si `getPublicKey` está vacía; error de
  contrato visible (FR-001/FR-003/FR-005; c04 RN-22/RN-24). Verificación: test en
  rojo.

### Implementation for US1

- [X] T008 [US1] Implementar `client-v2/src/hooks/useDeliverKeys.ts`: recibe
  IV+clave (hex), normaliza bytes, cifra con `encryptToPublicKey`, lee
  `getPublicKey(buyer)` y llama a `passwordUpload` (depende de T005, T007;
  FR-001/FR-003/FR-005). Verificación: T007 en verde.
- [X] T009 [P] [US1] Crear
  `client-v2/src/components/catalog/DeliverKeysDialog.test.tsx`: campos IV y
  clave obligatorios, aviso de clave pública ausente, estado de envío y error
  visible; textos de interfaz en inglés (FR-014; constitución V). Verificación:
  test en rojo.
- [X] T010 [US1] Crear
  `client-v2/src/components/catalog/DeliverKeysDialog.tsx`: formulario de
  entrega (IV+clave re-introducidas), botón *Deliver keys*, estados y errores;
  no persiste secretos (depende de T008; A-14; FR-014). Verificación: T009 en
  verde.
- [X] T011 [US1] Integrar el diálogo en la vista de ventas del vendedor
  (`client-v2/src/components/catalog/SellerSalesList.tsx`) con el botón *Deliver
  keys* en ventas con compra pagada y sin entrega. Verificación: `npx tsc -b`.
- [X] T012 [US1] Ejecutar `cd client-v2 && npx vitest run
  src/hooks/useDeliverKeys.test.tsx src/components/catalog/DeliverKeysDialog.test.tsx`
  y comprobar entrega única y guard de clave pública. Verificación: tests verdes.

**Checkpoint**: US1 demostrable de forma independiente.

---

## Phase 4: User Story 2 — El comprador autoriza el cobro (P1)

**Goal**: `allowWithdrawal` tras la entrega, irreversible e idempotente.

**Independent Test**: autorizar tras la entrega (prospera), repetir (prospera),
autorizar antes de la entrega (revierte).

### Tests for US2

- [X] T013 [P] [US2] Crear `client-v2/src/hooks/useAllowWithdrawal.test.tsx`:
  exige entrega, idempotente, errores visibles (FR-006; c04 RN-27/A-46).
  Verificación: test en rojo.

### Implementation for US2

- [X] T014 [US2] Implementar `client-v2/src/hooks/useAllowWithdrawal.ts`:
  `allowWithdrawal(id)` con estado de envío y error visible (depende de T013;
  FR-006). Verificación: T013 en verde.
- [X] T015 [US2] Integrar el botón *Allow withdrawal* en la vista del comprador
  (`client-v2/src/components/catalog/BuyerDatasetList.tsx`) para compras con
  entrega y sin autorización. Verificación: `npx tsc -b`.
- [X] T016 [US2] Ejecutar `cd client-v2 && npx vitest run
  src/hooks/useAllowWithdrawal.test.tsx`. Verificación: test verde.

**Checkpoint**: US1 y US2 funcionan de forma independiente.

---

## Phase 5: User Story 3 — La recuperación del comprador (P1)

**Goal**: recuperar el 100 % con frontera inclusiva vigente, sin entrega, solo el
comprador; deshace la compra.

**Independent Test**: un segundo antes del límite revierte; en el segundo exacto
recupera; solo el comprador; con entrega es imposible.

### Tests for US3

- [X] T017 [P] [US3] Crear `client-v2/src/hooks/useRecovery.test.tsx`:
  elegibilidad (sin entrega + plazo inclusivo), solo comprador, error visible;
  consume `useWithdrawalCountdown`/`useChainClock` sin duplicar la frontera
  (FR-007/FR-010; c06 RN-34/RN-35). Verificación: test en rojo.

### Implementation for US3

- [X] T018 [US3] Implementar `client-v2/src/hooks/useRecovery.ts`:
  `recoverTransactionBalance(owner, id)` con elegibilidad derivada y estado de
  envío (depende de T017; FR-007/FR-010). Verificación: T017 en verde.
- [X] T019 [US3] Integrar el botón *Recover funds* y la cuenta atrás en la vista
  del comprador (`BuyerDatasetList.tsx`), reutilizando
  `useWithdrawalCountdown`/`useChainClock` (S-08). Verificación: `npx tsc -b`.
- [X] T020 [US3] Ejecutar `cd client-v2 && npx vitest run
  src/hooks/useRecovery.test.tsx`. Verificación: test verde.

**Checkpoint**: las tres historias P1 demostrables de forma independiente (MVP).

---

## Phase 6: User Story 4 — El comprador descarga y descifra el dataset real (P2)

**Goal**: leer manifiesto y partes de Kubo, descifrar por partes y escribir a
disco en streaming; funciona en activas y cerradas (A-19); clave privada efímera.

**Independent Test**: con una entrega válida, descargar y descifrar un dataset y
compararlo byte a byte; repetir desde una operación cerrada; comprobar aviso si
el sink cae a memoria.

### Tests for US4

- [X] T021 [P] [US4] Crear `client-v2/src/lib/download-clients.test.ts` con
  `vi.mock` de `kubo-rpc-client`: `KuboClient.listDirectory` (`ls`) y
  `readFile` (`cat`) con `AbortSignal`, una parte en vuelo (FR-015; research §2).
  Verificación: test en rojo.
- [X] T022 [P] [US4] Crear `client-v2/src/lib/download-sink.test.ts`:
  `showSaveFilePicker` simulado, orden de métodos
  `['native','sw-transferable-stream','sw-message-channel','constructing-blob']`,
  detección de método y aviso de fallback en memoria (FR-015; research §4).
  Verificación: test en rojo.
- [X] T023 [P] [US4] Crear `client-v2/src/lib/dataset-download.test.ts` (caso
  feliz + reuso): `datasetId`→CIDv0, `manifest` validado, `cat` por parte,
  `decryptPart` (S-07) correcto byte a byte, una parte en vuelo (FR-012/FR-015;
  A-19). Verificación: test en rojo.

### Implementation for US4

- [X] T024 [US4] Ampliar `client-v2/src/lib/kubo-client.ts` con
  `listDirectory(cid)` (`ls`) y `readFile(cid, name)` (`cat`) vía
  `kubo-rpc-client` sobre `/kubo`, con `withTimeout` (depende de T021; FR-015).
  Verificación: T021 en verde.
- [X] T025 [US4] Implementar `client-v2/src/lib/download-sink.ts` con
  `showSaveFilePicker` de `native-file-system-adapter` y la detección de método
  efectivo + aviso de fallback (depende de T022; FR-015; research §4).
  Verificación: T022 en verde.
- [X] T026 [US4] Implementar `client-v2/src/lib/dataset-download.ts`: `datasetId`
  → CIDv0 (`bytes32ToBase58`), `validateManifest`, bucle `cat`→`decryptPart`→
  `sink.write`, cierre y limpieza de clave/IV (depende de T023/T024/T025;
  FR-012/FR-015; A-19). Verificación: T023 en verde.
- [X] T027 [US4] Crear `client-v2/public/sw.js` (Service Worker de streaming a
  disco, adaptado del ejemplo de `native-file-system-adapter`) y registrarlo con
  `client-v2/src/lib/service-worker.ts` desde `client-v2/src/main.tsx` (scope
  `/`; HTTPS en producción) (FR-015). Verificación: `npx tsc -b` y registro
  visible en el navegador.
- [X] T028 [P] [US4] Crear `client-v2/src/hooks/useBuyerDownload.test.tsx`:
  descarga de activas y cerradas, clave privada en memoria y borrada, aviso de
  fallback (FR-012/FR-015; A-19). Verificación: test en rojo.
- [X] T029 [US4] Implementar `client-v2/src/hooks/useBuyerDownload.ts`: orquesta
  `dataset-download` con estado/progreso y gestiona la clave privada efímera
  (depende de T028; FR-012/FR-015). Verificación: T028 en verde.
- [X] T030 [US4] Crear
  `client-v2/src/components/catalog/BuyerDownloadDialog.tsx` e integrarlo en la
  vista del comprador (`BuyerDatasetList.tsx`), usando el modal único de clave
  privada (T031/T033) y cubriendo operaciones activas y cerradas (A-19).
  Verificación: `npx tsc -b`.
- [X] T031 [US4] Ejecutar `cd client-v2 && npx vitest run
  src/lib/download-clients.test.ts src/lib/download-sink.test.ts
  src/lib/dataset-download.test.ts src/hooks/useBuyerDownload.test.tsx`.
  Verificación: tests verdes.

**Checkpoint**: descarga y descifrado reales con memoria acotada, también en
cerradas.

---

## Phase 7: User Story 5 — Modal único de clave privada y trato de claves (P3)

**Goal**: un único modal de clave privada (A-27) y claves/IV nunca en claro a
terceros ni persistidas (A-14).

**Independent Test**: comprobar que solo existe un modal con una condición;
auditar que no se persisten ni se muestran en claro.

### Tests for US5

- [X] T032 [P] [US5] Crear
  `client-v2/src/components/catalog/PrivateKeyModal.test.tsx`: un único modal,
  una condición, la clave privada no se persiste ni aparece en logs (FR-013/
  FR-014; A-27/A-14). Verificación: test en rojo.

### Implementation for US5

- [X] T033 [US5] Crear
  `client-v2/src/components/catalog/PrivateKeyModal.tsx` (modal único) y usarlo
  desde `BuyerDownloadDialog.tsx`, eliminando cualquier duplicación de
  condiciones (depende de T032; A-27; FR-013). Verificación: T032 en verde.
- [X] T034 [US5] Auditar `client-v2/src` para asegurar que la clave y la IV no se
  muestran en claro a terceros ni se persisten (localStorage/IndexedDB/logs), y
  que la clave privada se borra tras descifrar (A-14; FR-014). Verificación:
  `npx tsc -b` y revisión.

**Checkpoint**: A-27 y A-14 cumplidos.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: validación manual (2 GB + memoria), documentación, revisión
constitucional y verificación final. Sin commits automáticos.

- [X] T035 [P] Completar `validacion_manual/018-entrega-claves-recuperacion/README.md`
  con prerrequisitos, comandos, sondas de Kubo/Cluster, registro de la dependencia
  aprobada y los escenarios manuales.
- [X] T036 [P] Completar
  `validacion_manual/018-entrega-claves-recuperacion/pruebas-ui.md` con:
  entrega, autorización, recuperación, descarga de activa y cerrada (A-19),
  fallback de sink, y **descarga de 2 GB con memoria acotada**; registrar fecha y
  ejecutor.
- [X] T037 [P] Añadir la fila de `018-entrega-claves-recuperacion` en
  `validacion_manual/README.md` (fecha, validaciones y resultado).
- [X] T038 Ejecutar la verificación completa:
  - `npm test` en la raíz = **235/235** en verde, sin modificar tests congelados.
  - `cd client-v2 && npm test` (Vitest) en verde.
  - `cd client-v2 && npx tsc -b` limpio.
  - `git diff --check` sin errores.
  - `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
    server.js secret.js` vacío.
  - `git diff -- test/caracterizacion/` vacío.
  Cualquier test `CONGELA` en rojo sin decisión que lo ampare ⇒ revertir.
- [X] T039 [P] Redactar
  `specs/018-entrega-claves-recuperacion/revision-cumplimiento-constitucional.md`
  citando A-14/A-19/A-27, la enmienda 2026-12-06, las clarificaciones y stack §9;
  confirmar legado intacto, P2/P2b/A-01 fuera y ausencia de secretos en claro.
- [X] T040 Preparar (sin ejecutar) el mensaje de commit en español que cite
  A-14/A-19/A-27, la enmienda 2026-12-06, las clarificaciones y stack §9, dejando
  claro que el legado y los tests congelados no cambian. **No se crea ningún
  commit** sin confirmación explícita del usuario.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)**: sin dependencias.
- **Foundational (Fase 2)**: depende de Setup; BLOQUEA US1 y US4 (cripto ECIES).
- **US1 (P1)**: depende de Foundational; MVP de entrega.
- **US2 (P1)**: depende de Foundational (contrato); puede ir en paralelo con US1.
- **US3 (P1)**: depende de Foundational y de la cuenta atrás de S-08.
- **US4 (P2)**: depende de Foundational (ECIES), de la lectura de Kubo y del sink;
  reutiliza S-07 (`decryptPart`, `validateManifest`) y S-03 (clave pública).
- **US5 (P3)**: depende de US4 (modal usado en la descarga).
- **Polish (Fase 8)**: depende de todas las historias; T038 es la verificación
  final y T040 no se ejecuta sin confirmación.

### Critical Path

1. T001-T003 → T004 → T005 → T006.
2. T007 → T008 → T009/T010 → T011 → T012 (US1).
3. T013 → T014 → T015 → T016 (US2).
4. T017 → T018 → T019 → T020 (US3).
5. T021/T022/T023 → T024/T025 → T026 → T027 → T028 → T029 → T030 → T031 (US4).
6. T032 → T033 → T034 (US5).
7. T035-T037 → T038; T039 en paralelo; T040 al final sin ejecutar.

### Parallel Opportunities

- Setup: T002 y T003 en paralelo.
- Foundational: T004 y T006 en paralelo; T005 tras T004.
- US1: T007 primero; T009 en paralelo con T008 (fichero distinto).
- US2/US3: independientes entre sí.
- US4: T021/T022/T023 en paralelo (tests distintos); T024/T025 en paralelo;
  T026 tras ambos; T028 tras T027.
- Polish: T035, T036, T037 y T039 en paralelo; T038 y T040 al final.

### Within Each User Story

- Tests primero y en rojo antes de implementar.
- Utilidades puras antes de orquestación.
- Hooks antes de UI.
- Implementación antes de integración.
- Verificación de la historia antes de pasar a la siguiente prioridad.

---

## Parallel Example: User Story 4

```bash
# Tests de US4 en paralelo (ficheros distintos):
Task: "download-clients.test.ts (ls/cat)"
Task: "download-sink.test.ts (native-file-system-adapter)"
Task: "dataset-download.test.ts (descarga+descifrado con mocks)"

# Implementación en paralelo (ficheros distintos):
Task: "Ampliar kubo-client.ts con listDirectory/readFile"
Task: "Implementar download-sink.ts"
```

---

## Implementation Strategy

### MVP First (las tres historias P1)

1. Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. Completar US1 (entrega), US2 (autorización) y US3 (recuperación).
3. **PARAR y VALIDAR**: `c04`/`c06` siguen en verde; entrega única, autorización
   idempotente y recuperación inclusiva demostrables sin descarga.
4. Este es el **MVP de custodia**: el dinero se mueve como hoy.

El **incremento de punta a punta** añade US4 (descarga+descifrado real, A-19) y
US5 (modal único A-27 y A-14), completando la entrega física al comprador.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 → entrega → validar.
3. US2 → autorización → validar.
4. US3 → recuperación → validar (MVP P1).
5. US4 → descarga+descifrado → validar (2 GB + memoria).
6. US5 → modal único y trato de claves → validar.
7. Polish → validación manual, revisión constitucional y verificación final.

---

## Notes

- [P] = ficheros distintos, sin dependencias pendientes.
- Los tests de cada historia deben fallar antes de la implementación.
- No se toca el legado (`client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`).
- No se modifican tests congelados (`test/caracterizacion/`); el árbitro sigue
  235/235.
- La clave, la IV y la clave privada no se persisten en claro; la clave privada
  se borra tras descifrar.
- P2/P2b, apelación humana y A-01 quedan fuera (evolución; enmienda 2026-12-06).
- No se crea ningún commit automáticamente; T040 solo prepara el mensaje.
- La validación de descarga de esta fase es de 2 GB con memoria acotada; otros
  tamaños y navegadores quedan para la revisión de evolución.
