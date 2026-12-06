# Implementation Readiness Checklist: Dataset físico (S-07)

**Purpose**: Validar que el plan técnico de S-07 está completo y listo para
`/speckit.tasks` antes de implementar.
**Created**: 2026-12-06
**Feature**: [plan.md](../plan.md) · [spec.md](../spec.md)

## Contenido del plan

- [x] `plan.md` con Summary, Technical Context, Constitution Check, Project
      Structure, diseño técnico, tests, riesgos y re-evaluación.
- [x] `research.md` resuelve las incógnitas del Technical Context (§1–§9) y las
      dependencias (§10).
- [x] `data-model.md` define identidad, parte, manifiesto, cifrado, job,
      estados y esquema de IndexedDB.
- [x] `contracts/dataset-format.md` fija el contrato de formato con S-05
      (manifiesto, nonce, layout, receta y descifrado de referencia).
- [x] `contracts/client-dataset.md` fija los módulos, adaptadores, worker,
      configuración, pipeline y pasos de UI.
- [x] `quickstart.md` con validación manual, verificación de CID/manifiesto/
      anclaje, descifrado de referencia, reanudación y pruebas.

## Constitución (Principios I–V)

- [x] Cada cambio de comportamiento cita su decisión: A-25 (identidad), A-15/
      P16b (seed/manifiesto), A-17 (timeouts/reanudación), P17 (`server.js`
      fuera), stack §6/§9 (Kubo/Cluster, AES-256-GCM, Enigma descartado).
- [x] Lo no citado se preserva: tamaño de parte 30 000 000, nombres y umbrales
      10/100/1000, clave/IV aleatorios, roundtrip exacto, anclaje por cliente.
- [x] No se modifica ningún test congelado ni fichero del legado; el árbitro
      debe quedar 235/235.
- [x] Estrangulamiento: solo S-07 en `client-v2/`; S-02 se reutiliza intacto.
- [x] Dependencias: `kubo-rpc-client` (aprobada §9) y `multiformats`
      (aprobada como directa el 2026-12-06; ya transitiva); clúster con
      `fetch` (sin paquete); se descartan Enigma, `web-file-stream`, `bs58`,
      `ipfs-http-client` e `ipfs-cluster-api`.
- [x] Idiomas: código e interfaz en inglés; documentos y commits en español de
      España.
- [x] Evidencia fichero:línea en afirmaciones; secretos (`secret.js`) no se
      leen ni se publican.

## Contrato con S-05 (formato)

- [x] AES-256-GCM, clave 32 B, IV base 16 B, tag 16 B y layout
      `ciphertext || tag`.
- [x] Nonce por parte = `ivBase[0..12)` ‖ `uint32_be(index)`; único y
      reconstruible.
- [x] Tamaño de parte 30 000 000 B; nombres `part_%04d.txt` 0-based.
- [x] `manifest.json` con `schemaVersion`, seed literal y descriptor de
      cifrado; nunca clave ni IV.
- [x] Receta de descifrado de referencia y comprobaciones de integridad.
- [x] La clave/IV se muestran al vendedor al completar el paso 1, con
      confirmación de guardado, y después se borran; S-05 las pide al entregar.
      S-07 no descarga ni descifra al comprador.

## Identidad y receta

- [x] Utilidad única de roundtrip bytes32↔base58 con prefijo `1220` (A-25).
- [x] Normalización CIDv1→CIDv0 (`dag-pb`, SHA2-256) y extracción del digest
      de 32 B; ID = `0x` + 64 hex.
- [x] Extremos (digest cero y máximo) y ruptura al alterar un carácter
      cubiertos por tests nuevos.
- [x] Misma entrada con seed distinta → CID distinto; misma seed y fichero →
      clave/IV distintos.

## Almacenamiento y anclaje

- [x] Subida de partes a Kubo `:5001` con `kubo-rpc-client`; directorio con un
      enlace por parte + manifiesto; CID estándar de Kubo.
- [x] Pin recursivo en el clúster `:9094` con cliente `fetch` sin TLS.
- [x] `server.js` no participa; legado intacto.
- [x] CORS resuelto con proxy de Vite en desarrollo; sin modificar
      `docker-compose.yml`.

## Robustez (A-17)

- [x] Timeouts finitos por operación y estados de error visibles.
- [x] Reintento solo de partes pendientes; reanudación sin re-subir lo anclado.
- [x] Cancelación que limpia el estado local y no bloquea la UI.
- [x] Estado del job solo en IndexedDB mientras está activo; clave/IV mostrados
      con confirmación y borrados tras ella; borrados al cancelar.
- [x] Seed no vacía; reanudación por huella del fichero + seed.

## S-02 preservado

- [x] Paso 2 usa `PublishDatasetForm` con `defaultDatasetId` en solo lectura
      (`PublishDatasetForm.tsx:125`).
- [x] Paso 2 usa `useCatalogMutations.publish` sin cambios
      (`useCatalogMutations.ts:131-150`).
- [x] No se tocan contrato, índice ni tests de S-02.

## Pruebas sin Docker / con Docker

- [x] Unitarios con mocks y `InMemoryJobStore`; cripto/identidad en entorno
      Node; pipeline con Kubo/Cluster simulados.
- [x] Integración Docker opcional que se salta si Kubo/Cluster no responden
      (patrón `catalog-api/test/catalog-api.test.js:37-65`).
- [x] Escala máxima de 5 GB sin descargar 5 GB en CI: partes sintéticas,
      `partSizeBytes` reducido y aserción estructural de una parte en vuelo;
      la prueba manual máxima es de 5 GB.
- [x] Descifrador de referencia y kit manual incluidos.

## Evaluación de resultados

- [x] No quedan `[NEEDS CLARIFICATION]` en el plan.
- [x] Riesgos identificados con mitigación (CORS, API de Kubo, clúster,
      Web Crypto en Vitest, IndexedDB en tests, cancelación, escala).
- [x] Re-evaluación constitucional post-diseño: PASS.

## Notas

- El adaptador IndexedDB real se valida en el navegador (jsdom no implementa
  IndexedDB) sin añadir `fake-indexeddb`; la lógica se prueba con memoria.
- La API exacta de `kubo-rpc-client` (URL base, `files.*`) se confirma en la
  primera tarea de integración; `addAll` queda como alternativa documentada.
- El estado de la spec permanece `Draft`, como en los módulos previos; el plan
  no cambia el estado de la spec.
- Validación: **PASS** (2026-12-06), listo para `/speckit.tasks`.
