# Implementation Plan: Dataset físico: cifrado, troceado e identificación (modernizado)

**Branch**: `017-dataset-cifrado-receta` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/017-dataset-cifrado-receta/spec.md`

## Summary

Modernizar S-07 Dataset físico en el cliente nuevo (`client-v2/`). El
cliente concentra el roundtrip de identidad en una única utilidad con
prefijo multihash `1220` (**A-25**), trocea a 30.000.000 bytes de texto en
claro y nombra `part_%04d.txt` preservando los umbrales 10/100/1000 de la
receta congelada, cifra cada parte con **AES-256-GCM** en un **Web Worker**
(Web Crypto nativo; Enigma descartado, stack §9), empaqueta un directorio con
un enlace por parte más un `manifest.json` que guarda la **seed literal**
(**A-15/P16b**) y sube/ancla desde el navegador contra **Kubo `:5001`** y el
**clúster IPFS `:9094`** (stack §6; **P17**, `server.js` no participa). La
subida es reanudable con timeouts, reintentos, cancelación y estado local en
IndexedDB (**A-17**). La publicación se parte en dos pasos: el paso 1 produce
el identificador del dataset; el paso 2 lo muestra en solo lectura y usa el
flujo de publicación de **S-02 intacto**. Las dependencias nuevas son
`kubo-rpc-client` y `multiformats`; el clúster se consume con un cliente
`fetch` fino para no adoptar el paquete abandonado. El legado y los tests
congelados no se tocan:
la batería base sigue 235/235.

## Technical Context

**Language/Version**: TypeScript 5.5 + React 19 + Vite 5 (cliente nuevo);
Web Crypto (`crypto.subtle`), Web Workers de módulo e IndexedDB en el
navegador; Node.js 20 para Vitest y el descifrador de referencia.

**Primary Dependencies**: existentes `ethers` 6, TanStack Query 5, React
Router 6, Tailwind 3 y Vitest 2. **Nuevas**: `kubo-rpc-client` (sustituye a
`ipfs-http-client`/`ipfs.addReadableStream` del legado; stack §6 y §9) y
`multiformats` (CID, base58, base32 y varint; ya transitiva de
`kubo-rpc-client`, aprobada como directa el 2026-12-06). El cliente del clúster
se implementa con `fetch` nativo (sin paquete), porque el único cliente JS
disponible (`ipfs-cluster-api`) es el paquete abandonado que §6/§9 mandan
sustituir. Se descartan `@cubbit/enigma`, `web-file-stream` y `bs58`.

**Storage**: Kubo guarda las partes y el directorio (bloques + directorio de
trabajo MFS durante el job); el clúster fija el directorio de forma
recursiva. IndexedDB (`cypherdream.dataset.v1`) guarda solo el estado del job
(identidad del fichero, seed, clave e IV del job, partes completadas y CIDs)
mientras está activo, y se limpia al completar o cancelar (**FR-017**). Sin
cambios en PostgreSQL ni en `catalog-api/`.

**Testing**: corredor nativo `npm test` (árbitro, 235 base) sin modificar;
Vitest para el cliente (identidad, cripto, manifiesto, pipeline, reanudación,
integración en dos pasos); integración opcional con Kubo/Cluster en Docker
que se **salta** con aviso si los servicios no responden (patrón de
`catalog-api/test/catalog-api.test.js:37-65`); descifrador de referencia y
kit manual en `validacion_manual/017-dataset-cifrado-receta/`.

**Target Platform**: Linux/WSL para desarrollo; navegador en contexto
seguro con Web Crypto, Workers e IndexedDB; Vite 5173 con proxy a Kubo y al
clúster; Kubo 5001 y Cluster REST 9094 en Docker (HTTP plano, sin TLS).

**Project Type**: web application (cliente nuevo) + almacenamiento externo
consumido; no hay contrato nuevo ni cambios de índice.

**Performance Goals**: memoria pico del cliente acotada por un múltiplo
pequeño del tamaño de parte (≈2–3× 30 MB) y **constante** respecto al tamaño
del fichero (la prueba máxima es de 5 GB y no crece la memoria); interfaz
responsiva con progreso por parte; el tiempo total depende de red y disco y no
es SLA.

**Constraints**: sin tocar el legado (`client/`, `contracts/`,
`installed_contracts/`, `migrations/`, `build/`, `server.js`, `secret.js`);
sin `server.js` en el flujo; S-02 intacto (contrato, índice y tests); receta,
nonce y manifiesto fijados por la spec; un job activo por navegador; sin
dependencias fuera de `kubo-rpc-client` y `multiformats`.

**Scale/Scope**: demo local; diseño para datasets de cientos de GB (hasta
2³²−1 partes, rechazo por encima), con validación real máxima de 5 GB; un
vendedor por prueba; una instancia de Kubo/Cluster; sin multi-tenant ni alta
disponibilidad.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principio I (comportamiento sagrado)**: cada cambio está amparado:
  **A-25** (utilidad única de identidad; decisión del negocio 2026-12-06),
  **A-15/P16b** (seed literal en manifiesto que varía el CID; acta
  2026-11-18 + decisión 2026-12-06), **A-17** (timeouts, errores y
  reanudación), **P17** (anclaje por el cliente, `server.js` fuera) y
  **stack §6/§9** (Kubo/Cluster, AES-256-GCM, descarte de Enigma). Lo no
  citado se preserva: tamaño de parte, nombres y umbrales, clave/IV
  aleatorios, roundtrip exacto y anclaje desde el cliente.
- **Principio II (tests árbitro)**: **no se modifica ningún test congelado
  ni fichero del legado**. `03-identificador` y `05-receta` siguen en verde
  porque el legado no se toca; la semántica congelada que se preserva se
  cubre con tests nuevos de Vitest. La batería base debe quedar 235/235.
- **Principio III (estrangulamiento)**: solo S-07 en `client-v2/`; no se
  reescribe S-02 ni S-05; `server.js` y `client/` intactos.
- **Principio IV (dependencias)**: se añaden `kubo-rpc-client` (aprobada en
  stack §9) y `multiformats` (ya transitiva de la anterior; aprobada como
  directa el 2026-12-06 para CID/encodings). El cliente del clúster se
  implementa con `fetch` (cero dependencia) en lugar del paquete abandonado.
  No se añade ninguna otra.
- **Principio V (idiomas)**: identificadores, tipos, ficheros de código y
  textos de interfaz en inglés; documentación, specs y commits en español de
  España.
- **Evidencia**: cada afirmación cita fichero:línea o decisión; las
  suposiciones no verificables se marcan como SUPOSICIÓN y se convierten en
  pregunta.
- **Secretos**: no se lee, imprime ni versiona `secret.js`. La clave y el IV
  del job no van al manifiesto, a IPFS ni a la cadena; se borran del
  almacenamiento local al completar o cancelar.

Resultado: **PASS**. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/017-dataset-cifrado-receta/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── dataset-format.md        # contrato de formato con S-05
│   └── client-dataset.md        # contrato interno de módulos y estados
├── checklists/
│   ├── requirements.md          # ya existente (spec)
│   └── plan.md                  # checklist de readiness del plan
└── tasks.md                     # /speckit.tasks (no lo crea el plan)
```

### Source Code (repository root)

```text
client-v2/
├── vite.config.ts                       # proxy /kubo -> 5001 y /cluster -> 9094
└── src/
    ├── lib/
    │   ├── cid.ts                       # A-25 roundtrip + normalización CIDv1→v0 (nuevo)
    │   ├── cid.test.ts
    │   ├── dataset-crypto.ts            # troceado + nonce + AES-GCM (nuevo)
    │   ├── dataset-crypto.test.ts
    │   ├── dataset-manifest.ts          # manifiesto versionado (nuevo)
    │   ├── dataset-manifest.test.ts
    │   ├── dataset-config.ts            # parte 30M, timeouts, reintentos (nuevo)
    │   ├── dataset-pipeline.ts          # orquestación, progreso, reanudación (nuevo)
    │   ├── dataset-pipeline.test.ts
    │   ├── job-store.ts                 # JobStore: IndexedDB + memoria (nuevo)
    │   ├── job-store.test.ts
    │   ├── kubo-client.ts               # kubo-rpc-client (nuevo)
    │   ├── cluster-client.ts            # fetch al Cluster REST (nuevo)
    │   └── storage.integration.test.ts  # opcional; skip sin Docker
    ├── workers/
    │   └── dataset.worker.ts            # cifrado fuera del hilo principal (nuevo)
    ├── hooks/
    │   └── useDatasetPublishJob.ts      # estado del job para la UI (nuevo)
    ├── components/
    │   └── catalog/
    │       ├── DatasetUploadStep.tsx    # paso 1: fichero + seed + progreso (nuevo)
    │       └── DatasetUploadStep.test.tsx
    └── pages/
        └── PublishDataset.tsx           # dos pasos; paso 2 reutiliza S-02 (modificar)

validacion_manual/017-dataset-cifrado-receta/
├── README.md
├── decrypt-reference.mjs                # descifrador de referencia (SC-009)
└── pruebas-ui.md
```

**Structure Decision**: se mantiene la estructura de la modernización: todo
el código nuevo vive en `client-v2/`; la única modificación de un fichero
existente es `PublishDataset.tsx` (paso 1 + paso 2), sin tocar
`PublishDatasetForm.tsx` (ya acepta el ID en solo lectura vía
`defaultDatasetId`, `PublishDatasetForm.tsx:125`) ni
`useCatalogMutations.ts` (el paso 2 reutiliza `publish`). Kubo y el clúster
se consumen a través de un proxy de Vite en desarrollo para evitar CORS y
TLS; no se modifica `docker-compose.yml`.

## Diseño técnico

### 1. Identidad única y normalización de CID (`lib/cid.ts`, A-25)

- `bytes32ToBase58(digest: Uint8Array): string`: exige 32 bytes; antepone el
  multihash `0x12 0x20` (SHA2-256, 32 B) y codifica en base58 (alfabeto
  Bitcoin). Es la semántica congelada del legado
  (`Forms.js:335`; `MyDatasets.js:36-38`; `Buyer.js:66-68`).
- `base58ToBytes32(text: string): Uint8Array`: decodifica base58, exige el
  prefijo multihash `0x12 0x20` y exactamente 32 bytes de digest; cualquier
  carácter alterado cambia los bytes o rompe la validación (roundtrip roto).
- `cidToDatasetId(cid: string): string`: usa `CID.parse(cid)` de
  `multiformats`, normaliza CIDv1 a CIDv0 cuando corresponda (códec `dag-pb`
  `0x70` y hash SHA2-256), extrae el digest de 32 bytes del multihash y
  devuelve `0x` + 64 hex. Rechaza otros códecs/hashes o longitudes con un error
  claro.
- Implementación sobre `multiformats`: `base58btc`/`base32` para los
  encodings, lectura de varints y `CID` para normalizar CIDv1→CIDv0 y aislar
  el multihash; tests de extremos (digest cero y máximo) y de identidad
  `texto → bytes → texto`. El legado no se toca.

### 2. Troceado, seed y manifiesto (`lib/dataset-crypto.ts`, `lib/dataset-manifest.ts`)

- **Troceado**: `partSizeBytes = 30_000_000` (receta congelada). Se lee con
  `Blob.slice(start, end)` + `arrayBuffer()`: solo una parte en memoria
  (`Blob.slice`/`arrayBuffer`, FR-012). `partCount = ceil(size / partSize)`;
  fichero vacío (0 B) se rechaza; > 2³²−1 partes se rechaza (índice de 4 B).
- **Nombres**: `part_${String(index).padStart(4, "0")}.txt` (0-based,
  relleno mínimo de 4). Equivale a los umbrales 10/100/1000 del legado
  (`Forms.js:414-440`) sin las cuatro ramas: `part_0000.txt` …
  `part_1000.txt`.
- **Seed**: es **obligatoria y no vacía** y se guarda **literal** en el
  manifiesto; no deriva clave ni IV (A-15/RN-44). Clave de 32 B y IV base de
  16 B se generan con
  `crypto.getRandomValues` por publicación, de modo que dos publicaciones del
  mismo fichero y seed producen CID distinto (A-15/P16b, decisión 1).
- **Manifiesto** (`lib/dataset-manifest.ts`): construye y valida el JSON del
  contrato `contracts/dataset-format.md` con al menos `schemaVersion`,
  `seed` y `encryption` (algoritmo, tamaños, tamaño/patrón/número de partes,
  bytes en claro). **Nunca** incluye clave ni IV. Campos opcionales admitidos:
  `generator`, `createdAt` (no secretos). `manifest.json` se añade al
  directorio después de las partes.

### 3. Cifrado AES-256-GCM en Web Worker (`workers/dataset.worker.ts`)

- **Clave**: `subtle.generateKey({name:"AES-GCM",length:256}, true,
  ["encrypt","decrypt"])`; se exporta a 32 B para persistir en el job
  (borrada al terminar). **IV base**: 16 B aleatorios.
- **Nonce por parte**: `Uint8Array(16)`; bytes `[0..12)` = `ivBase[0..12)`;
  bytes `[12..16)` = índice 0-based como `uint32` **big-endian**
  (`DataView.setUint32(12, index, false)`). Único por parte; la reutilización
  con la misma clave es imposible (FR-010). Los últimos 4 B del IV base
  quedan reservados y no intervienen.
- **Cifrado**: `subtle.encrypt({name:"AES-GCM", iv: nonce, tagLength:128},
  key, plaintext)`. Web Crypto devuelve `ciphertext || tag`, con el tag de
  16 B al final; el layout coincide con el contrato
  (`contracts/dataset-format.md`). `decryptPart` de referencia se usa solo en
  tests y en el descifrador de validación, no en la UI de S-07.
- **Worker**: worker de módulo (`new Worker(new URL("./dataset.worker.ts",
  import.meta.url), { type: "module" })`, import `?worker` de Vite). Mensajes:
  `init { keyRaw, ivBase }`, `part { index, buffer }` (transferible),
  `cancel`; respuestas `ready`, `part { index, ciphertext }` (transferible),
  `error`, `cancelled`. El hilo principal no cifra ni bloquea la interfaz
  (FR-011). Los buffers se transfieren (zero-copy) y se liberan tras subir.
- **Memoria**: `File.slice` de una parte → `ArrayBuffer` → worker (transfer)
  → cifrado → vuelta (transfer) → subida y liberación. Pico ≈ 2–3× el tamaño
  de parte (≈90 MB con 30 MB) con independencia del tamaño del fichero
  (FR-012, decisión 8).

### 4. Almacenamiento: Kubo y clúster (`lib/kubo-client.ts`, `lib/cluster-client.ts`)

- **Kubo** vía `kubo-rpc-client` (nueva dependencia aprobada). Base URL a
  través del proxy de Vite en desarrollo (`/kubo` → `http://127.0.0.1:5001`)
  para evitar CORS; en producción, proxy del mismo origen. Construcción
  incremental del directorio con **MFS**: `files.mkdir`, `files.write`
  (una parte por operación, `create/parents`), `files.write` del
  `manifest.json` y `files.stat(dir, { hash: true })` para obtener el CID
  estándar del directorio. Se verifica la disponibilidad de una parte ya
  anclada con `block.stat(cid)` antes de saltarla (reanudación). Al terminar
  el anclaje se limpia el directorio de trabajo (`files.rm`, recursivo).
  Alternativa evaluada: `addAll` con `wrapWithDirectory` (re-subiría partes
  al reanudar); se descarta como primaria (ver `research.md` §1).
- **Clúster**: cliente fino con `fetch` sobre la API REST
  (`POST /pins/{cid}?recursive=true` para fijar recursivamente,
  `GET /pins/{cid}` para consultar, `GET /health`/`/id` para sonda), con
  `AbortSignal` para timeouts. Sin TLS (HTTP plano, `docker-compose.yml:48-51`).
  No se adopta `ipfs-cluster-api` (abandonado; §6/§9).
- **Anclaje**: el CLIENTE sube a Kubo y fija el directorio recursivamente en
  el clúster; `server.js` no se usa (FR-013/FR-014, P17).

### 5. Pipeline, job reanudable y errores (`lib/dataset-pipeline.ts`, `lib/job-store.ts`)

- **Estado del job** (`DatasetJob`, ver `data-model.md`): `id`, huella del
  fichero (`name`, `size`, `lastModified`), `seed`, `key`/`iv` (solo local),
  `partCount`, `plaintextBytes`, mapa de partes `{ index → { cid, status,
  plaintextBytes, ciphertextBytes } }`, `directoryCid`, `anchored`, `status`,
  `error`, `attempts`, marcas de tiempo. La reanudación busca por huella +
  seed. No guarda el contenido del fichero.
- **Almacén** (`JobStore`): interfaz con implementación IndexedDB
  (`IndexedDbJobStore`, navegador) e `InMemoryJobStore` (tests). Clave de
  objeto `jobs`; base `cypherdream.dataset.v1`. Al reanudar se busca por
  huella + seed; si no existe, job nuevo desde cero (clave e IV nuevos). Al
  completar se muestran clave/IV al vendedor con confirmación y después se
  limpia; al cancelar se limpia. Los errores de cuota se muestran como error
  visible.
- **Pipeline**: bucle de partes que (1) lee y cifra la siguiente parte no
  completada, (2) la sube a Kubo, (3) registra `{cid,status}` en el job, y
  (4) emite progreso (`processedParts`, `totalParts`, `bytes`). Al acabar,
  escribe `manifest.json`, obtiene el CID del directorio, fija recursivamente
  en el clúster y marca `completed`. Reanudar omite las partes ya ancladas y
  verifica su disponibilidad.
- **Timeouts/reintentos/cancelación** (`lib/dataset-config.ts`): toda
  operación de red se envuelve en `withTimeout` con `AbortController`.
  Valores: sonda 5 s, subida de parte 120 s, directorio/manifiesto 30 s,
  pin 120 s, stat 10 s. Reintento por parte: hasta 3 intentos con backoff
  1 s, 2 s, 4 s (con jitter) solo para fallos transitorios (red/5xx/timeout);
  nunca para validación ni cancelación. Cancelar detiene el job, aborta la
  operación en curso y limpia el estado local; la interfaz nunca espera
  indefinidamente (FR-015/FR-016/FR-018).

### 6. Integración en dos pasos con S-02 (`pages/PublishDataset.tsx`)

- **Paso 1**: `DatasetUploadStep` recoge fichero y seed (no vacía); al
  terminar muestra progreso por parte, permite cancelar, devuelve el
  identificador del dataset (`cidToDatasetId(directoryCid)`) y el anclaje, y
  muestra al vendedor la clave y el IV base con confirmación explícita de
  guardado antes de borrarlos del estado local.
- **Paso 2**: se monta `PublishDatasetForm` con `defaultDatasetId={id}`
  (el campo queda `readOnly`, `PublishDatasetForm.tsx:125`) y el mismo
  `onSubmit` que llama a `publish` de `useCatalogMutations`
  (`useCatalogMutations.ts:131-150`), con precio, metadatos y validaciones de
  S-02 sin cambios. Un fallo del paso 1 permite reanudar/reiniciar sin crear
  un registro de catálogo a medias.
- **S-02 intacto**: no se cambia `PublishDatasetForm.tsx`,
  `useCatalogMutations.ts`, el contrato, el índice ni sus tests; solo se
  compone el paso 2 existente.

### 7. Contrato con S-05

- El formato queda fijado en `contracts/dataset-format.md`: algoritmo, clave
  32 B, IV base 16 B, nonce por parte, tag 16 B, layout `ciphertext || tag`,
  tamaño/nombres de parte y `manifest.json` con `schemaVersion`, `seed` y
  descriptor de cifrado. S-05 descarga/descifra; S-07 no implementa la
  descarga ni el descifrado de comprador (FR-022/FR-023).

### 8. Tests y árbitro

- **Identidad (Vitest, entorno Node)**: roundtrip con digests aleatorios,
  cero y máximo; prefijo `1220`; carácter alterado rompe el roundtrip;
  CIDv0 conocido; CIDv1 construido desde el mismo multihash se normaliza al
  mismo digest; extracción `0x` + 64 hex; rechazo de códec/longitud.
- **Cripto/manifiesto (Vitest, entorno Node)**: fronteras de parte y nombres
  en 9/10/11, 99/100/101, 999/1000/1001; derivación del nonce (12 B + índice
  big-endian, unicidad, índice 0/1/2³²−1); `ciphertext || tag` (longitud
  = claro + 16); descifrado de referencia correcto y fallo al manipular;
  manifiesto con seed literal y sin clave/IV; misma entrada con seed distinta
  produce manifiesto (y CID) distinto; clave/IV aleatorios no derivados de la
  seed.
- **Pipeline (Vitest con mocks)**: procesa una parte a la vez y la memoria no
  crece con el número de partes; reanudación por huella + seed omite y verifica
  partes ancladas; reintento solo de pendientes; timeout → error visible;
  cancelar limpia; al completar se muestran clave/IV y se borran tras la
  confirmación; obtención del CID del directorio y pin recursivo (cliente Kubo
  y clúster simulados); progreso por parte; seed vacía rechazada.
- **Integración opcional (Docker)**: `storage.integration.test.ts` publica un
  fichero pequeño con Kubo/Cluster reales; si las sondas de salud fallan en
  un tiempo corto, el test se **salta** con motivo (patrón
  `catalog-api/test/catalog-api.test.js:37-65`). No descarga 5 GB: los casos
  de escala usan `partSizeBytes` reducido y lectores sintéticos (ver
  `research.md` §9); la prueba manual máxima es de 5 GB.
- **Integración S-02 (Vitest)**: completar el paso 1 produce un identificador;
  el paso 2 lo muestra en solo lectura y llama al `publish` existente con el
  mismo ID; los tests de S-02 siguen en verde.
- **Árbitro**: `npm test` (raíz) debe quedar **235/235** sin modificar ningún
  test congelado ni el legado. `03-identificador-roundtrip.test.js` y
  `05-receta-dataset.test.js` siguen intactos porque el legado no se toca.
- **Manual**: `validacion_manual/017-dataset-cifrado-receta/` con
  `decrypt-reference.mjs` (clave/IV fijos, fichero pequeño, reconstrucción y
  descifrado, SC-009) y `pruebas-ui.md` (publicar, verificar
  CID/manifiesto, fallo/reanudación/cancelación, dos pasos y una prueba de
  escala de hasta 5 GB).

### 9. Orden de implementación

1. Utilidad de identidad `cid.ts` + tests (A-25).
2. Troceado, nonce y manifiesto `dataset-crypto.ts`/`dataset-manifest.ts` +
   tests; descifrador de referencia.
3. `dataset-config.ts`, `job-store.ts` (interfaz + memoria + IndexedDB) +
   tests.
4. Worker de cifrado y adaptadores `kubo-client.ts`/`cluster-client.ts`.
5. `dataset-pipeline.ts` + tests con mocks; integración opcional Docker.
6. Proxy de Vite, `useDatasetPublishJob`, `DatasetUploadStep` y paso 1/2 en
   `PublishDataset.tsx`; tests de integración S-02.
7. Kit manual y quickstart.
8. Verificación completa: árbitro 235/235, Vitest, `tsc -b`, `git diff` del
   legado vacío, `git diff --check`.

## Complexity Tracking

No hay violaciones constitucionales que justificar. Las dependencias nuevas
(`kubo-rpc-client` y `multiformats`) están aprobadas (stack §9 y decisión del
negocio 2026-12-06; `multiformats` ya es transitiva). El cliente del clúster se
implementa con `fetch` para evitar añadir un paquete abandonado. La complejidad
(worker + IndexedDB + adaptadores) está exigida por A-17 y la decisión 8
(memoria acotada y reanudación).

## Riesgos y mitigaciones

- **CORS/HTTP RPC de Kubo en navegador**: se resuelve con proxy de Vite
  (`/kubo`, `/cluster`) del mismo origen; si se llama directo, habría que
  configurar CORS en Kubo. Se verifica en el quickstart.
- **API exacta de `kubo-rpc-client`**: se decide MFS (`files.*`) para
  construir el directorio de forma incremental y reanudable; `addAll` queda
  como alternativa. La base URL y el endpoint `/api/v0` se confirman en la
  primera tarea de integración.
- **Cliente del clúster**: no hay cliente JS mantenido; se usa `fetch` sobre
  la API REST documentada. Se cubre con integración Docker opcional.
- **Web Crypto en Vitest**: jsdom puede no exponer `crypto.subtle`; los
  tests de cripto/identidad se ejecutan en entorno Node o inyectan
  `webcrypto` en setup. La lógica de worker se prueba por sus funciones
  puras, no por el worker real.
- **IndexedDB en tests**: jsdom no implementa IndexedDB; la lógica se prueba
  con `InMemoryJobStore`; el adaptador IndexedDB se valida manualmente en el
  navegador (sin añadir `fake-indexeddb`).
- **Seguridad del job local**: la clave/IV se guardan mientras el job está
  activo; al completar se muestran al vendedor con confirmación y se borran;
  al cancelar se borran. Si el usuario limpia el almacenamiento o no guarda la
  clave/IV, el dataset no podrá entregarse. Nunca se publican en IPFS,
  manifiesto ni cadena.
- **Cancelación de subida en curso**: si el RPC no aborta a mitad de un
  `add`, se deja de programar la siguiente parte, se aborta la sonda y se
  limpia el estado; el bloque parcial puede quedar en Kubo sin pin, sin
  afectar al dataset.
- **Encodings**: se usa `multiformats` (aprobada como directa) para CID,
  base58, base32 y varint; se evita código propio de encodings.
- **Tests de escala**: CI no genera 5 GB; usa tamaños sintéticos con
  `partSizeBytes` reducido y verifica estructuralmente que solo hay una parte
  en vuelo y que el job solo guarda metadatos; la prueba manual máxima es de
  5 GB.

## Re-evaluación constitucional post-diseño

- El diseño solo cambia comportamiento en lo amparado por A-15/P16b, A-17,
  A-25, P17 y stack §6/§9; preserva receta, claves aleatorias y roundtrip.
- No se modifica ningún test congelado ni fichero del legado; S-02 se
  reutiliza sin cambios.
- Se añaden `kubo-rpc-client` y `multiformats`; el clúster no añade paquete.
- La clave y el IV no se publican; se muestran al vendedor al completar y se
  borran del almacenamiento local tras su confirmación.
- El flujo no usa `server.js` y permanece en el cliente nuevo.

Resultado: **PASS**.
