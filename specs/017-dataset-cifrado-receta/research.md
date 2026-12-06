# Research: Dataset físico: cifrado, troceado e identificación (modernizado)

Fecha: 2026-12-06. Resuelve las incógnitas del `Technical Context` de
`plan.md` antes de fijar el diseño. Cada decisión cita su evidencia o su
decisión de negocio. El dominio de origen es la spec inversa
`specs/007-dataset-cifrado-receta/spec.md`; las decisiones de negocio y stack
están en la spec de destino `specs/017-dataset-cifrado-receta/spec.md`,
`registro-de-anomalias.md` (A-15, A-17, A-25) y
`decisiones-de-diseno-stack.md` §6 y §9.

## 1. `kubo-rpc-client`: añadir partes y construir el directorio

- **Pregunta**: ¿cómo añadir cada parte y montar un directorio que conserve
  los nombres/enlaces y devuelva el CID estándar del directorio, sin cargar
  todas las partes a la vez y permitiendo reanudar?
- **Opciones**:
  1. **MFS (Mutable File System)**: `files.mkdir(dir, { parents: true })`,
     `files.write(dir + "/" + name, bytes, { create: true, parents: true })`
     por parte, `files.write(dir + "/manifest.json", ...)` y
     `files.stat(dir, { hash: true })` → `{ cid }`. Es incremental: cada parte
     se escribe una vez y el directorio acumula enlaces con su nombre de
     fichero. La reanudación salta las partes ya presentes y verifica con
     `block.stat(cid)`.
  2. **`addAll` con `wrapWithDirectory: true`**: se le pasa un iterable de
     `{ path, content }`; emite `{ path, cid }` y, al final, la entrada del
     directorio (`path === ""`). Para reanudar habría que volver a pasar todas
     las partes (aunque Kubo deduplique bloques, se reenvían bytes).
  3. **`object.patch.addLink` desde un directorio vacío**: es lo que hacía el
     legado (`Forms.js:313-322`, base `QmUNLL…`, enlace `size: 37`), pero el
     endpoint está deprecado en Kubo reciente; no es una base mantenida.
- **Decisión**: **(1) MFS**. Se escribe una parte por operación (≤30 MB),
  el directorio se construye incrementalmente y su CID se obtiene con
  `files.stat(..., { hash: true })`. Tras el pin recursivo en el clúster se
  limpia el directorio de trabajo con `files.rm(dir, { recursive: true })`.
  `addAll` queda documentado como alternativa si MFS no estuviera disponible.
- **Rationale**: cumple FR-005 (directorio con un enlace por parte y
  `manifest.json`, CID estándar de Kubo) y FR-016 (reanudar sin re-subir).
  El CID del directorio resultante es el CID estándar `dag-pb` de Kubo; no se
  exige el CID histórico del legado (decisión 4 de la spec).
- **Evidencia**: legado `Forms.js:300-346` (directorio vacío + `addLink` +
  `pin.add` del clúster + extracción del id) y `Forms.js:383-464` (subida de
  cada parte). El cliente nuevo usa `kubo-rpc-client` aprobado (stack §6/§9,
  `decisiones-de-diseno-stack.md:193-194`) en lugar de
  `ipfs.addReadableStream` (`Forms.js:387`).
- **Base URL**: se usará el proxy de Vite (ver §2); la forma exacta del
  constructor (`{ url }` con o sin `/api/v0`) se confirma en la primera tarea
  de integración con una sonda `id()`.

## 2. CORS y HTTP RPC de Kubo para el navegador

- **Pregunta**: el cliente corre en el navegador (`http://localhost:5173`) y
  Kubo expone el RPC en `http://127.0.0.1:5001`; ¿cómo se evita el bloqueo
  CORS sin abrir la API?
- **Opciones**:
  1. Configurar en Kubo `API.HTTPHeaders.Access-Control-Allow-Origin`,
     `Allow-Methods` y `Allow-Headers` para el origen de Vite.
  2. Proxy del mismo origen en Vite: `/kubo` → `http://127.0.0.1:5001`
     (y `/cluster` → `http://127.0.0.1:9094`), con `rewrite` que quita el
     prefijo. El navegador solo habla con el origen de la app.
- **Decisión**: **(2) proxy de Vite en desarrollo** (y proxy equivalente en
  producción). No se modifica `docker-compose.yml`. La configuración de CORS
  de Kubo (1) se documenta como requisito si se llamara directo.
- **Rationale**: mismo patrón ya usado para el índice
  (`vite.config.ts` proxy `/catalog-api` → `3002`,
  `specs/014-catalogo-publicacion-precio/plan.md:366`); evita CORS y no
  expone la API de Kubo a otros orígenes. El RPC de Kubo usa `/api/v0`; el
  `rewrite` deja pasar esa ruta al destino.
- **Evidencia**: Kubo en `docker-compose.yml:25-40` publica `5001`; el
  clúster en `:42-65` publica `9094` con `CLUSTER_RESTAPI_TLS: "0"`
  (`docker-compose.yml:48-51`). El legado hablaba directo por HTTP
  (`client/src/ipfs.js:4-11`), pero no era navegador con CORS moderno.

## 3. Cliente de IPFS Cluster: pin recursivo sin TLS

- **Pregunta**: ¿cómo fijar recursivamente el directorio en el clúster desde
  el navegador, sin TLS y sin adoptar un paquete abandonado?
- **Opciones**:
  1. `ipfs-cluster-api` (el que usa el legado, `client/src/ipfs.js:2,11` y
     `server.js:5-6`): está abandonado; stack §6/§9 manda sustituirlo.
  2. Un cliente oficial moderno: no hay uno mantenido para navegador; el
     paquete histórico depende de utilidades Node antiguas.
  3. Cliente fino propio con `fetch` sobre la API REST del clúster:
     `POST {base}/pins/{cid}?recursive=true` para fijar, `GET {base}/pins/{cid}`
     para consultar, `GET {base}/health` (o `/id`) para la sonda.
- **Decisión**: **(3)**. `cluster-client.ts` envuelve `fetch` con
  `AbortSignal` y valida la respuesta; no añade dependencia. El pin es
  recursivo, por lo que las partes quedan incluidas al fijar el directorio.
- **Rationale**: cumple FR-013 (anclaje recursivo desde el cliente) y evita
  una dependencia abandonada (Principio IV); cero paquetes nuevos para el
  clúster. La API REST en HTTP plano encaja con `CLUSTER_RESTAPI_TLS: "0"`
  (`docker-compose.yml:48-51`).
- **Evidencia**: el legado fija con `ipfsCluster.pin.add(dirHash, ...)` sin
  recursivo explícito (`Forms.js:328-333`); `server.js:20-25` usa el mismo
  cliente abandonado. §6 describe el clúster de pruebas como Kubo +
  `ipfs/ipfs-cluster` (`decisiones-de-diseno-stack.md:131-147`).

## 4. Lectura por trozos de `File`/`Blob` sin cargar el fichero entero

- **Pregunta**: ¿cómo leer un fichero de cientos de GB sin materializarlo en
  memoria?
- **Decisión**: `File.slice(start, end)` devuelve un `Blob` perezoso; se
  convierte solo esa rebanada con `await blob.arrayBuffer()`. El bucle avanza
  `start += partSizeBytes` hasta `file.size`. Nunca se llama
  `file.arrayBuffer()` sobre el fichero completo. En tests se usa un
  `Blob`/`Uint8Array` sintético y `partSizeBytes` reducido.
- **Rationale**: FR-012 exige memoria acotada por parte; `Blob.slice` no lee
  el resto del fichero. El legado usaba `WebFileStream.create_read_stream`
  (`Forms.js:364`), descartado (stack §9).
- **Memoria**: en vuelo hay como mucho una parte en claro (≤30 MB) y su
  ciphertext (≤30 MB + 16 B), más la copia de la petición HTTP; se transfiere
  el `ArrayBuffer` al worker y de vuelta para liberar el hilo principal.
- **Evidencia**: `File`/`Blob` del navegador; Node 20 expone `Blob`/`File`
  para tests.

## 5. Web Crypto AES-GCM en Worker y en Node/Vitest

- **Pregunta**: ¿cómo cifrar por parte en el navegador y probarlo en Node sin
  depender de APIs DOM?
- **Decisión**:
  - Navegador: en un **Web Worker de módulo**, `crypto.subtle.generateKey`,
    `exportKey`/`importKey` (`raw`) y `crypto.subtle.encrypt` con
    `{ name: "AES-GCM", iv: nonce16, tagLength: 128 }`. Web Crypto devuelve
    `ciphertext || tag` (16 B al final), que es exactamente el layout del
    contrato.
  - Nonce de 16 B: primeros 12 B del IV base + índice `uint32` big-endian en
    los 4 últimos (`DataView.setUint32(12, index, false)`).
  - Tests: la lógica pura (`buildNonce`, `splitRanges`, `encryptPart`,
    `decryptPart`) vive en `lib/dataset-crypto.ts` y se ejecuta en entorno
    **Node** de Vitest (`// @vitest-environment node`) o con un setup que
    asigna `globalThis.crypto` desde `node:crypto` (`webcrypto`). El worker
    solo orquesta; no se prueba el worker real en unitarios.
- **Rationale**: FR-009/FR-010/FR-011; Enigma descartado (stack §9); el worker
  mantiene la interfaz responsiva.
- **Evidencia**: legado `Enigma.AES` y `Enigma.Random.bytes(16)`
  (`Forms.js:349-365`) se sustituyen; el contrato del nonce está fijado en
  `spec.md:49-58` y en `contracts/dataset-format.md`.
- **Riesgo**: jsdom puede no tener `crypto.subtle`; se resuelve con entorno
  Node para los tests de cripto.

## 6. IndexedDB para estado reanudable y límites

- **Pregunta**: ¿dónde se guarda el estado del job para reanudar y cuánto
  ocupa?
- **Decisión**: IndexedDB nativa, base `cypherdream.dataset.v1`, almacén
  `jobs` con `keyPath: "id"`. El registro guarda solo metadatos: huella del
  fichero + seed, clave/IV del job (32 B + 16 B), `partCount`,
  `plaintextBytes`, mapa `index → { cid, status, plaintextBytes,
  ciphertextBytes }`, `directoryCid`, `anchored`, `status`, `error`,
  `attempts` y marcas de tiempo. **No** guarda contenido. Se abstrae con una
  interfaz `JobStore`; `InMemoryJobStore` para tests e `IndexedDbJobStore`
  para el navegador.
- **Rationale**: FR-016/FR-017. Incluso 3334 partes (100 GB / 30 MB, cálculo de
  diseño; la prueba máxima es 5 GB) ocupan
  unos cientos de KB de metadatos, muy por debajo de la cuota típica. La
  clave/IV se muestran al vendedor al completar (con confirmación) y se borran;
  al cancelar se borran. Si se borra el almacenamiento, el job no se puede
  reanudar y se reinicia con clave/IV nuevos.
- **Evidencia**: FR-017 (`spec.md:405-409`); A-17 (reanudación,
  `registro-de-anomalias.md:366-376`).
- **Límite**: IndexedDB puede fallar por cuota o modo privado; se captura y
  se muestra un error visible, sin bloquear el flujo (el job no sería
  reanudable).

## 7. Timeouts, reintentos y cancelación

- **Pregunta**: ¿cómo garantizar que la interfaz nunca espera
  indefinidamente (A-17)?
- **Decisión**:
  - `withTimeout(promise, ms, label)` con `AbortController`; cada operación
    de red usa un `signal`. Valores en `lib/dataset-config.ts`: sonda 5 s,
    subida de parte 120 s, manifiesto/directorio 30 s, pin 120 s, stat 10 s.
  - Reintentos por parte: hasta 3 intentos, backoff 1 s/2 s/4 s con jitter,
    solo para fallos transitorios (red, 5xx, timeout); no para validación ni
    cancelación.
  - Cancelación: `AbortController` de nivel de job; se aborta la operación en
    curso, se deja de programar la siguiente parte y se limpia el estado
    local. El estado pasa a `cancelled` con mensaje visible.
  - Si Kubo/Cluster no responden, la sonda falla rápido y el paso 1 muestra
    un error con botón de reintento.
- **Rationale**: FR-015/FR-016/FR-018; A-17 describe el cuelgue actual
  (`Forms.js:442-447, 470-479, 484-500`; sola consola y espera indefinida).
- **Evidencia**: legado `Forms.js:470-499` usa `setInterval` sin timeout ni
  cancelación; se sustituye por promesas con timeout y `AbortSignal`.

## 8. Normalización CIDv1/CIDv0 y extracción del multihash (A-25)

- **Pregunta**: Kubo puede devolver CIDv0 (`Qm…`) o CIDv1 (`b…`); el ID del
  dataset es el digest SHA2-256 de 32 B con prefijo multihash `1220`; ¿cómo
  se normaliza y extrae con `multiformats`?
- **Decisión**: utilidad única `lib/cid.ts`:
  - `bytes32ToBase58(digest)` antepone `0x12 0x20` y codifica base58.
  - `base58ToBytes32(text)` decodifica, valida prefijo y longitud.
  - `cidToDatasetId(cid)`:
    - `CID.parse(cid)` de `multiformats`;
    - acepta CIDv0 y CIDv1; exige códec `dag-pb` (`0x70`) y hash SHA2-256;
    - extrae el digest de 32 B del multihash; rechaza códec/hash/longitud
      distintos.
    - Devuelve `0x` + 64 hex.
  - Se usa `multiformats` (aprobada como dependencia directa el 2026-12-06;
    ya transitiva de `kubo-rpc-client`) para `CID`, `base58btc`, `base32` y la
    lectura de varints; **no** se añade `bs58`.
- **Rationale**: FR-001/FR-002 y A-25 (una sola utilidad, no diez copias:
  `MyDatasets.js:34-38`, `MyDeals.js:49-53`, `Buyer.js:64-68`, etc.). La
  semántica congelada del roundtrip se preserva (`03-identificador`, 7
  tests, sin tocar el legado).
- **Evidencia**: legado `Buyer.js:66-68` (`"1220" + bytes32Hex.slice(2)` +
  `bs58.encode`) y `Buyer.js:111` (`bs58.decode(id).slice(2)`); A-25
  (`registro-de-anomalias.md:496-507`). El contrato moderno exige CID
  estándar de Kubo y no igualdad con el legado (decisión 4,
  `spec.md:118-122,161-163`).

## 9. Probar memoria acotada con un máximo de 5 GB

- **Pregunta**: ¿cómo se demuestra en CI el comportamiento a 5 GB sin
  generar/descargar 5 GB?
- **Decisión**:
  - **Unitarios**: `partSizeBytes` configurable (por defecto 30 000 000) para
    que los tests usen partes de pocos bytes y un fichero sintético; se
    cruzan las fronteras 10/100/1000 y 2³²−1 sin ficheros grandes.
  - **Cota de memoria estructural**: el pipeline consume un iterador asíncrono
    de partes y nunca concatena; un test instrumenta el número máximo de
    partes en vuelo (≤1) y comprueba que el job solo guarda metadatos,
    no contenido.
  - **Mocks de red**: `kubo-client` y `cluster-client` simulados; se verifica
    orden de operaciones, reanudación y pin recursivo sin servicios.
  - **Integración opcional**: con Docker, un fichero pequeño contra Kubo y
    Cluster reales; se salta si las sondas de salud no responden (patrón
    `catalog-api/test/catalog-api.test.js:37-65`).
  - **Manual**: el quickstart documenta publicar un fichero real y observar
    memoria/tiempo; no se ejecuta en CI.
- **Rationale**: SC-003/SC-004/SC-005 se verifican por invariantes
  estructurales y mocks; un test de 5 GB real sería inviable en CI y la prueba
  manual máxima es de 5 GB.
- **Evidencia**: la decisión 8 fija memoria acotada por parte
  (`spec.md:421-425`); la spec de origen congela el tamaño de parte
  (`specs/007-.../spec.md:45-48`).

## 10. Dependencias: qué se añade y qué se descarta

- **Se añaden**: `kubo-rpc-client` (reemplaza `ipfs-http-client`, stack §6 y
  §9: `decisiones-de-diseno-stack.md:143-146,193-194`) y `multiformats`
  (CID/encodings, ya transitiva de `kubo-rpc-client`; aprobada como directa el
  2026-12-06).
- **No se añade**: cliente del clúster (se implementa con `fetch`, §3);
  `bs58` (lo cubre `multiformats`, §8); `fake-indexeddb` (tests con
  `InMemoryJobStore`, §6); `web-file-stream` (se usa `Blob.slice`, §4).
- **Se descartan**: `@cubbit/enigma`, `web-file-stream`, `ipfs-http-client`,
  `ipfs-cluster-api` (stack §9:
  `decisiones-de-diseno-stack.md:198-200`).
- **Rationale**: Principio IV; solo se añade lo aprobado y estrictamente
  necesario.

## 11. Riesgos abiertos

- **API de `kubo-rpc-client`**: la forma de la URL base y la disponibilidad de
  `files.*` se confirman con una sonda `id()`/`files.mkdir` antes de fijar el
  adaptador; si MFS no estuviera disponible, se usa `addAll`
  `wrapWithDirectory` (con re-subida al reanudar, documentada).
- **CORS directo**: sin proxy, Kubo debe permitir el origen de Vite; se
  resuelve con proxy (§2).
- **Cluster sin cliente mantenido**: el contrato REST se cubre con la
  integración Docker opcional; si cambia la API, se ajusta el wrapper.
- **Web Crypto/IndexedDB en jsdom**: tests en entorno Node y `JobStore` en
  memoria; el adaptador real se valida en el quickstart.
- **Seguridad**: clave/IV solo en el job local; se muestran al vendedor al
  completar (con confirmación) y se borran; al cancelar se borran. Nunca en
  manifiesto/IPFS/cadena (FR-017).
- **Cancelación de `add` en curso**: se documenta que un bloque parcial puede
  quedar sin pin; no afecta al dataset terminado.
