# Tasks: Catálogo: publicación, precio y baja (modernizado)

**Input**: Design documents from `/specs/014-catalogo-publicacion-precio/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/`

**Tests**: incluidos porque la spec exige SC-001/SC-008 y la constitución
exige el árbitro y la equivalencia. Los tests de cada historia se escriben
antes de la implementación y deben fallar primero.

**Organization**: tareas agrupadas por historia de usuario para permitir
implementación y prueba independientes.

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin
  dependencias pendientes).
- **[Story]**: US1..US6, solo en las fases de historia.
- Todas las tareas incluyen la ruta exacta del fichero.

## Path Conventions

- Contrato: `blockchain/contracts/`, `blockchain/test/`.
- Árbitro: `test/caracterizacion/contrato/`.
- Cliente: `client-v2/src/`.
- API: `catalog-api/`.
- Validación manual: `validacion_manual/014-catalogo-publicacion-precio/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: preparar el paquete de API, el proxy y el esqueleto de
validación. La rama `014-catalogo-publicacion-precio` y los artefactos de
spec/plan ya existen.

- [x] T001 Verificar que la rama es `014-catalogo-publicacion-precio`, que
  el árbol está limpio y que `.specify/feature.json` apunta a
  `specs/014-catalogo-publicacion-precio` (evidencia en el commit).
- [x] T002 Crear `catalog-api/package.json` con `"type": "module"`,
  dependencias `pg` y `ethers`, y scripts `start`, `migrate`, `test`
  (`node --test`) en `catalog-api/package.json`.
- [x] T003 [P] Crear el esqueleto `catalog-api/src/config.js` con
  `DATABASE_URL`, `CATALOG_API_PORT`, `RPC_URL`, `MARKETPLACE_ADDRESS` y
  `CHAIN_ID`, sin secretos versionados.
- [x] T004 [P] Añadir el proxy `/catalog-api` → `http://127.0.0.1:3002` en
  `client-v2/vite.config.ts`, conservando `Cache-Control: no-store`.
- [x] T005 [P] Crear `validacion_manual/014-catalogo-publicacion-precio/`
  con `README.md`, `onchain-validation.cjs` y `api-validation.cjs` vacíos
  (se completan en la fase de pulido).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: contrato, migración, API base y utilidades exactas del
cliente. Ninguna historia puede cerrarse sin esto.

**⚠️ CRITICAL**: no empezar las historias hasta completar esta fase.

### Contrato

- [x] T006 Añadir a `blockchain/contracts/Marketplace.sol` el estado
  `datasetOwner`, `datasetActive`, `datasetOpenPurchases`,
  `datasetsByOwnerHistory` y `datasetKnownByOwner`, y los getters
  `getDatasetOwner`, `isDatasetActive`, `getDatasetOpenPurchases`,
  `getOwnerDatasetsHistory` y `getOwnerDatasetsHistoryCount`.
- [x] T007 Modificar `registerDataset` en
  `blockchain/contracts/Marketplace.sol`: unicidad global P8, propiedad
  permanente del primer registrante, republicación solo por el mismo
  owner, alta en historial sin duplicados y evento `DatasetRegistered`.
- [x] T008 Modificar `removeDataset` y `updateDatasetPrice` en
  `blockchain/contracts/Marketplace.sol`: baja con
  `datasetOpenPurchases == 0` (P10), marca de inactividad, borrado de
  `datasetById`, conservación de owner/historial, y precio solo si está
  activo (P6).
- [x] T009 Modificar `purchaseDataset`, `withdrawTransactionBalance` y
  `recoverTransactionBalance` en `blockchain/contracts/Marketplace.sol`:
  `require(datasetActive[id])` (P6/A-03), incremento al comprar y
  decremento solo si `balances > 0` al cerrar.
- [x] T010 Compilar con `npm run compile` en `blockchain/` y actualizar
  `client-v2/src/lib/marketplace-abi.json` con el ABI resultante.
- [x] T011 [P] Añadir `blockchain/test/catalogo.test.ts` con el arnés
  Hardhat/ethers y un caso mínimo de publicación/lectura para validar el
  toolchain.

### Índice y API

- [x] T012 Crear `catalog-api/migrations/001_init.sql` con las tablas
  `datasets` y `catalog_events` y los índices de `data-model.md`.
- [x] T013 [P] Implementar `catalog-api/src/canonical.js`: cadena canónica
  EIP-191, `stableStringify`, `metadataHash` con `keccak256` y
  verificación de firma con `ethers.verifyMessage`.
- [x] T014 [P] Implementar `catalog-api/src/verify.js`: lectura del recibo
  por `txHash`, comprobación de `status`, `tx.from`, `blockNumber`,
  `transactionIndex`, `logIndex` y evento (`DatasetRegistered`,
  `PriceUpdated`, `DatasetRemoved`).
- [x] T015 [P] Implementar `catalog-api/src/db.js` con `pg.Pool` y
  `catalog-api/src/events.js` con la transacción idempotente, el orden
  `(block, log)` y la actualización separada de estado/metadatos.
- [x] T016 Implementar `catalog-api/src/server.js` con `node:http`:
  `POST /catalog-api/events`, `GET /catalog-api/datasets/:id` y
  `GET /catalog-api/health`; body máximo 64 KB; bind a `127.0.0.1`.
- [x] T017 [P] Implementar `catalog-api/src/migrate.js` para aplicar
  `001_init.sql` de forma idempotente.
- [x] T018 [P] Crear `catalog-api/test/catalog-api.test.js` con
  `node --test`: migración, health, upsert idempotente, orden, firma
  inválida y `503` sin RPC; saltar con aviso si no hay PostgreSQL.

### Cliente: utilidades exactas

- [x] T019 [P] Implementar `client-v2/src/lib/price.ts` con
  `parseEthToWei`/`formatWeiToEth` usando `parseUnits`/`formatUnits` y las
  validaciones de `data-model.md`; añadir `price.test.ts`.
- [x] T020 [P] Implementar `client-v2/src/lib/identifier.ts` con
  `normalizeDatasetId` (`0x` + 64 hex, no cero, minúsculas); añadir
  `identifier.test.ts`.
- [x] T021 [P] Implementar `client-v2/src/lib/catalog-metadata.ts` con el
  esquema genómica/imagen, la tabla de códigos estándar y
  `validateMetadata`; añadir `catalog-metadata.test.ts`.
- [x] T022 [P] Implementar `client-v2/src/lib/catalog-events.ts` con el
  tipo `CatalogEvent`, `stableStringify`, `metadataHash`, la cadena
  canónica y la firma EIP-191; añadir `catalog-events.test.ts`.
- [x] T023 [P] Implementar `client-v2/src/lib/outbox.ts` con la cola
  versionada en `localStorage`, estados `draft/sent/confirmed/failed`,
  backoff y lock; añadir `outbox.test.ts`.
- [x] T024 [P] Implementar `client-v2/src/lib/catalog-api.ts` con `fetch`
  a `/catalog-api` y manejo de `200/4xx/503`; añadir
  `catalog-api.test.ts` con `vi.stubGlobal("fetch")`.

**Checkpoint**: contrato compilado, API base arrancable, migración aplicada
y utilidades exactas con tests. Las historias pueden empezar.

---

## Phase 3: User Story 1 — Publicar con metadatos estándar y precio exacto (P1) 🎯 MVP

**Goal**: un vendedor aprobado publica un dataset con id válido, precio
exacto y metadatos estándar; la cadena y el índice quedan activos.

**Independent Test**: publicar `0.07` ETH con metadatos de genómica y
comprobar `70000000000000000` wei en cadena, `active: true` en el índice y
el dataset en «My datasets»; repetir con precio vacío, 19 decimales e id
inválido.

### Tests for US1

- [x] T025 [P] [US1] Añadir a `blockchain/test/catalogo.test.ts` el caso
  de publicación con precio y metadatos, y la lectura de `getDatasetPrice`,
  `getDatasetOwner` e `isDatasetActive`.
- [x] T026 [P] [US1] Añadir a `client-v2/src/components/catalog/PublishDatasetForm.test.tsx`
  los casos de precio válido, precio vacío, 19 decimales e id inválido
  (A-23/A-42).
- [x] T027 [P] [US1] Añadir a `catalog-api/test/catalog-api.test.js` el
  caso `PUBLISHED` con metadatos y su lectura por `GET /datasets/:id`.

### Implementation for US1

- [x] T028 [US1] Implementar `client-v2/src/hooks/useCatalogMutations.ts`
  con `publish({id, price, metadata})`: validar, crear draft en el outbox,
  enviar `registerDataset`, marcar sent, esperar recibo, firmar evento y
  sincronizar.
- [x] T029 [US1] Implementar
  `client-v2/src/components/catalog/PublishDatasetForm.tsx` con campos
  Dataset ID, Price (ETH), Type (Genomics/Imaging), campos dinámicos y
  mensajes de error en inglés.
- [x] T030 [US1] Implementar `client-v2/src/pages/PublishDataset.tsx` con
  role gating de vendedor, el formulario y el estado de la operación.
- [x] T031 [US1] Añadir la ruta `/vendor/publish` en
  `client-v2/src/App.tsx` y el enlace en `VendorView` de
  `client-v2/src/pages/Profile.tsx`.
- [x] T032 [US1] Conectar la firma de metadatos y el POST del evento en
  `useCatalogMutations` + `useOutboxSync` (borrador de la fase US5), con
  estados `Synced`/`Pending index`.

**Checkpoint**: US1 funciona de forma independiente con un solo vendedor.

---

## Phase 4: User Story 2 — Unicidad global y vida del identificador tras la baja (P1)

**Goal**: solo el primer registrante puede vender el id; tras la baja
conserva la propiedad y puede republicar; otro vendedor nunca puede.

**Independent Test**: A registra; B revierte; A retira; B revierte; A
republica; B sigue revirtiendo.

### Tests for US2

- [x] T033 [P] [US2] Añadir a `blockchain/test/catalogo.test.ts` los casos
  de colisión (B revierte), baja y republicación por A, y bloqueo
  permanente de B.
- [x] T034 [P] [US2] Actualizar `test/caracterizacion/contrato/c02-catalogo.test.js`
  RN-08/A-09: el segundo vendedor ahora revierte (P8), citando la decisión
  en el título/commit.
- [x] T035 [P] [US2] Añadir a `test/caracterizacion/contrato/c02-catalogo.test.js`
  los casos de propiedad permanente y republicación por el primer
  vendedor (decisión 2026-12-05, amparada por P8).
- [x] T036 [P] [US2] Revisar `test/caracterizacion/contrato/master-contrato/escenario.js`;
  si incluye colisión o baja, regenerar `master-contrato.json` con
  `node generar.js` citando P6/P8/P10/P25.

### Implementation for US2

- [x] T037 [US2] Completar en `client-v2/src/hooks/useCatalogMutations.ts`
  la operación `republish({id, price, metadata})` usando `registerDataset`
  sobre un id retirado.
- [x] T038 [US2] Añadir a `client-v2/src/pages/MyDatasets.tsx` y
  `SellerDatasetList.tsx` la acción `Republish` para datasets retirados
  del owner.
- [x] T039 [US2] Añadir a `client-v2/src/components/catalog/SellerDatasetList.tsx`
  la visualización del estado `Retired` y la imposibilidad de editar
  precio mientras está retirado.

**Checkpoint**: US2 funciona sobre el contrato y la UI; B nunca puede
reutilizar el id.

---

## Phase 5: User Story 3 — Cambiar el precio sin afectar a las custodias (P2)

**Goal**: el owner cambia el precio de un dataset activo; las compras en
custodia conservan el precio de compra.

**Independent Test**: comprar, cambiar precio y liquidar con el precio de
compra; un no-owner revierte.

### Tests for US3

- [x] T040 [P] [US3] Añadir a `blockchain/test/catalogo.test.ts` el caso
  de cambio de precio con compra en custodia y el no-owner que revierte
  (RN-10).
- [x] T041 [P] [US3] Añadir a `client-v2/src/components/catalog/PriceEditor.test.tsx`
  los casos de precio exacto, vacío, 19 decimales y no-owner.

### Implementation for US3

- [x] T042 [US3] Implementar `client-v2/src/components/catalog/PriceEditor.tsx`
  con `parseEthToWei`, edición inline y errores en inglés.
- [x] T043 [US3] Implementar `updatePrice({id, price})` en
  `client-v2/src/hooks/useCatalogMutations.ts`, con outbox y
  `updateDatasetPrice`.
- [x] T044 [US3] Integrar `PriceEditor` en
  `client-v2/src/components/catalog/SellerDatasetList.tsx` para datasets
  activos y mostrar el estado de sincronización.

**Checkpoint**: US3 funciona independientemente; las custodias no cambian.

---

## Phase 6: User Story 4 — Dar de baja y bloquear la compra fantasma (P2)

**Goal**: la baja exige no tener compras en curso (P10), retira el
dataset del catálogo y bloquea la compra (P6/A-03).

**Independent Test**: baja con compra en curso revierte; sin compras en
curso prospera; comprar el retirado revierte; reordenación swap-delete.

### Tests for US4

- [x] T045 [P] [US4] Añadir a `blockchain/test/catalogo.test.ts` los casos
  de baja con compra en curso, baja con compra cerrada/recuperada y compra
  de un dataset retirado (P10/P6/A-03).
- [x] T046 [P] [US4] Actualizar `test/caracterizacion/contrato/c02-catalogo.test.js`
  RN-12/A-03: la compra de un retirado revierte y no crea operación
  fantasma (P6).
- [x] T047 [P] [US4] Actualizar `test/caracterizacion/contrato/c02-catalogo.test.js`
  RN-11: la guarda pasa de historial vacío a `datasetOpenPurchases == 0`
  (P10), incluyendo una compra cerrada que ya no bloquea.
- [x] T048 [P] [US4] Añadir a `client-v2/src/components/catalog/RemoveDatasetDialog.test.tsx`
  la confirmación, el error de compra en curso y el estado de éxito.

### Implementation for US4

- [x] T049 [US4] Implementar `client-v2/src/components/catalog/RemoveDatasetDialog.tsx`
  con confirmación explícita y mensaje de error de revert.
- [x] T050 [US4] Implementar `remove(id)` en
  `client-v2/src/hooks/useCatalogMutations.ts` con outbox y
  `removeDataset`.
- [x] T051 [US4] Integrar `RemoveDatasetDialog` en
  `client-v2/src/components/catalog/SellerDatasetList.tsx` y actualizar la
  lista tras confirmar.

**Checkpoint**: US4 funciona; no hay compra fantasma.

---

## Phase 7: User Story 5 — Índice consistente y publicación sin pérdidas (P2)

**Goal**: la cadena es la verdad; el índice converge con idempotencia,
orden y reintentos; el vendedor ve el estado pendiente.

**Independent Test**: publicar con la API caída, ver `Pending index`,
volver a arrancar la API y comprobar `Synced` sin duplicados; forzar
duplicados y fuera de orden.

### Tests for US5

- [x] T052 [P] [US5] Ampliar `catalog-api/test/catalog-api.test.js` con
  idempotencia por `idempotencyKey`, evento viejo ignorado, metadatos
  antiguos y `503` por RPC caído.
- [x] T053 [P] [US5] Ampliar `client-v2/src/lib/outbox.test.ts` con
  `sent` sin recibo, recibo revertido, firma pendiente, reintento con
  backoff y duplicado.
- [x] T054 [P] [US5] Añadir a `client-v2/src/components/catalog/IndexSyncBadge.test.tsx`
  los estados `Synced`, `Pending index`, `Needs signature`, `Failed` y
  `Not sent`.

### Implementation for US5

- [x] T055 [US5] Implementar `client-v2/src/hooks/useOutboxSync.ts`:
  procesa `sent/confirmed` al cargar y cada 10 s, consulta recibos, firma
  si falta y hace POST con backoff; usa `navigator.locks` si existe.
- [x] T056 [US5] Implementar `client-v2/src/components/catalog/IndexSyncBadge.tsx`
  y conectarlo a `SellerDatasetList`.
- [x] T057 [US5] Implementar en `catalog-api/src/events.js` la
  actualización separada de estado y metadatos para entregas fuera de
  orden, y en `catalog-api/src/verify.js` la verificación del recibo y del
  `tx.from`.
- [x] T058 [US5] Añadir a `catalog-api/src/server.js` los códigos
  `200/400/401/422/503` y el límite de body; documentar la respuesta en
  `contracts/catalog-api.openapi.yaml`.

**Checkpoint**: US5 funciona con la API caída y con entregas duplicadas.

---

## Phase 8: User Story 6 — Catálogo personal y estados de sincronización (P3)

**Goal**: «My datasets» muestra activos, retirados y pendientes, con
acciones y estados.

**Independent Test**: abrir con datasets activos/retirados/pendientes;
cambiar precio, retirar y republicar; estado vacío; role gating.

### Tests for US6

- [x] T059 [P] [US6] Añadir `client-v2/src/pages/MyDatasets.test.tsx` con
  lista activa/retirada, estado vacío, badge de sincronización y role
  gating.
- [x] T060 [P] [US6] Añadir `client-v2/src/hooks/useSellerDatasets.test.tsx`
  con lectura de cadena, metadatos del índice y fallback a `pending`.

### Implementation for US6

- [x] T061 [US6] Implementar `client-v2/src/hooks/useSellerDatasets.ts`:
  `getOwnerDatasetsHistory`, `isDatasetActive`, `getDatasetInfo`,
  `getDatasetOwner`, metadatos del API y estado del outbox.
- [x] T062 [US6] Implementar `client-v2/src/components/catalog/SellerDatasetList.tsx`
  con filas, precio, estado, metadata y acciones.
- [x] T063 [US6] Implementar `client-v2/src/pages/MyDatasets.tsx` con
  cabecera, estado vacío, role gating y refresco tras mutaciones.
- [x] T064 [US6] Añadir la ruta `/vendor/datasets` en
  `client-v2/src/App.tsx` y el enlace en `VendorView` de
  `client-v2/src/pages/Profile.tsx`.

**Checkpoint**: US6 funciona; las seis historias son demostrables.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: validación completa, documentación y limpieza.

- [x] T065 [P] Completar `validacion_manual/014-catalogo-publicacion-precio/README.md`
  con prerrequisitos, comandos y los escenarios T1-T9.
- [x] T066 [P] Implementar `validacion_manual/014-catalogo-publicacion-precio/onchain-validation.cjs`
  (publicación, colisión, baja, compra retirada, republicación, P10) y
  `api-validation.cjs` (índice caído, reintento, duplicado, fuera de
  orden).
- [x] T067 [P] Completar `validacion_manual/014-catalogo-publicacion-precio/pruebas-ui.md`
  con T1-T9 y la fecha/ejecutor de la validación.
- [x] T068 [P] Añadir la fila de `validacion_manual/README.md` para
  `014-catalogo-publicacion-precio`.
- [x] T069 Ejecutar `npm test` en la raíz y verificar la batería base en
  verde con las modificaciones de `c02`/master citando P6/P8/P10/P25.
- [x] T070 [P] Ejecutar `cd blockchain && npm test`, `cd client-v2 && npm test`
  y `cd catalog-api && npm test`; corregir hasta verde.
- [x] T071 [P] Ejecutar `cd client-v2 && npx tsc -b` y `git diff --check`;
  corregir hasta limpio.
- [x] T072 Verificar que `git diff main...HEAD -- client/ contracts/
  installed_contracts/ migrations/ server.js build/` está vacío (legado
  intacto) y documentarlo.
- [x] T073 Revisar que todos los cambios de tests citan su decisión y que
  `spec.md`/`plan.md`/`tasks.md` no tienen marcadores pendientes.
- [x] T074 Preparar el commit (sin ejecutarlo hasta confirmación del
  usuario) con mensaje en español que cite P6/P8/P10/P25 y A-03/A-06/A-09/
  A-23/A-42.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)**: sin dependencias; puede empezar ya.
- **Foundational (Fase 2)**: depende de Setup; BLOQUEA todas las historias.
- **US1 (Fase 3)**: depende de Foundational; MVP.
- **US2 (Fase 4)**: depende de Foundational; puede ir en paralelo con US1
  si se separan ficheros, pero comparte contrato con US4.
- **US3 (Fase 5)**: depende de US1 (usuario/owner) y de Foundational.
- **US4 (Fase 6)**: depende de US2 (baja/propiedad) y de Foundational.
- **US5 (Fase 7)**: depende de US1/US3/US4 para los eventos, pero la API y
  el outbox se pueden probar con eventos sintéticos antes.
- **US6 (Fase 8)**: depende de US1/US3/US4 y de US5 para los badges.
- **Polish (Fase 9)**: depende de todas las historias.

### User Story Dependencies

- **US1**: sin dependencia de otras historias (MVP).
- **US2**: sin dependencia de US1 para el contrato; la UI de republicación
  se apoya en US1.
- **US3**: se apoya en US1 para el owner y la lista.
- **US4**: se apoya en US2 para la propiedad y en US1 para la lista.
- **US5**: se apoya en US1/US3/US4 para los tipos de evento; los tests de
  API pueden usar eventos sintéticos.
- **US6**: se apoya en US1/US3/US4 y US5.

### Within Each User Story

- Tests primero, deben fallar antes de implementar.
- Modelos/utilidades antes de servicios.
- Servicios antes de pantallas.
- Implementación antes de integración.

### Parallel Opportunities

- Setup: T003, T004 y T005 en paralelo.
- Foundational: T011, T013, T014, T015, T017, T018 y T019-T024 en paralelo
  (ficheros distintos); T006-T010 van en secuencia por tocar el mismo
  contrato.
- US1: T025, T026 y T027 en paralelo; T028-T032 en secuencia.
- US2: T033-T036 en paralelo; T037-T039 en secuencia.
- US3: T040 y T041 en paralelo; T042-T044 en secuencia.
- US4: T045-T048 en paralelo; T049-T051 en secuencia.
- US5: T052-T054 en paralelo; T055-T058 en secuencia.
- US6: T059 y T060 en paralelo; T061-T064 en secuencia.
- Polish: T065-T068 y T070-T071 en paralelo; T069, T072-T074 al final.

---

## Parallel Example: User Story 1

```bash
# Tests de US1 en paralelo:
Task: "Añadir a blockchain/test/catalogo.test.ts el caso de publicación"
Task: "Añadir a PublishDatasetForm.test.tsx los casos de precio/id"
Task: "Añadir a catalog-api.test.js el caso PUBLISHED"

# Implementación de US1 en secuencia:
Task: "Implementar useCatalogMutations.publish"
Task: "Implementar PublishDatasetForm"
Task: "Implementar PublishDataset page y ruta"
```

## Implementation Strategy

### MVP First (US1)

1. Completar Fase 1 y Fase 2.
2. Completar US1.
3. **PARAR y VALIDAR**: publicar con precio exacto/metadatos, precio vacío
   e id inválido.
4. Demo del MVP.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 → publicar → validar → demo.
3. US2 → unicidad/republicación → validar.
4. US3 → precio → validar.
5. US4 → baja → validar.
6. US5 → outbox/índice → validar.
7. US6 → «My datasets» → validar.
8. Polish → batería completa, manual y commit.

## Notes

- [P] = ficheros distintos, sin dependencias pendientes.
- Las tareas de test deben fallar antes de la implementación.
- No tocar `client/`, `server.js`, `contracts/` legado, `migrations/` ni
  `build/`.
- Cada cambio de test congelado cita P6/P8/P10/P25 en el commit.
- No commitear sin confirmación explícita del usuario.
