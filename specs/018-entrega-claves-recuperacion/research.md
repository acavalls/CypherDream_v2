# Research: Entrega de claves, autorización y recuperación (modernizado)

Fecha: 2026-12-06. Resuelve las incógnitas del `Technical Context` de
`plan.md` antes de fijar el diseño. Cada decisión cita su evidencia o su
decisión de negocio. El dominio de origen es la spec inversa
`specs/005-entrega-claves-recuperacion/spec.md`; las decisiones de negocio y
stack están en `specs/018-entrega-claves-recuperacion/spec.md`,
`registro-de-anomalias.md` (A-01, A-14, A-19, A-27, A-06) y
`decisiones-de-diseno-stack.md`.

## 1. Cifrado de la entrega: ECIES con `ethers` + WebCrypto

- **Pregunta**: el vendedor debe entregar la IV y la clave de forma que solo el
  comprador pueda leerlas; ¿qué esquema y con qué dependencias?
- **Opciones**:
  1. `eth-ecies` (el del legado, `MyDeals.js:141-146` / `Buyer.js:151-158`):
     reproduce el formato histórico, pero el paquete no está mantenido y su
     esquema (AES-CTR + HMAC-SHA512) no es el stack moderno.
  2. `eciesjs` u otra librería ECIES: dependencia nueva fuera del stack
     aprobado.
  3. ECIES propio con **`ethers`** (secp256k1 + ECDH) y **WebCrypto**
     (HKDF-SHA256 + AES-256-GCM), ambos ya disponibles.
- **Decisión**: **(3)**. Clave efímera secp256k1 (`SigningKey`), ECDH con
  `computeSharedSecret` (verificado en `ethers@6`,
  `node_modules/ethers/.../signing-key.d.ts:64`), HKDF-SHA256 → clave AES-256,
  AES-256-GCM con IV de 12 B. Se cifran por separado IV y clave (dos sobres),
  porque el contrato guarda dos `string`.
- **Rationale**: cumple FR-005 y la decisión de clarificación (ECIES
  autoconsistente en el cliente nuevo, sin compatibilidad con `eth-ecies`
  histórico; P25 y corte). No añade dependencia (Principio IV).
- **Evidencia**: legado `MyDeals.js:141-146` (cifra IV y clave con la clave
  pública) y `Buyer.js:151-158` (descifra con la privada); esquema moderno
  alineado con el stack (AES-256-GCM, `decisiones-de-diseno-stack.md` §9).
- **Formato**: `contracts/delivery-format.md` (versión, longitud, versión de
  sobre, IV, ephemeral pub).

## 2. Lectura del dataset desde Kubo (descarga)

- **Pregunta**: el comprador necesita el manifiesto y las partes del dataset
  publicado por S-07; ¿cómo se leen sin descargarlo entero?
- **Decisión**: se amplía `KuboClient` (S-07) con:
  - `listDirectory(cid)` → `ls` de `kubo-rpc-client` para obtener nombres de
    enlaces (`part_*.txt`, `manifest.json`);
  - `readFile(cid, name)` → `cat` de `kubo-rpc-client` para leer un enlace
    concreto (una parte ≤30 MB o el manifiesto).
  Se usa el proxy `/kubo` ya añadido en S-07 (`vite.config.ts`) para evitar
  CORS. Solo una parte en vuelo.
- **Rationale**: `kubo-rpc-client` ya está aprobado (S-07); no se añade
  dependencia. `cat` por parte mantiene la memoria acotada.
- **Evidencia**: el legado usa `ipfs.ls(id)` y `ipfs.getReadableStream(...)`
  (`Buyer.js:210,306`); el cliente nuevo usa `kubo-rpc-client` (stack §6/§9) y
  el proxy `/kubo` (`specs/017-.../plan.md` §4).

## 3. Identidad: de `datasetId` (bytes32) al CID del directorio

- **Pregunta**: el comprador tiene el identificador del dataset (`0x` + 64 hex,
  digest del CID del directorio); ¿cómo se obtiene el CID para pedir las partes?
- **Decisión**: reconstruir el **CIDv0** con la utilidad de S-07
  `bytes32ToBase58(digest)` (`client-v2/src/lib/cid.ts`), que antepone el
  multihash `0x12 0x20` y codifica en base58. El digest es el mismo aunque Kubo
  devuelva el directorio como CIDv1; Kubo resuelve por multihash.
- **Rationale**: reutiliza A-25/S-07 y evita una segunda implementación de la
  identidad; no cambia el contrato.
- **Evidencia**: `cid.ts` (S-07), `specs/017-.../plan.md` §1; el identificador
  es el digest del CID del directorio (`DatasetId`, `017/data-model.md`).

## 4. Streaming a disco multiplataforma: `native-file-system-adapter` + SW

- **Pregunta**: la descarga debe escribir a disco sin cargar el dataset en
  memoria y funcionar más allá de un solo motor; ¿qué sink usar?
- **Opciones**:
  1. **File System Access API nativa** (`showSaveFilePicker`): streaming real y
     reanudable, pero solo en Chromium.
  2. **StreamSaver** (legado, `Buyer.js:11,180`): streaming multiplataforma vía
     Service Worker, pero con mitm remoto por defecto y paquete antiguo.
  3. **`native-file-system-adapter`**: ponyfill con la API de File System
     Access; usa la API nativa donde existe y, fuera de Chromium, un Service
     Worker **autoalojado** (sin mitm remoto). Si no hay SW, cae a
     `constructing-blob` (memoria).
- **Decisión**: **(3)** con Service Worker autoalojado en `client-v2/public/sw.js`
  (scope `/`), registrado al arrancar; `_preferredMethods: ['native',
  'sw-transferable-stream','sw-message-channel','constructing-blob']`. Se
  detecta el método efectivo y se avisa si cae a `constructing-blob`.
- **Rationale**: cumple FR-015 y la decisión de clarificación (multiplataforma
  como el original); evita el mitm remoto y da una sola API (nativa en
  Chromium, SW fuera). Requiere HTTPS en producción (o localhost en dev).
- **Evidencia**: README de `native-file-system-adapter` (fallback por Service
  Worker; sin SW escribe en memoria) y de StreamSaver (técnica del SW); legado
  `Buyer.js:11,180` (`streamsaver`) probado en descargas grandes.
- **Validación**: esta fase valida 2 GB con memoria acotada; el resto de
  tamaños y navegadores queda para la revisión de evolución.

## 5. Clave privada del comprador (efímera)

- **Pregunta**: para descifrar el sobre ECIES se necesita la clave privada del
  comprador; ¿cómo se obtiene y se trata?
- **Decisión**: el comprador la introduce en un campo tipo password; se usa solo
  en memoria para descifrar IV y clave, y se borra al terminar. Nunca se
  persiste ni se registra en logs.
- **Rationale**: fiel al legado (`Buyer.js:144-164`, que la pone en estado y la
  limpia después) y decisión de clarificación; mitiga el riesgo residual, que se
  registra para evolución.
- **Evidencia**: `Buyer.js:144-164`; spec 018 §Clarifications.

## 6. Frontera de recuperación: consumir S-08, no reimplementar

- **Pregunta**: la recuperación exige el plazo cumplido con comparación
  inclusiva; ¿se reimplementa el cálculo o se consume S-08?
- **Decisión**: consumir el estado temporal de S-08 (`useChainClock` /
  `useWithdrawalCountdown`) y el propio contrato; la UI solo consulta
  elegibilidad y llama a `recoverTransactionBalance`. La frontera inclusiva y
  el 100 % los garantiza el contrato congelado (`c06`).
- **Rationale**: evita duplicar la lógica temporal (dominio S-08) y mantiene la
  paridad con `c06`; no cambia comportamiento.
- **Evidencia**: `c06-recuperacion.test.js:90-106` (frontera inclusiva);
  `specs/013-tiempos-plazos` (S-08).

## 7. Descarga real de operaciones cerradas (A-19)

- **Pregunta**: el botón de descarga de las operaciones cerradas apunta a un
  enlace vacío (A-19); ¿qué debe hacer el cliente nuevo?
- **Decisión**: la descarga usa el mismo flujo real (leer partes, descifrar,
  escribir a disco) para operaciones activas y cerradas, siempre que exista
  entrega. Se elimina el enlace vacío.
- **Rationale**: corrige A-19 (decisión 2026-12-06) sin cambiar quién puede
  descargar; la entrega válida es la condición.
- **Evidencia**: legado `Buyer.js:418` (`<a href={this.state.dataFile}>`);
  spec 018 US4 / FR-012.

## 8. Modal único de clave privada (A-27)

- **Pregunta**: el legado tiene dos copias del modal con condiciones distintas;
  ¿cómo se moderniza?
- **Decisión**: un único `PrivateKeyModal` con una sola condición.
- **Rationale**: corrige A-27 (decisión 2026-12-06); no cambia el flujo.
- **Evidencia**: `Buyer.js:371-383` frente a `423-441`; spec 018 US5 / FR-013.

## 9. Estrategia de pruebas y validación de memoria

- **Unitarios (Vitest)**: cripto ECIES (vectores fijos, roundtrip,
  manipulación), entrega/autorización/recuperación con contrato simulado,
  descarga con mocks (una parte en vuelo), sink con `showSaveFilePicker`
  simulado y aviso de fallback.
- **Cota estructural**: el pipeline de descarga nunca concatena el dataset
  completo; se instrumenta el número máximo de partes en vuelo (≤1).
- **Integración opcional (Docker)**: publicar con S-07 y descargar/descifrar un
  fichero pequeño contra Kubo/Cluster reales; se salta si no responden (patrón
  `catalog-api/test/catalog-api.test.js:37-65`).
- **Manual**: descarga de 2 GB con memoria acotada y fichero byte a byte
  idéntico; entrega, autorización, recuperación y descarga de operación cerrada.
- **Rationale**: 2 GB valida el comportamiento sin depender de tamaños mayores,
  que quedan para evolución.

## 10. Dependencias: qué se añade y qué se descarta

- **Se añade**: `native-file-system-adapter` (aprobada 2026-12-06).
- **Se reutilizan**: `ethers` (ECDH), WebCrypto (HKDF/AES-GCM),
  `kubo-rpc-client` (lectura), `multiformats` (identidad).
- **Se descartan**: `eth-ecies` (no mantenido; ECIES moderno autoconsistente),
  `streamsaver` (sustituido por `native-file-system-adapter`),
  `eciesjs` (no aprobado).
- **Rationale**: Principio IV; solo lo aprobado y necesario.

## 11. Riesgos abiertos

- **Fallback a memoria fuera de Chromium**: si el Service Worker no está
  registrado, `native-file-system-adapter` usa `constructing-blob`; se detecta
  y se avisa. Validar el registro del SW.
- **Service Worker en dev**: `public/sw.js` servido en la raíz; puede requerir
  recarga tras el primer registro; HTTPS en producción.
- **Exposición de la clave privada**: solo memoria y borrado; riesgo residual a
  evolución.
- **ECIES propio**: primitivas robustas + vectores; formato versionado.
- **Paridad c04/c06**: los cambios son de UI/servicio; no alteran la semántica.
- **Lectura de partes**: `cat` acumula una parte (≤30 MB) por vuelta; una parte
  en vuelo.
