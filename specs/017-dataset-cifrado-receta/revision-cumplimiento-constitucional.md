# Revisión de cumplimiento constitucional — S-07 Dataset físico (Fase 6)

**Feature**: `017-dataset-cifrado-receta` · **Fecha**: 2026-12-06 ·
**Resultado**: **PASS**

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`,
fase de modernización). Los commits se crearon con confirmación explícita del
usuario (ver §5); este informe documenta el estado con el que el módulo se
cerró y se mergeó.

## 1. Alcance y decisiones que amparan los cambios

Los cambios se limitan a S-07 en `client-v2/` y al kit manual. Cada cambio
observable está amparado por una decisión registrada (Principio I):

| Cambio | Decisión autorizante |
|---|---|
| Utilidad única de identidad y extracción del digest del CID (CIDv1→CIDv0) | A-25 + decisión de negocio 2026-12-06 |
| Seed literal en `manifest.json` que varía el CID sin derivar clave/IV | A-15/P16b (acta 2026-11-18) + decisión 2026-12-06 |
| Timeouts, errores visibles, reintento y reanudación | A-17 + decisión 2026-12-06 |
| AES-256-GCM con Web Crypto (Enigma descartado) | stack §9 + decisión 2026-12-06 |
| Anclaje del cliente contra Kubo/Cluster; `server.js` fuera | P17 + stack §6 + decisión 2026-12-06 |
| Publicación en dos pasos con S-02 intacto | decisión 2026-12-06 (decisión 2) |
| CID estándar de Kubo, sin exigir coincidencia con el legado | decisión 2026-12-06 (decisión 4) |
| Memoria acotada por parte; validación máxima 5 GB | decisión 2026-12-06 (decisión 8) |
| Contrato de formato con S-05 | decisión 2026-12-06 (decisión 9) |
| `kubo-rpc-client` y `multiformats` como dependencias directas | stack §9 + decisión 2026-12-06 |

Lo no citado se preserva: tamaño de parte 30.000.000 B, nombres
`part_%04d.txt` con umbrales 10/100/1000, clave/IV aleatorios, roundtrip
exacto y anclaje desde el cliente.

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- Identidad concentrada en `client-v2/src/lib/cid.ts:27-90` (A-25), con
  roundtrip exacto, extremos y rechazo de prefijos/longitudes inválidos.
- Seed literal y manifiesto sin clave/IV en
  `client-v2/src/lib/dataset-manifest.ts:74-171` (A-15/P16b).
- Timeouts, reintentos y cancelación en
  `client-v2/src/lib/dataset-config.ts:4-192` (A-17).
- Reanudación por huella + seed en `client-v2/src/lib/dataset-pipeline.ts:117-446`
  y `client-v2/src/lib/job-store.ts:67-297` (A-17).
- Anclaje del cliente contra `/kubo` y `/cluster` en
  `client-v2/src/lib/kubo-client.ts:89-180` y
  `client-v2/src/lib/cluster-client.ts:82-158`; sin `server.js` (P17).
- Publicación en dos pasos en `client-v2/src/pages/PublishDataset.tsx:20-120`,
  reutilizando `PublishDatasetForm.tsx` y `useCatalogMutations.ts` sin cambios.

### Principio II — Los tests de caracterización son el árbitro

- `npm test` en la raíz = **235/235**, sin modificar ningún test congelado ni
  ningún fichero del legado.
- `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
  server.js secret.js` **vacío**.
- `03-identificador` y `05-receta` siguen intactos y en verde porque el legado
  no se toca; la semántica modernizada se cubre con Vitest.

### Principio III — Estrangulamiento antes que reescritura

- Solo se ha trabajado en S-07 dentro de `client-v2/`; S-02 se compone, no se
  reescribe. `git diff` de `PublishDatasetForm.tsx`,
  `useCatalogMutations.ts` y `catalog-metadata.ts` está **vacío**.
- No se ha tocado `server.js`, `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/` ni `secret.js`.

### Principio IV — Dependencias con justificación y aprobación

- Añadidas únicamente `kubo-rpc-client@^7.1.0` y `multiformats@^14.0.8` en
  `client-v2/package.json` (aprobadas en stack §9 y decisión 2026-12-06).
- `multiformats` ya era transitiva; se declara directa para CID/encodings.
- El clúster se consume con `fetch` nativo: cero paquetes nuevos y se evita el
  cliente abandonado. No se tocan `package.json` de la raíz ni
  `client/package.json`.

### Principio V — Idiomas

- Identificadores, tipos, ficheros y textos de interfaz en inglés (por ejemplo
  `Select a dataset file.`, `Seed cannot be empty.`,
  `Encryption key`, `Confirm keys saved`).
- Documentación, kit manual y este informe en español de España.

### Evidencia y secretos

- Toda afirmación de este informe cita fichero y línea o una ejecución real.
- No se ha leído, impreso ni copiado `secret.js`.
- La clave y el IV del job nunca se escriben en el manifiesto, IPFS ni cadena:
  `buildManifest`/`validateManifest` rechazan campos secretos
  (`dataset-manifest.ts:51-70,109-171`). Se muestran al vendedor al completar y
  se borran tras confirmación (`dataset-pipeline.ts:426-439`); al cancelar se
  elimina el estado (`dataset-pipeline.ts:441-446`).
- `validateManifest` se prueba con manifiestos que intentan filtrar `key`/`iv`.

## 3. Verificación ejecutada (T047)

| Comprobación | Comando | Resultado |
|---|---|---|
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Tests del cliente | `npm test` (`client-v2`) | **255 passed, 0 skipped** (40 archivos passed, 0 skipped) |
| Tipos | `npx tsc -b` (`client-v2`) | **sin errores** |
| Whitespace | `git diff --check` | **sin errores** |
| Legado | `git diff -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js` | **vacío** |
| Sin `server.js`/`:3001` en el cliente | búsqueda en `client-v2/src` | **sin usos** |
| Descifrador de referencia (SC-009) | `node validacion_manual/017-dataset-cifrado-receta/decrypt-reference.mjs` | **OK** (11 partes, descifrado byte a byte y manipulación detectada) |

La integración con Docker (`storage.integration.test.ts`) se **ejecutó** en
verde con Kubo/Cluster levantados y forma parte de los 255 tests. La prueba
manual de escala se realizó con un fichero de 2 GB (dentro del máximo de 5 GB
de FR-021); ver §4.

## 4. Desviaciones y observaciones

1. **`KuboClient.writePart` devuelve el CID de la parte** en lugar de `void`
   (`client-v2/src/lib/kubo-client.ts:17-24`). Es necesario para registrar el
   CID de cada parte y verificarla con `blockAvailable` al reanudar (FR-016 tal
   como exige `data-model.md`, campo `Part.cid`). La operación MFS
   `files.write` no devuelve CID, así que el adaptador resuelve con
   `files.stat(path, { hash: true })`. Es una precisión del contrato interno,
   no un cambio de comportamiento observable.
2. **`withTimeout` rechaza de inmediato al abortar la señal padre** aunque la
   operación subyacente no respete la señal (`dataset-config.ts:42-83`), para
   que cancelar no deje la UI esperando al timeout.
3. **`InMemoryJobStore` admite `quotaBytes` opcional** para probar que los
   errores de cuota se propagan (`job-store.ts:105-170`). No se añade
   `fake-indexeddb`: el adaptador IndexedDB se valida manualmente.
4. **Validación manual T1-T9 ejecutada**: navegador y servicios reales. T6-B
   (reanudación tras corte con 64 partes), T7 (seed distinta ⇒ directorio
   nuevo), T8 (cancelación) y T9 (escala con fichero de 2 GB, dentro del máximo
   de 5 GB de FR-021) quedaron registradas en
   `validacion_manual/017-dataset-cifrado-receta/pruebas-ui.md` con fecha y
   ejecutor. En esta validación se detectaron los bugfixes de §4.6.
5. `specs/000-reconocimiento/decisiones-de-diseno-stack.md` ya estaba
   modificado antes de esta sesión; S-07 no lo ha tocado.
6. **Bugfixes surgidos de la validación manual** (amparados por A-17 y la
   decisión de negocio 2026-12-06): `visibleErrorMessage()` nunca devuelve un
   mensaje vacío (se deriva de `response.status`/`statusText` del `HTTPError`)
   e `isTransientError()` reconoce `response.status`/`statusCode` anidado para
   tratar los 5xx del proxy como transitorios. Aplicados en
   `dataset-config.ts`, `dataset-pipeline.ts` y `useDatasetPublishJob.ts`, con
   tests. No alteran el comportamiento congelado.
7. **Anomalías detectadas y registradas, no corregidas** (constitución,
   Principio I): A-53 (cancelar deja el directorio MFS huérfano en el
   clúster) y A-54 (un corte *mid-stream* cuelga en el proxy de desarrollo de
   Vite). Ambas quedan en `specs/000-reconocimiento/registro-de-anomalias.md`
   para decisión futura; el flujo normal de cancelación detiene las escrituras
   y borra el job.

## 5. Readiness para cierre

- Código, tests, tipos y contrato de formato ejecutados y en verde.
- Legado intacto, S-02 sin cambios y dependencias aprobadas.
- Validación manual T1-T9 e integración con Docker ejecutadas y registradas;
  las anomalías A-53/A-54 quedan documentadas para decisión futura y no
  bloquean el cierre.
- El módulo se cerró con tres commits (docs, código, tests) confirmados por el
  usuario y se integró en `main` mediante el PR #7.
- Pendiente no bloqueante: evaluar la corrección de A-53 (borrado *best-effort*
  del directorio MFS en el `catch` de cancelación) en un módulo posterior con
  decisión registrada.
