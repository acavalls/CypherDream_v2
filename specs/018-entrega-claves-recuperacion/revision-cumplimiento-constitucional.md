# Revisión de cumplimiento constitucional — S-05 Entrega, autorización y recuperación

**Feature**: `018-entrega-claves-recuperacion` · **Fecha**: 2026-12-06 ·
**Resultado**: **PASS** (código, tests y validación manual T1-T8 ejecutados).

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`,
fase de modernización). El módulo está implementado, verificado con el árbitro,
Vitest y validación manual; sus commits se crearon con confirmación explícita del
usuario y se integraron en `main` (PR #8, merge `dad10d3e`).

## 1. Alcance y decisiones que amparan los cambios

Los cambios se limitan a S-05 en `client-v2/`, el kit manual y la documentación
de la spec. Cada cambio observable está amparado por una decisión registrada
(Principio I):

| Cambio | Decisión autorizante |
|---|---|
| Entrega ECIES autoconsistente (sin `eth-ecies`) | clarificación 2026-12-06 + P25/corte |
| Clave privada del comprador solo en memoria y borrada del campo | clarificación 2026-12-06 |
| El vendedor reintroduce IV+clave; no se persisten | A-14/P14 + decisión 2026-12-06 |
| Un único modal de clave privada | A-27 + decisión 2026-12-06 |
| Descarga real también en operaciones cerradas | A-19 + decisión 2026-12-06 |
| Streaming a disco con `native-file-system-adapter` + Service Worker | stack §9 + decisión 2026-12-06 |
| P2/P2b, apelación humana y A-01 fuera de la modernización | enmienda 2026-12-06 |

Lo no citado se preserva: entrega única (RN-24), reloj al bloque de la entrega
(RN-25), autorización idempotente e irreversible (RN-27), recuperación inclusiva
al 100 % solo por el comprador y sin entrega (RN-34/RN-35), y sobres públicos
descifrables solo por el comprador (A-06).

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- ECIES de entrega en `client-v2/src/lib/delivery-crypto.ts:127-215` con el
  layout de `contracts/delivery-format.md`; los cambios están amparados por las
  clarificaciones y A-14.
- Entrega única y guard de clave pública en
  `client-v2/src/hooks/useDeliverKeys.ts:51-108` y
  `client-v2/src/components/catalog/DeliverKeysDialog.tsx:16-110`.
- Autorización idempotente en `client-v2/src/hooks/useAllowWithdrawal.ts:21-58`.
- Recuperación con la frontera inclusiva reutilizando `isExpired`
  (`client-v2/src/lib/time.ts:35-42`) en `client-v2/src/hooks/useRecovery.ts:27-83`;
  no se reimplementa la frontera.
- Descarga real en activas y cerradas (A-19) en
  `client-v2/src/lib/dataset-download.ts:104-185` y
  `client-v2/src/components/catalog/BuyerDatasetList.tsx` (se ofrece siempre que
  hay entrega, con independencia de `active`). Evidencia de que las cerradas
  siguen en la lista del comprador: `withdrawTransactionBalance`
  (`blockchain/contracts/Marketplace.sol:369-393`) no borra la entrada de
  `datasetsByBuyer`; solo `recoverTransactionBalance`
  (`Marketplace.sol:428-435`) la elimina al deshacer la compra.
- Modal único (A-27) en
  `client-v2/src/components/catalog/PrivateKeyModal.tsx:18-86`, usado solo desde
  `client-v2/src/components/catalog/BuyerDownloadDialog.tsx:19-83`.

### Principio II — Los tests de caracterización son el árbitro

- `npm test` en la raíz = **235/235, 0 fallos**, sin modificar ningún test
  congelado ni fichero del legado.
- `git diff -- test/caracterizacion/` **vacío**.
- `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
  server.js secret.js` **vacío**.
- La semántica modernizada se cubre con Vitest (nuevos tests en §3).

### Principio III — Estrangulamiento antes que reescritura

- Solo se ha trabajado en S-05 dentro de `client-v2/`. S-03 se amplía de forma
  aditiva (`useBuyerDatasets` añade `delivered`/`authorized`) y S-07 se reutiliza
  (`decryptPart`, `validateManifest`, `bytes32ToBase58`); no se reescriben.
- La única modificación de un fichero existente de librería es
  `kubo-client.ts`, que se **amplía** con `listDirectory` y `readFile`
  (`client-v2/src/lib/kubo-client.ts:191-238`).
- No se ha tocado `server.js`, `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/` ni `secret.js`.

### Principio IV — Dependencias con justificación y aprobación

- Se añade únicamente `native-file-system-adapter@3.0.1` en
  `client-v2/package.json` (aprobada el 2026-12-06, stack §9). No tiene
  dependencias de runtime propias.
- El ECIES se implementa con `ethers` (ECDH) y WebCrypto (HKDF-SHA256 +
  AES-256-GCM): sin paquete nuevo. Se descartan `eth-ecies` y `streamsaver`.
- No se tocan `package.json` de la raíz ni `client/package.json`.

### Principio V — Idiomas

- Identificadores, tipos, ficheros de código y textos de interfaz en inglés (por
  ejemplo `Deliver keys`, `Allow withdrawal`, `Recover funds`, `Download
  dataset`, `Private key`, `Decrypt and download`).
- Documentación, kit manual y este informe en español de España.

### Evidencia y secretos

- Toda afirmación de este informe cita fichero y línea o una ejecución real.
- No se ha leído, impreso ni copiado `secret.js`.
- La clave y la IV del dataset no se persisten en claro en el cliente S-05; la
  clave privada se introduce en el modal único, se usa solo en memoria y el
  campo se limpia al enviar (`PrivateKeyModal.tsx:38-45`). Una auditoría de
  `client-v2/src/lib/dataset-download.ts`, `download-sink.ts`,
  `delivery-crypto.ts`, `useBuyerDownload.ts` y los componentes no encuentra
  `localStorage`, `sessionStorage` ni `indexedDB`; el único `console.warn` es el
  de fallo de registro del Service Worker y no contiene secretos.
- `dataset-download.ts:176-179` borra la clave y la IV descifradas al terminar.

## 3. Verificación ejecutada (T038)

| Comprobación | Comando | Resultado |
|---|---|---|
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Tests del cliente | `npm test` (`client-v2`) | **312 passed, 0 skipped** (50 archivos) |
| Tipos | `npx tsc -b` (`client-v2`) | **sin errores** |
| Whitespace | `git diff --check` | **sin errores** |
| Legado | `git diff -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js` | **vacío** |
| Tests congelados | `git diff -- test/caracterizacion/` | **vacío** |
| Dependencia aprobada | `npm ls native-file-system-adapter` (`client-v2`) | **native-file-system-adapter@3.0.1** |

Tests nuevos del módulo (todos en verde): `delivery-crypto` (9),
`download-clients` (2), `download-sink` (6), `dataset-download` (4),
`useDeliverKeys` (5), `useAllowWithdrawal` (5), `useRecovery` (8),
`useBuyerDownload` (4), `PrivateKeyModal` (5), `DeliverKeysDialog` (5) y la
ampliación de `SellerSalesList`/`useBuyerDatasets`. La validación manual añadió
además los arreglos **A-56** (`purchase.test.ts`, pubkey con `chainId`) y
**A-57** (`SellerSalesList.test.tsx`, «Collecting…» por fila).

## 4. Desviaciones y observaciones

1. **`useBuyerDatasets` se amplía** con `delivered` y `authorized` para que la
   vista del comprador pueda ofrecer autorización, recuperación y descarga. Es
   aditivo (no cambia los campos existentes) y su test se actualiza; S-03 no se
   reescribe.
2. **`dataset-pipeline.test.ts`** añade `listDirectory`/`readFile` a su doble de
   `KuboClient` porque la interfaz creció; no cambia ninguna aserción de S-07.
3. **`native-file-system-adapter` v3.0.1** elige internamente entre API nativa,
   Service Worker y Blob. `download-sink.ts` mantiene el orden documentado
   `['native','sw-transferable-stream','sw-message-channel','constructing-blob']`,
   detecta el método efectivo y avisa si cae a memoria. En v3 el camino con
   Service Worker usa `MessageChannel`, por lo que la detección reporta
   `sw-message-channel`; `sw-transferable-stream` se conserva para evolución.
4. **Clave privada como `string`**: JavaScript no permite borrar de forma segura
   una cadena de memoria. Se limpia el estado del campo tras enviar y no se
   persiste ni registra; el riesgo residual se deja para evolución.
5. **Validación manual T1-T8 ejecutada** (2026-12-06; navegador y servicios
   reales): T2 (autorización y cobro temprano), T3 (recuperación al 100 % y
   compra deshecha), T4 (descarga+descifrado de 5 MiB), T5 (descarga con venta
   cerrada, A-19), T7 (Service Worker, scope `/`) y T8 (2 GiB en 72 partes,
   SHA-256 idéntico) en verde. T6 se omitió por decisión del operador y quedó
   cubierto por `download-clients.test.ts`; T1 paso 4 quedó cubierto por
   `useDeliverKeys.test.tsx:104` (RN-22). Registro en
   `validacion_manual/018-entrega-claves-recuperacion/pruebas-ui.md` y en el
   índice. La validación destapó y motivó dos correcciones: **A-56** (la pubkey
   se recuperaba de un hash sin `chainId`) y **A-57** («Collecting…» compartido).
6. **P2/P2b, la apelación humana y A-01** quedan fuera por la enmienda
   2026-12-06; el rechazo (`rejectPassword`) permanece congelado en el contrato
   pero no se expone en el cliente nuevo.
7. Los avisos `EBADENGINE` de `@noble/curves@2.4.0` provienen de
   `kubo-rpc-client` y son previos a S-05; `native-file-system-adapter` no
   aporta dependencias de runtime.

## 5. Readiness y commits

- Código, tests, tipos, integridad y validación manual en verde; legado y tests
  congelados intactos; única dependencia aprobada.
- Commits (con confirmación explícita del usuario; integrados en `main` vía PR
  #8, merge `dad10d3e`):
  - `915c42bf` fix(018): recuperar la clave pública de compra con chainId (A-56)
  - `d043dab5` feat(018): entrega de claves, autorización y recuperación (S-05)
  - `c0618243` feat(018): entrega de claves en ventas y estado por fila (A-57)
  - `b4463b81` docs(018): especificación, decisiones y anomalías de S-05
  - `6c2fe84d` docs(validacion): kit y resultados T1-T8 de S-05
- Árbitro tras el merge: `npm test` (raíz) **235/235, 0 fallos**; árbol de
  trabajo limpio y `main` sincronizado con `origin/main`.
