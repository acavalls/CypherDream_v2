# Tasks: Dataset físico: cifrado, troceado e identificación (modernizado)

**Input**: Design documents from `/specs/017-dataset-cifrado-receta/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/dataset-format.md`, `contracts/client-dataset.md`, `quickstart.md`

**Tests**: incluidos porque la spec exige SC-001..SC-009 y la constitución exige
el árbitro. Los tests de cada historia se escriben antes de la implementación y
deben fallar primero. No se modifica ningún test congelado ni fichero del legado.

**Alcance de esta entrega**: SOLO descomposición en tareas. No se implementa
código, no se ejecutan commits y no se cambia comportamiento observable no
amparado por las decisiones citadas.

**Decisiones que amparan los cambios** (constitución, Principio I):

| Cambio | Decisión |
|---|---|
| Utilidad única de identidad y extracción del digest del CID | A-25 + decisión de negocio 2026-12-06 |
| Seed literal en manifiesto que varía el CID sin derivar clave/IV | A-15/P16b (acta 2026-11-18) + decisión 2026-12-06 |
| Timeouts, errores visibles, reintento y reanudación | A-17 + decisión 2026-12-06 |
| AES-256-GCM con Web Crypto en lugar de Enigma | stack §9 + decisión 2026-12-06 |
| Anclaje por el cliente contra Kubo/Cluster; `server.js` fuera | P17 (acta 2026-11-18) + stack §6 + decisión 2026-12-06 |
| Publicación en dos pasos con S-02 intacto | decisión 2026-12-06 (decisión 2) |
| CID estándar de Kubo, sin exigir coincidencia con el legado | decisión 2026-12-06 (decisión 4) |
| Memoria acotada por parte; validación máxima de 5 GB | decisión 2026-12-06 (decisión 8) |
| Contrato de formato con S-05 | decisión 2026-12-06 (decisión 9) |
| `kubo-rpc-client` y `multiformats` como dependencias directas | stack §9 + decisión 2026-12-06 |

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias
  pendientes).
- **[Story]**: US1..US6, solo en las fases de historia.
- Todas las tareas incluyen la ruta exacta del fichero, el requisito decisión
  que las ampara y cómo se verifican.

## Path Conventions

- Cliente: `client-v2/src/`.
- Configuración del cliente: `client-v2/vite.config.ts`, `client-v2/package.json`.
- Árbitro: `test/caracterizacion/` (solo lectura; no se toca).
- Validación manual: `validacion_manual/017-dataset-cifrado-receta/`.
- Legado intocable: `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: preparar dependencias, proxies y soporte de validación. La rama
`017-dataset-cifrado-receta` y los artefactos de spec/plan ya existen.

- [ ] T001 Verificar que la rama es `017-dataset-cifrado-receta`, que
  `.specify/feature.json` apunta a `specs/017-dataset-cifrado-receta` y que el
  árbol está limpio (`git status`); dejar la evidencia en el informe de la
  sesión. Verificación: `git branch --show-current`, `cat .specify/feature.json`.
- [ ] T002 [P] Añadir `kubo-rpc-client` y `multiformats` a
  `client-v2/package.json` y actualizar `client-v2/package-lock.json` con
  `npm install` (justificación: stack §9 y decisión 2026-12-06; `multiformats`
  ya es transitiva). No añadir ninguna otra dependencia; no tocar
  `package.json` de la raíz ni `client/package.json`. Verificación:
  `cd client-v2 && npm ls kubo-rpc-client multiformats` y
  `git diff -- client/package.json package.json` vacío.
- [ ] T003 [P] Añadir los proxies `/kubo` → `http://127.0.0.1:5001` y
  `/cluster` → `http://127.0.0.1:9094` (con `rewrite` que quita el prefijo) en
  `client-v2/vite.config.ts`, conservando `/catalog-api` y
  `Cache-Control: no-store` (decisión 2026-12-06, stack §6; FR-013).
  Verificación: `cd client-v2 && npx tsc -b` y, con servicios levantados,
  `curl -s http://localhost:5173/kubo/api/v0/id` y
  `curl -s http://localhost:5173/cluster/health`.
- [ ] T004 [P] Crear el esqueleto de
  `validacion_manual/017-dataset-cifrado-receta/` con `README.md`,
  `decrypt-reference.mjs` y `pruebas-ui.md` (se completan en la fase de
  pulido). Verificación: los tres ficheros existen y no contienen secretos.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: contratos internos y utilidades de red compartidas por todas las
historias. Ninguna historia empieza hasta cerrar esta fase.

**⚠️ CRITICAL**: bloquea US1..US6.

- [ ] T005 [P] Crear `client-v2/src/lib/dataset-config.test.ts` (test primero)
  para `withTimeout`, clasificación de fallo transitorio (red/5xx/timeout) frente
  a validación/cancelación, backoff `[1000, 2000, 4000]` con jitter y valores de
  las constantes del contrato §7 (FR-015/FR-016; A-17). Debe fallar antes de
  implementar. Verificación: `cd client-v2 && npx vitest run
  src/lib/dataset-config.test.ts` en rojo.
- [ ] T006 [P] Declarar la interfaz `KuboClient` en
  `client-v2/src/lib/kubo-client.ts` según `contracts/client-dataset.md:72-80`
  (`health`, `ensureDirectory`, `writePart`, `writeManifest`, `directoryCid`,
  `blockAvailable`, `removeDirectory`); solo tipos en esta tarea (FR-013). No
  implementar adaptador todavía. Verificación: `npx tsc -b` sin errores.
- [ ] T007 [P] Declarar la interfaz `ClusterClient` y el tipo `PinStatus` en
  `client-v2/src/lib/cluster-client.ts` según `contracts/client-dataset.md:92-98`
  (`health`, `pinRecursive`, `status`); solo tipos (FR-013). No implementar
  adaptador todavía. Verificación: `npx tsc -b` sin errores.
- [ ] T008 Implementar `client-v2/src/lib/dataset-config.ts` con
  `PART_SIZE_BYTES = 30_000_000`, `HEALTH_TIMEOUT_MS = 5_000`,
  `PART_UPLOAD_TIMEOUT_MS = 120_000`, `DIRECTORY_TIMEOUT_MS = 30_000`,
  `PIN_TIMEOUT_MS = 120_000`, `STAT_TIMEOUT_MS = 10_000`,
  `MAX_PART_ATTEMPTS = 3`, `RETRY_BACKOFF_MS = [1_000, 2_000, 4_000]`,
  `withTimeout` con `AbortController` y helper de reintento (depende de T005;
  FR-015/FR-016; A-17). Verificación: test de T005 en verde.

**Checkpoint**: configuración, utilidades de red y contratos de adaptadores
listos; las historias pueden empezar.

---

## Phase 3: User Story 1 — Identidad única y normalización de CID (P1) 🎯

**Goal**: roundtrip exacto bytes32↔base58 con prefijo `1220` en una única
utilidad y extracción del digest del CID estándar (CIDv1→CIDv0) como
`0x` + 64 hex.

**Independent Test**: convertir digests aleatorios, cero y máximo, ida y
vuelta; alterar un carácter y comprobar que se rompe; obtener
`cidToDatasetId` de un CIDv0 conocido y de su CIDv1 equivalente.

### Tests for US1

- [ ] T009 [P] [US1] Crear `client-v2/src/lib/cid.test.ts` con el roundtrip
  `bytes32ToBase58`/`base58ToBytes32` para digests aleatorios, cero y máximo,
  prefijo `1220`, rechazo de longitudes distintas de 32 y de prefijo inválido,
  y rotura al alterar un carácter (FR-001; A-25; SC-002). Usar
  `// @vitest-environment node` para disponer de `crypto`. Verificación:
  `cd client-v2 && npx vitest run src/lib/cid.test.ts` en rojo.
- [ ] T010 [US1] Ampliar `client-v2/src/lib/cid.test.ts` (mismo fichero,
  secuencial tras T009) con `cidToDatasetId`: CIDv0 conocido, CIDv1 construido
  desde el mismo multihash normalizado al mismo digest, salida `0x` + 64 hex, y
  rechazo de códec distinto de `dag-pb`, hash distinto de SHA2-256 y longitud
  distinta de 32 (FR-002; decisión 4). Verificación: el test falla antes de
  implementar `cidToDatasetId`.

### Implementation for US1

- [ ] T011 [US1] Implementar `bytes32ToBase58` y `base58ToBytes32` en
  `client-v2/src/lib/cid.ts` con `multiformats` (`base58btc`, validación de
  varint/longitud): exigir 32 B, anteponer `0x12 0x20` y validar el prefijo en
  la vuelta (FR-001; A-25; depende de T009). Verificación: T009 en verde.
- [ ] T012 [US1] Implementar `cidToDatasetId` en `client-v2/src/lib/cid.ts` con
  `CID.parse`: normalizar CIDv1 (`dag-pb` `0x70`, SHA2-256) a CIDv0, extraer el
  digest de 32 B del multihash y devolver `0x` + 64 hex; rechazar el resto con
  error claro (FR-002; depende de T010 y comparte fichero con T011).
  Verificación: T010 en verde.
- [ ] T013 [US1] Ejecutar `cd client-v2 && npx vitest run src/lib/cid.test.ts` y
  verificar con `rg "1220|bs58" client-v2/src` que la conversión vive en una sola
  utilidad y que el legado no se ha tocado (`git diff -- client/` vacío).
  Verificación: tests verdes y `git diff -- client/ contracts/
  installed_contracts/ migrations/ build/ server.js` vacío.

**Checkpoint**: identidad exacta y utilidad única; US1 es demostrable de forma
independiente.

---

## Phase 4: User Story 2 — Receta, seed obligatoria y manifiesto (P1)

**Goal**: troceado de 30.000.000 B, nombres `part_%04d.txt` con umbrales
10/100/1000, seed obligatoria y literal en `manifest.json`, sin derivar clave
ni IV.

**Independent Test**: trocear un fichero sintético con `partSizeBytes`
reducido y comprobar fronteras y nombres; construir el manifiesto y comprobar
que cambia al cambiar la seed y que nunca contiene clave ni IV.

### Tests for US2

- [ ] T014 [P] [US2] Crear `client-v2/src/lib/dataset-crypto.test.ts` con
  `splitRanges` (parte por defecto de 30.000.000 B configurable, última menor,
  rechazo de fichero vacío y de más de 2³²−1 partes) y `partName` en las
  fronteras 9/10/11, 99/100/101, 999/1000/1001 (`part_1000.txt`) (FR-003/FR-004;
  receta congelada; SC-006). Verificación: test en rojo.
- [ ] T015 [P] [US2] Crear `client-v2/src/lib/dataset-manifest.test.ts` con
  `buildManifest`/`validateManifest`: campos exactos de
  `contracts/dataset-format.md` §2, seed literal no vacía, rechazo de seed
  vacía y de descriptores incorrectos, ausencia de clave/IV en el JSON y cambio
  de JSON al cambiar solo la seed (FR-005..FR-008; A-15/P16b; SC-006).
  Verificación: test en rojo.

### Implementation for US2

- [ ] T016 [P] [US2] Implementar `splitRanges` y `partName` en
  `client-v2/src/lib/dataset-crypto.ts` (`ceil(size/partSize)`, rechazos,
  `String(index).padStart(4, "0")`; depende de T014; FR-003/FR-004). No tocar
  todavía el cifrado.
- [ ] T017 [P] [US2] Implementar `buildManifest` y `validateManifest` en
  `client-v2/src/lib/dataset-manifest.ts` con los campos obligatorios y
  opcionales no secretos (`generator`, `createdAt`), sin clave ni IV (depende de
  T015; FR-005/FR-006; A-15/P16b).
- [ ] T018 [US2] Ejecutar `cd client-v2 && npx vitest run
  src/lib/dataset-crypto.test.ts src/lib/dataset-manifest.test.ts`; comprobar
  seed vacía rechazada, seed literal en el manifiesto y que la seed no participa
  en la generación de clave/IV (la prueba de aleatoriedad se cierra en US3).
  Verificación: tests verdes.

**Checkpoint**: receta y manifiesto correctos y verificables; el manifiesto
varía con la seed.

---

## Phase 5: User Story 3 — Cifrado AES-256-GCM por parte en Web Worker (P1)

**Goal**: cifrado independiente por parte con nonce derivado del IV base y del
índice, tag de 16 B, layout `ciphertext || tag`, en Web Worker y con una sola
parte en vuelo.

**Independent Test**: cifrar y descifrar partes de referencia con la clave, el
IV base y el índice; comprobar longitud `claro + 16`, unicidad del nonce y
fallo al manipular el ciphertext; verificar que el worker no retiene contenido.

### Tests for US3

- [ ] T019 [P] [US3] Ampliar `client-v2/src/lib/dataset-crypto.test.ts` con
  `buildNonce` (ejemplo del contrato: `ivBase = 000102…0f`, índice 0/1 y
  `0x01020304`; bytes `[12..16)` big-endian; los 4 últimos del IV base no
  intervienen; unicidad por índice), `encryptPart`/`decryptPart` (AES-256-GCM,
  `tagLength: 128`, longitud `claro + 16`, tag al final, descifrado correcto y
  fallo al alterar un byte) y `generateKeyIv` (32 B y 16 B aleatorios, dos
  publicaciones difieren, la seed no deriva clave/IV) (FR-009..FR-012; SC-006;
  contrato §3). Verificación: test en rojo.

### Implementation for US3

- [ ] T020 [US3] Implementar en `client-v2/src/lib/dataset-crypto.ts`
  `buildNonce` (`DataView.setUint32(12, index, false)`), `generateKeyIv`
  (`crypto.getRandomValues`/`subtle.generateKey` + exportación a 32 B),
  `encryptPart` y `decryptPart` (solo referencia/tests) (depende de T019; mismo
  fichero que T016; FR-009/FR-010; decisión 9). Verificación: T019 en verde.
- [ ] T021 [US3] Crear `client-v2/src/workers/dataset.worker.ts` con el
  protocolo de `contracts/client-dataset.md` §6: `init { keyRaw, ivBase }`,
  `part { index, buffer }` (transferible), `cancel`; respuestas `ready`,
  `part { index, ciphertext }` (transferible), `error`, `cancelled`. Importar la
  clave en `init`, cifrar una parte por mensaje con el nonce de su índice y no
  retener contenido entre partes (depende de T020; FR-011; decisión 3).
  Verificación: `npx tsc -b` y revisión del contrato de mensajes.
- [ ] T022 [US3] Ejecutar `cd client-v2 && npx vitest run
  src/lib/dataset-crypto.test.ts`; comprobar layout `ciphertext || tag`, tag de
  16 B, nonce único y aleatoriedad de clave/IV. Verificación: tests verdes.

**Checkpoint**: cifrado por parte conforme al contrato con S-05 y ejecutable
fuera del hilo principal; una sola parte en vuelo.

---

## Phase 6: User Story 4 — Job reanudable: progreso, timeouts, reintentos y clave/IV (P2)

**Goal**: job identificado por huella del fichero + seed, persistido en
`JobStore`, reanudable sin repetir partes ancladas, con timeouts, reintentos,
cancelación y estado `awaiting_key_confirmation`.

**Independent Test**: interrumpir un job, reanudar con la misma huella + seed y
comprobar que omite y verifica las partes ancladas; provocar timeout y
cancelación; al completar mostrar clave/IV y borrarlas solo tras confirmar.

### Tests for US4

- [ ] T023 [P] [US4] Crear `client-v2/src/lib/job-store.test.ts` para
  `InMemoryJobStore`: `save`/`load`, `findByFingerprint(fp, seed)`, misma huella
  con seed distinta no coincide, `delete`, `clearSensitive` (borra `keyBytes` e
  `ivBase`), el registro solo guarda metadatos (sin contenido) y los errores de
  cuota se propagan (FR-016/FR-017; data-model). Verificación: test en rojo.
- [ ] T024 [P] [US4] Crear `client-v2/src/lib/dataset-pipeline.test.ts` (caso
  feliz) con `partSizeBytes` reducido y fichero sintético: procesa una parte a
  la vez (máximo en vuelo ≤ 1), emite progreso por parte, orden cifrar → subir
  → registrar, escribe `manifest.json` tras las partes, obtiene el CID del
  directorio, fija recursivamente y limpia el directorio de trabajo; rechaza
  fichero vacío, seed vacía y más de 2³²−1 partes (FR-012/FR-016/FR-018;
  SC-003). Mocks de `KuboClient`/`ClusterClient` (interfaces de T006/T007) y
  worker simulado. Verificación: test en rojo.
- [ ] T025 [US4] Ampliar `client-v2/src/lib/dataset-pipeline.test.ts` (mismo
  fichero) con reanudación (partes `anchored` verificadas con
  `blockAvailable` y omitidas; solo se reintentan las pendientes), reintento de
  fallo transitorio (máximo 3, backoff con temporizadores falsos), no reintento
  de validación, timeout que produce error visible en tiempo finito y
  cancelación que detiene el bucle y limpia el estado (FR-015/FR-016; A-17;
  SC-004/SC-005).
- [ ] T026 [US4] Ampliar `client-v2/src/lib/dataset-pipeline.test.ts` (mismo
  fichero) con el ciclo de clave/IV: al completar, estado
  `awaiting_key_confirmation` y resultado con `keyHex`/`ivBaseHex`; no se borra
  nada hasta la confirmación explícita; tras confirmar se limpian clave/IV y
  estado local y pasa a `completed`; al cancelar se limpia sin mostrarlos
  (FR-017; data-model §Estados; decisión 2026-12-06).

### Implementation for US4

- [ ] T027 [US4] Implementar `client-v2/src/lib/job-store.ts` con la interfaz
  `JobStore`, `InMemoryJobStore` e `IndexedDbJobStore` (base
  `cypherdream.dataset.v1`, almacén `jobs` con `keyPath: "id"`), el helper
  `fileFingerprint(file)` = `{ name, size, lastModified }` y la serialización de
  clave/IV como `number[]`/base64 (depende de T023; FR-016/FR-017).
  Verificación: T023 en verde.
- [ ] T028 [US4] Implementar `client-v2/src/lib/dataset-pipeline.ts` con
  `publishDataset(input, deps, events, signal)`: bucle secuencial
  `File.slice` + `arrayBuffer` → worker → `KuboClient.writePart` → registrar
  `{cid, status}` → progreso; reanudación por huella + seed; manifiesto, CID del
  directorio, pin recursivo y limpieza al terminar; dependencias inyectadas
  (depende de T024/T025/T027; FR-012/FR-016/FR-018; contrato §5).
  Verificación: T024/T025 en verde.
- [ ] T029 [US4] Integrar en `dataset-pipeline.ts` los timeouts y reintentos de
  `dataset-config.ts`, las transiciones de estado de `data-model.md`
  (`idle→preparing→encrypting→uploading→anchoring→awaiting_key_confirmation→completed`,
  `failed`/`cancelled`) y la cancelación con `AbortSignal` (depende de T026 y
  T028; FR-015/FR-017; A-17). Verificación: T026 en verde.
- [ ] T030 [US4] Ejecutar `cd client-v2 && npx vitest run
  src/lib/job-store.test.ts src/lib/dataset-pipeline.test.ts`; comprobar
  reanudación, timeouts, cancelación y borrado de clave/IV tras confirmación.
  Verificación: tests verdes.

**Checkpoint**: job reanudable completo con estados, timeouts y manejo de
clave/IV, probado con mocks e `InMemoryJobStore`.

---

## Phase 7: User Story 5 — Anclaje por el cliente contra Kubo y Cluster (P2)

**Goal**: subir partes a Kubo con MFS a través del proxy `/kubo` y fijar
recursivamente el directorio en el Cluster a través de `/cluster`, sin usar
`server.js`.

**Independent Test**: con Kubo y Cluster reales (Docker), publicar un fichero
pequeño con `partSizeBytes` reducido y comprobar partes + `manifest.json`,
`files.stat` del directorio y pin recursivo; sin servicios, el test se salta
con motivo.

### Tests for US5

- [ ] T031 [P] [US5] Crear `client-v2/src/lib/dataset-clients.test.ts` con
  `vi.mock` de `kubo-rpc-client` y `vi.stubGlobal("fetch")` para verificar
  `KuboClient` (`files.mkdir`, `files.write` con `create/parents`,
  `files.stat({hash:true})`, `block.stat`, `files.rm` recursivo) y
  `ClusterClient` (`POST /pins/{cid}?recursive=true`, `GET /pins/{cid}`,
  `/health` o `/id`), el uso de `AbortSignal` en timeouts y que no se llama a
  `:3001`/`server.js` (FR-013/FR-015; P17). Verificación: test en rojo.

### Implementation for US5

- [ ] T032 [P] [US5] Implementar `KuboClient` en
  `client-v2/src/lib/kubo-client.ts` con `kubo-rpc-client` sobre el proxy
  `/kubo`: sonda `id()/version()`, MFS incremental
  (`files.mkdir`/`files.write`/`files.stat(hash:true)`), `block.stat` y
  `files.rm` recursivo; confirmar la forma de la base URL (`/api/v0`) en la
  primera integración (depende de T031 y T006; FR-013; research §1-§2).
- [ ] T033 [P] [US5] Implementar `ClusterClient` en
  `client-v2/src/lib/cluster-client.ts` con `fetch` nativo y `AbortSignal` en
  HTTP plano sobre `/cluster`: `health`, `pinRecursive` (`?recursive=true`) y
  `status`; sin paquete nuevo (depende de T031 y T007; FR-013; research §3).
- [ ] T034 [US5] Crear `client-v2/src/lib/storage.integration.test.ts`
  (opcional Docker): sondas de salud con timeout corto; si Kubo/Cluster no
  responden, saltar con motivo claro (patrón
  `catalog-api/test/catalog-api.test.js:37-65`). Con servicios: publicar un
  fichero sintético pequeño y `partSizeBytes` reducido, verificar
  `ls` de partes + `manifest.json`, ausencia de clave/IV en el manifiesto,
  pin recursivo y descifrado de referencia; nunca generar ni descargar 5 GB
  (depende de T032/T033; FR-013; SC-008/SC-009).
- [ ] T035 [US5] Verificar que el flujo no usa `server.js`:
  `rg -n "server\\.js|:3001|ipfs-cluster-api|ipfs-http-client" client-v2/src`
  sin usos y `git diff -- server.js` vacío (FR-014; P17; SC-008).

**Checkpoint**: anclaje real desde el navegador contra Kubo/Cluster, con
integración opcional que se salta sin servicios.

---

## Phase 8: User Story 6 — Publicación en dos pasos integrada con S-02 (P3)

**Goal**: paso 1 devuelve `datasetId` + anclaje + clave/IV con confirmación;
paso 2 reutiliza el formulario y la publicación de S-02 con el ID en solo
lectura, sin tocar contrato, índice ni tests de S-02.

**Independent Test**: completar el paso 1, comprobar identificador y
confirmación de clave/IV; abrir el paso 2 y verificar ID en solo lectura y que
`publish` recibe el mismo ID; un fallo del paso 1 no crea registro de catálogo.

### Tests for US6

- [ ] T036 [P] [US6] Crear
  `client-v2/src/components/catalog/DatasetUploadStep.test.tsx`: fichero y seed
  obligatorios (vacío/seed vacía con `role="alert"`), progreso por parte,
  cancelar, reintentar y visualización de clave/IV con confirmación explícita
  que solo entonces las oculta/borra; la UI muestra progreso mientras el
  trabajo pesado está fuera del hilo principal (FR-011/FR-017/FR-018; SC-005).
  Verificación: test en rojo.
- [ ] T037 [P] [US6] Crear `client-v2/src/pages/PublishDataset.test.tsx`
  (integración S-02): tras el paso 1 se obtiene el ID; el paso 2 monta
  `PublishDatasetForm` con `defaultDatasetId`, el campo `Dataset ID` es
  `readOnly` y no editable, y el envío llama a `publish` con el mismo ID; un
  fallo del paso 1 no emite evento de catálogo; los módulos de S-02 no se
  modifican (FR-019/FR-020; SC-007; decisión 2).

### Implementation for US6

- [ ] T038 [US6] Crear `client-v2/src/hooks/useDatasetPublishJob.ts` que conecte
  `publishDataset` con `IndexedDbJobStore`, `KuboClient`, `ClusterClient` y el
  worker; exponga `status`, `progress`, `error`, `result` (`datasetId`,
  `directoryCid`, `anchored`, `keyHex`, `ivBaseHex`), `confirmKeysSaved`,
  `cancel` y reanudación/reintento; dependencias inyectables para tests
  (depende de T028/T032/T033; contrato §5-§8).
- [ ] T039 [US6] Crear
  `client-v2/src/components/catalog/DatasetUploadStep.tsx`: selección de
  fichero, seed no vacía, iniciar/cancelar/reintentar, progreso por parte y
  panel de clave/IV con confirmación explícita de guardado; textos de interfaz
  en inglés (constitución, Principio V; FR-017/FR-018).
- [ ] T040 [US6] Modificar `client-v2/src/pages/PublishDataset.tsx` para el
  flujo en dos pasos: paso 1 con `DatasetUploadStep`; paso 2 con
  `PublishDatasetForm` y `defaultDatasetId` en solo lectura, reutilizando el
  `publish` existente; conservar el role gating. **No** modificar
  `PublishDatasetForm.tsx`, `useCatalogMutations.ts`, el contrato, el índice ni
  los tests de S-02 (depende de T037/T039; FR-019/FR-020; decisión 2).
- [ ] T041 [US6] Ejecutar `cd client-v2 && npx vitest run
  src/components/catalog/DatasetUploadStep.test.tsx
  src/pages/PublishDataset.test.tsx` y los tests existentes de S-02; comprobar
  que siguen verdes y que el ID del paso 2 es de solo lectura.

**Checkpoint**: publicación en dos pasos completa con S-02 intacto; todas las
historias son demostrables.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: validación manual, documentación de escala, revisión
constitucional y verificación final. Sin commits automáticos.

- [ ] T042 [P] Completar `validacion_manual/017-dataset-cifrado-receta/README.md`
  con prerrequisitos, comandos, sondas de Kubo/Cluster, referencia a
  `decrypt-reference.mjs` y los escenarios manuales T1-T9 (FR-021; quickstart).
- [ ] T043 [P] Implementar
  `validacion_manual/017-dataset-cifrado-receta/decrypt-reference.mjs` con
  clave e IV base fijos, fichero sintético pequeño y `partSizeBytes` reducido:
  reconstruir el nonce `ivBase[0..12) ‖ uint32_be(i)`, descifrar AES-256-GCM con
  tag de 16 B, comparar byte a byte con el original y fallar al manipular un
  byte (SC-009; contrato §3).
- [ ] T044 [P] Completar
  `validacion_manual/017-dataset-cifrado-receta/pruebas-ui.md` con T1-T9:
  paso 1 (fichero + seed, progreso, clave/IV con confirmación), verificación de
  CID/manifiesto/pin, paso 2 en solo lectura, fallo/reintento/reanudación con la
  misma huella + seed, cambio de seed como job nuevo, cancelación, borrado de
  almacenamiento y **prueba de escala máxima de 5 GB** (memoria acotada, tiempo
  y disco); registrar fecha y ejecutor.
- [ ] T045 [P] Añadir la fila de `017-dataset-cifrado-receta` en
  `validacion_manual/README.md` (fecha, validaciones y resultado) cuando se
  ejecuten las pruebas manuales.
- [ ] T046 [P] Documentar en `specs/017-dataset-cifrado-receta/quickstart.md`
  (o en el README del kit) el impacto de escala de FR-021: ciphertext ≈ tamaño
  en claro + 16 B por parte, el disco guarda el ciphertext sin duplicar el
  fichero completo, el tiempo depende de red/disco, CI usa partes sintéticas
  con `partSizeBytes` reducido y la prueba manual máxima es de 5 GB.
- [ ] T047 Ejecutar la verificación completa (depende de todas las historias y
  de T042-T046):
  - `npm test` en la raíz = **235/235** en verde, sin modificar tests congelados
    (SC-001; FR-024).
  - `cd client-v2 && npm test` (Vitest: cid, cripto, manifiesto, job-store,
    pipeline, clientes, UI e integración S-02) en verde.
  - `cd client-v2 && npx tsc -b` limpio.
  - `git diff --check` sin errores.
  - `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
    server.js secret.js` vacío (SC-008; FR-024).
  - `rg -n "server\\.js|:3001" client-v2/src` sin usos.
  - Prueba manual de escala de hasta 5 GB registrada en `pruebas-ui.md`,
    comprobando memoria acotada por parte y UI responsiva (SC-003).
  Cualquier test `CONGELA` en rojo sin decisión que lo ampare ⇒ revertir.
- [ ] T048 [P] Redactar
  `specs/017-dataset-cifrado-receta/revision-cumplimiento-constitucional.md`
  citando A-15/A-17/A-25, decisiones 2026-12-06, stack §6/§9 y P17; confirmar
  legado intacto, S-02 sin cambios, dependencias aprobadas y ausencia de
  secretos en manifiesto/IPFS/cadena (constitución, cierre de módulo).
- [ ] T049 Preparar (sin ejecutar) el mensaje de commit en español que cite
  A-15/A-17/A-25, las decisiones del 2026-12-06 y stack §6/§9, dejando claro que
  el legado y los tests congelados no cambian. **No se crea ningún commit** sin
  confirmación explícita del usuario.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)**: sin dependencias.
- **Foundational (Fase 2)**: depende de Setup; BLOQUEA todas las historias.
- **US1 (Fase 3, P1)**: depende de Foundational; sin dependencia de otras
  historias (MVP de identidad).
- **US2 (Fase 4, P1)**: depende de Foundational; comparte
  `dataset-crypto.ts` con US3, que debe esperar a que US2 lo cree.
- **US3 (Fase 5, P1)**: depende de US2 (mismo `dataset-crypto.ts` y nonce sobre
  `dataset-config.ts`).
- **US4 (Fase 6, P2)**: depende de US3 (worker/crypto) y de las interfaces de
  adaptadores T006/T007; los tests usan mocks, no servicios reales.
- **US5 (Fase 7, P2)**: depende de Foundational (interfaces T006/T007); puede
  implementarse en paralelo con US4, pero la integración Docker se ejecuta al
  final.
- **US6 (Fase 8, P3)**: depende de US4 (pipeline), US5 (clientes reales) y US3
  (worker).
- **Polish (Fase 9)**: depende de todas las historias; T047 es la última
  verificación y T049 no se ejecuta sin confirmación.

### Critical Path

1. T001-T004 → T005/T006/T007 → T008.
2. T009 → T010 → T011 → T012 → T013 (US1).
3. T014/T015 → T016/T017 → T018 (US2).
4. T019 → T020 → T021 → T022 (US3).
5. T023/T024 → T025 → T026 → T027 → T028 → T029 → T030 (US4).
6. T031 → T032/T033 → T034 → T035 (US5).
7. T036/T037 → T038 → T039 → T040 → T041 (US6).
8. T042-T046 → T047; T048 en paralelo; T049 al final sin ejecutar.

### Parallel Opportunities

- Setup: T002, T003 y T004 en paralelo (ficheros distintos).
- Foundational: T005, T006 y T007 en paralelo; T008 tras T005.
- US2: T014 y T015 en paralelo (tests distintos); T016 y T017 en paralelo
  (implementaciones en ficheros distintos).
- US4: T023 y T024 en paralelo (tests distintos); T025 y T026 secuenciales por
  compartir `dataset-pipeline.test.ts`; T027 tras T023.
- US5: T032 y T033 en paralelo tras T031; T034 tras ambos.
- US6: T036 y T037 en paralelo (tests distintos); T039 y T040 secuenciales por
  composición de UI.
- Polish: T042, T043, T044, T045, T046 y T048 en paralelo; T047 y T049 al
  final.

### Within Each User Story

- Tests primero y en rojo antes de implementar.
- Utilidades puras antes de orquestación.
- Adaptadores antes de integración real.
- Implementación antes de UI.
- Verificación de la historia antes de pasar a la siguiente prioridad.

---

## Parallel Example: User Story 2

```bash
# Tests de US2 en paralelo (ficheros distintos):
Task: "Crear dataset-crypto.test.ts con splitRanges y partName"
Task: "Crear dataset-manifest.test.ts con buildManifest/validateManifest"

# Implementación de US2 en paralelo (ficheros distintos):
Task: "Implementar splitRanges y partName en dataset-crypto.ts"
Task: "Implementar buildManifest y validateManifest en dataset-manifest.ts"
```

---

## Implementation Strategy

### MVP First (las tres historias P1)

1. Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. Completar US1 (identidad), US2 (receta/manifiesto) y US3 (cifrado).
3. **PARAR y VALIDAR** con Vitest y mocks: roundtrip, nombres, manifiesto,
   nonce, layout `ciphertext || tag` y una sola parte en vuelo.
4. Este es el **MVP de dominio físico**: las tres historias P1 quedan
   demostrables de forma aislada, sin servicios externos.

El **primer incremento de punta a punta** añade US5 (adaptadores Kubo/Cluster)
y el mínimo de US4 (pipeline secuencial + anclaje) para publicar un dataset real
y obtener su `datasetId` desde el CID del directorio. La **reanudación completa
con clave/IV** (US4) y la **UI en dos pasos con S-02** (US6) completan la
entrega.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 → identidad → validar.
3. US2 → receta y manifiesto → validar.
4. US3 → cifrado en worker → validar (MVP P1).
5. US5 → anclaje real → validar con Docker opcional.
6. US4 → job reanudable, timeouts, clave/IV → validar.
7. US6 → publicación en dos pasos con S-02 → validar.
8. Polish → kit manual, escala 5 GB, revisión constitucional y verificación
   final.

---

## Notes

- [P] = ficheros distintos, sin dependencias pendientes.
- Los tests de cada historia deben fallar antes de la implementación.
- No se toca el legado (`client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`).
- No se modifica S-02 (`PublishDatasetForm.tsx`, `useCatalogMutations.ts`,
  contrato, índice ni tests); solo se compone el paso 2 existente.
- No se añaden dependencias fuera de `kubo-rpc-client` y `multiformats`.
- Los tests de identidad/cripto usan `// @vitest-environment node` para
  `crypto.subtle`; los de UI usan jsdom. El adaptador IndexedDB real se valida
  manualmente (no se añade `fake-indexeddb`).
- La clave y el IV nunca van al manifiesto, a IPFS ni a la cadena; se muestran
  al vendedor al completar y se borran tras la confirmación explícita; al
  cancelar se borran sin mostrarse.
- CI no genera ni descarga 5 GB: usa partes sintéticas y `partSizeBytes`
  reducido; la prueba manual máxima es de 5 GB.
- No se crea ningún commit automáticamente; T049 solo prepara el mensaje.
