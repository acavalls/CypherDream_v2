# Contrato del cliente nuevo — dataset físico (S-07)

Fecha: 2026-12-06. Comportamiento que exponen los módulos nuevos de
`client-v2/` para trocear, cifrar, subir, anclar, reanudar y publicar en dos
pasos. No es una frontera de seguridad: la verdad del almacenamiento son Kubo y
el clúster; la UI decide qué ofrecer y muestra errores explícitos.

## 1. Identidad — `client-v2/src/lib/cid.ts`

```ts
bytes32ToBase58(digest: Uint8Array): string
base58ToBytes32(text: string): Uint8Array
cidToDatasetId(cid: string): string        // "0x" + 64 hex
```

- `bytes32ToBase58`: exige 32 B; antepone `0x12 0x20`; base58 Bitcoin.
- `base58ToBytes32`: decodifica; exige prefijo `0x12 0x20` y 32 B de digest.
- `cidToDatasetId`: usa `CID.parse` de `multiformats`; normaliza CIDv1
  (`dag-pb`, SHA2-256) y extrae el digest. Rechaza códec/hash/longitud
  distintos con error claro.
- Invariantes: roundtrip exacto (incluidos digest cero y máximo); un carácter
  alterado rompe la conversión; el ID es el digest del CID, no un hash del CID.
- Dependencia: `multiformats` (aprobada como directa el 2026-12-06) para CID,
  base58, base32 y varint; no se añade `bs58`.

## 2. Cripto y manifiesto — `lib/dataset-crypto.ts`, `lib/dataset-manifest.ts`

```ts
buildNonce(ivBase: Uint8Array, index: number): Uint8Array      // 16 B
splitRanges(size: number, partSizeBytes: number): PartRange[]
partName(index: number): string                                // part_%04d.txt
encryptPart(key: CryptoKey, nonce: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array>
decryptPart(key: CryptoKey, nonce: Uint8Array, payload: Uint8Array): Promise<Uint8Array> // solo referencia/tests
buildManifest(params: ManifestParams): DatasetManifest
validateManifest(value: unknown): DatasetManifest              // lanza si no cumple
```

- `buildNonce`: `ivBase[0..12)` ‖ `uint32_be(index)`.
- `splitRanges`: `partCount = ceil(size / partSize)`, rechaza `size === 0` y
  `partCount > 2^32-1`; rangos `[start, end)` con la última menor.
- `partName`: `part_${String(index).padStart(4,"0")}.txt`.
- `encryptPart`: AES-256-GCM (`tagLength: 128`); devuelve `ciphertext || tag`.
- `decryptPart`: descifra y valida el tag; **no** forma parte de la UI de S-07,
  solo de tests y del descifrador de referencia (SC-009).
- `buildManifest`/`validateManifest`: campos de `contracts/dataset-format.md`;
  nunca clave ni IV.

## 3. Job y persistencia — `lib/job-store.ts`

```ts
interface JobStore {
  save(job: DatasetJob): Promise<void>
  load(id: string): Promise<DatasetJob | null>
  findByFingerprint(fp: FileFingerprint, seed: string): Promise<DatasetJob | null>
  delete(id: string): Promise<void>
  clearSensitive(id: string): Promise<void>   // borra keyBytes e ivBase
}
```

- `IndexedDbJobStore`: base `cypherdream.dataset.v1`, almacén `jobs`
  (`keyPath: "id"`); solo metadatos (ver `data-model.md`).
- `InMemoryJobStore`: implementación para tests (jsdom no trae IndexedDB).
- `fileFingerprint(file: File)` = `{ name, size, lastModified }`; la búsqueda
  de reanudación combina la huella con la seed.
- Errores de cuota/almacenamiento se propagan como error visible; nunca se
  inventa estado.

## 4. Adaptadores de almacenamiento

### 4.1 Kubo — `lib/kubo-client.ts`

```ts
interface KuboClient {
  health(): Promise<void>                        // id()/version() con timeout
  ensureDirectory(path: string): Promise<void>   // files.mkdir
  writePart(path: string, bytes: Uint8Array): Promise<void> // files.write
  writeManifest(path: string, json: Uint8Array): Promise<void>
  directoryCid(path: string): Promise<string>    // files.stat(hash:true)
  blockAvailable(cid: string): Promise<boolean>  // block.stat
  removeDirectory(path: string): Promise<void>   // files.rm recursive
}
```

- Implementado con `kubo-rpc-client` (dependencia aprobada) vía proxy
  `/kubo` del mismo origen (ver `research.md` §1–§2).
- Construcción incremental con MFS; el CID del directorio es el estándar de
  Kubo.
- La reanudación consulta `blockAvailable` antes de saltar una parte anclada.

### 4.2 Clúster — `lib/cluster-client.ts`

```ts
interface ClusterClient {
  health(): Promise<void>                        // GET /health o /id
  pinRecursive(cid: string): Promise<void>       // POST /pins/{cid}?recursive=true
  status(cid: string): Promise<PinStatus>         // GET /pins/{cid}
}
```

- `fetch` nativo con `AbortSignal`; HTTP plano, sin TLS
  (`docker-compose.yml:48-51`); sin paquete nuevo (el histórico
  `ipfs-cluster-api` está abandonado, stack §6/§9).
- `pinRecursive` incluye las partes al fijar el directorio.

## 5. Pipeline — `lib/dataset-pipeline.ts`

```ts
interface PublishJobInput {
  file: File
  seed: string
  partSizeBytes?: number          // por defecto 30_000_000; reducido en tests
  resumeJobId?: string
}

interface PublishJobEvents {
  onProgress(p: { processedParts: number; totalParts: number; bytes: number }): void
  onStatus(status: JobStatus): void
  onError(error: Error): void
}

publishDataset(input, deps, events, signal): Promise<PublishStep1Result>
```

- Bucle secuencial: leer una parte (`File.slice` + `arrayBuffer`) → worker →
  subir a Kubo → registrar en el job → emitir progreso.
- Al terminar: escribir `manifest.json`, obtener `directoryCid`, `pinRecursive`,
  marcar `awaiting_key_confirmation`, mostrar clave/IV al vendedor y, tras su
  confirmación explícita, borrar clave/IV y el estado local y marcar
  `completed`.
- Reanudar: cargar job por huella + seed, omitir partes `anchored` verificadas
  y continuar desde la primera pendiente.
- Cancelar: `signal` aborta la operación en curso, detiene el bucle y limpia el
  estado local.
- Dependencias inyectadas (`KuboClient`, `ClusterClient`, `JobStore`, worker)
  para poder probar con mocks y con `InMemoryJobStore`.

## 6. Worker — `workers/dataset.worker.ts`

Mensajes (transferibles entre hilos):

```text
main → worker:  { type: "init", keyRaw: ArrayBuffer, ivBase: ArrayBuffer }
                { type: "part", index: number, buffer: ArrayBuffer }
                { type: "cancel" }
worker → main:  { type: "ready" }
                { type: "part", index: number, ciphertext: ArrayBuffer }
                { type: "error", message: string }
                { type: "cancelled" }
```

- El worker importa la clave en cada mensaje `init` y cifra una parte por
  mensaje; no retiene contenido entre partes.
- `cancel` detiene el procesamiento de partes posteriores.
- En tests no se arranca el worker real: se prueban las funciones puras de
  `dataset-crypto.ts`.

## 7. Configuración — `lib/dataset-config.ts`

| Constante | Valor |
|---|---|
| `PART_SIZE_BYTES` | `30_000_000` |
| `HEALTH_TIMEOUT_MS` | `5_000` |
| `PART_UPLOAD_TIMEOUT_MS` | `120_000` |
| `DIRECTORY_TIMEOUT_MS` | `30_000` |
| `PIN_TIMEOUT_MS` | `120_000` |
| `STAT_TIMEOUT_MS` | `10_000` |
| `MAX_PART_ATTEMPTS` | `3` |
| `RETRY_BACKOFF_MS` | `[1_000, 2_000, 4_000]` |

- Toda operación de red va envuelta en `withTimeout` con `AbortController`.
- Reintento solo para fallos transitorios (red/5xx/timeout); nunca para
  validación ni cancelación.

## 8. UI en dos pasos — `pages/PublishDataset.tsx`

- **Paso 1**: `DatasetUploadStep` (fichero + seed no vacía) usa
  `useDatasetPublishJob`; muestra progreso por parte, cancelar, reintentar y,
  al terminar, el `datasetId`, el anclaje y la clave/IV base con una
  confirmación explícita de guardado antes de borrarlos.
- **Paso 2**: `PublishDatasetForm` con `defaultDatasetId={datasetId}` (campo en
  solo lectura, `PublishDatasetForm.tsx:125`) y `onSubmit` que llama al
  `publish` existente de `useCatalogMutations`
  (`useCatalogMutations.ts:131-150`). Precio, metadatos y validaciones de S-02
  sin cambios.
- Un fallo del paso 1 no crea registro de catálogo; se puede reanudar o
  reiniciar.
- **S-02 intacto**: no se modifican `PublishDatasetForm.tsx`,
  `useCatalogMutations.ts`, el contrato, el índice ni sus tests.

## 9. Errores y fronteras

- Fichero vacío, seed vacía, > 2³²−1 partes, navegador sin
  Web Crypto/Workers/IndexedDB → error visible; no se inicia el job.
- Kubo/Cluster no disponibles o timeout → error visible con reintento; nunca
  espera indefinida.
- Parte fallida → reintento acotado; reanudación omite lo anclado.
- Almacenamiento local borrado → el job se reinicia con clave/IV nuevos.
- La clave/IV se muestran al vendedor al completar el paso 1, con confirmación
  explícita de guardado; después se borran. Nunca se publican. Al cancelar se
  borran sin mostrarse.
- `server.js` no se usa en ningún camino (P17).

## 10. Evidencia

- `client-v2/src/lib/cid.ts`, `dataset-crypto.ts`, `dataset-manifest.ts`,
  `dataset-config.ts`, `dataset-pipeline.ts`, `job-store.ts`,
  `kubo-client.ts`, `cluster-client.ts`
- `client-v2/src/workers/dataset.worker.ts`
- `client-v2/src/hooks/useDatasetPublishJob.ts`
- `client-v2/src/components/catalog/DatasetUploadStep.tsx`
- `client-v2/src/pages/PublishDataset.tsx`
- `client-v2/src/components/catalog/PublishDatasetForm.tsx:125` (ID en solo
  lectura, sin cambios)
- `client-v2/src/hooks/useCatalogMutations.ts:131-150` (publicación S-02, sin
  cambios)
- Tests: `cid.test.ts`, `dataset-crypto.test.ts`, `dataset-manifest.test.ts`,
  `dataset-pipeline.test.ts`, `job-store.test.ts`, `DatasetUploadStep.test.tsx`,
  `storage.integration.test.ts` (opcional).
