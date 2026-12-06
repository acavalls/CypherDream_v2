# Implementation Plan: Entrega de claves, autorización y recuperación (modernizado)

**Branch**: `018-entrega-claves-recuperacion` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/018-entrega-claves-recuperacion/spec.md`

## Summary

Modernizar S-05 Entrega, autorización y recuperación en el cliente nuevo
(`client-v2/`) sin salir del comportamiento ACTUAL del dominio (`c04-entrega`,
10 tests; `c06-recuperacion`, 11 tests). El vendedor entrega la IV y la clave
**cifradas a la clave pública ECIES del comprador** (única e irrevocable); el
comprador autoriza el cobro (`allowWithdrawal`, idempotente) o recupera su
dinero (frontera inclusiva vigente, 100 %, deshace la compra); y descarga y
descifra de verdad el dataset de S-07 (**A-19**). La descarga es en streaming a
disco con **`native-file-system-adapter`** + Service Worker autoalojado (nativo
en Chromium), con memoria acotada; la validación de esta fase es de 2 GB con
comprobación de memoria. Se corrigen **A-14** (trato de claves), **A-27** (modal
único) y **A-19** (descarga real). El sistema de validación de disputas
(**P2/P2b**), la apelación humana y **A-01** (rechazo inalcanzable) pasan a
**evolución** (enmienda 2026-12-06) y NO se implementan aquí. El legado y los
tests congelados no se tocan: la batería base sigue 235/235.

## Technical Context

**Language/Version**: TypeScript 5.5 + React 19 + Vite 5 (cliente nuevo);
Web Crypto (`crypto.subtle`), Service Worker y Web Streams en el navegador;
Node.js 20 para Vitest.

**Primary Dependencies**: existentes `ethers` 6 (ECDH, recuperación de la clave
pública de la compra), `kubo-rpc-client` (lectura de partes y manifiesto),
`multiformats` (identidad CID), TanStack Query 5 y Vitest 2. **Nueva**:
`native-file-system-adapter` (streaming a disco multiplataforma; aprobada el
2026-12-06, Principio IV). Se descarta `streamsaver` y no se adopta `eth-ecies`
(el ECIES moderno es autoconsistente en el cliente nuevo; decisión 2026-12-06).

**Storage**: la entrega se guarda on-chain (dos cadenas base64, `getEncryptedIV`
/ `getEncryptedKey`); el dataset se lee de Kubo a través de `/kubo`; el fichero
descifrado se escribe a disco con la API de ficheros del navegador (sin
persistir en el cliente); no se tocan PostgreSQL ni `catalog-api/`.

**Testing**: corredor nativo `npm test` (árbitro, 235 base) sin modificar;
Vitest para el cliente (cripto ECIES, entrega, autorización, recuperación,
descarga/descifrado con mocks, sink de disco, UI); integración opcional con
Kubo/Cluster en Docker que se **salta** con aviso si los servicios no responden
(patrón `catalog-api/test/catalog-api.test.js:37-65`); validación manual de
2 GB con memoria acotada.

**Target Platform**: Linux/WSL para desarrollo; navegador en contexto seguro con
Web Crypto y Web Streams. En **Chromium** la descarga usa la API nativa de
ficheros; en el resto de navegadores, el Service Worker autoalojado (requiere
HTTPS en producción). Vite 5173 con proxy a Kubo y al clúster; Kubo 5001 y
Cluster REST 9094 en Docker.

**Project Type**: web application (cliente nuevo) que consume contrato
desplegado y almacenamiento externo; sin contrato nuevo ni cambios de índice.

**Performance Goals**: memoria pico del cliente acotada por un múltiplo pequeño
del tamaño de parte y **constante** respecto al tamaño del dataset; la descarga
escribe parte a parte al `WritableStream`; la validación de esta fase es de 2 GB
con memoria acotada. El tiempo total depende de red y disco y no es SLA.

**Constraints**: sin tocar el legado (`client/`, `contracts/`,
`installed_contracts/`, `migrations/`, `build/`, `server.js`, `secret.js`);
sin `server.js` en el flujo; S-02/S-03/S-04/S-07 intactos en su comportamiento;
la clave y la IV nunca se muestran a terceros ni se persisten en claro; la clave
privada del comprador vive solo en memoria; sin dependencias fuera de
`native-file-system-adapter`.

**Scale/Scope**: demo local; un comprador y un vendedor por prueba; una
instancia de Kubo/Cluster; descarga validada a 2 GB con memoria acotada; el
resto de tamaños y navegadores queda para la revisión de evolución. Sin
multi-tenant ni alta disponibilidad.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principio I (comportamiento sagrado)**: el comportamiento de entrega,
  autorización y recuperación se preserva según la spec inversa `005` y el
  árbitro `c04`/`c06`. Los cambios están amparados: **A-14** (claves solo del
  vendedor; decisión del negocio 2026-12-06), **A-27** (modal único), **A-19**
  (descarga real) y la enmienda 2026-12-06 (P2/P2b/A-01 → evolución). Lo no
  citado se preserva.
- **Principio II (tests árbitro)**: **no se modifica ningún test congelado ni
  fichero del legado**. `c04-entrega` (10) y `c06-recuperacion` (11) siguen en
  verde; la semántica modernizada se cubre con Vitest. Batería base 235/235.
- **Principio III (estrangulamiento)**: solo S-05 en `client-v2/`; no se
  reescribe S-03, S-04 ni S-07; `server.js` y `client/` intactos.
- **Principio IV (dependencias)**: se añade `native-file-system-adapter`
  (aprobada el 2026-12-06; streaming a disco multiplataforma). El ECIES se
  implementa con `ethers` (ECDH) y WebCrypto (HKDF/AES-GCM), sin librería nueva.
  No se adopta `eth-ecies` ni `streamsaver` en el cliente nuevo.
- **Principio V (idiomas)**: identificadores, tipos, ficheros de código y textos
  de interfaz en inglés; documentación, specs y commits en español de España.
- **Evidencia**: cada afirmación cita fichero:línea o decisión.
- **Secretos**: no se lee, imprime ni versiona `secret.js`. La clave, la IV y la
  clave privada del comprador no se persisten en claro; la clave privada se usa
  solo en memoria y se borra al terminar el descifrado.

Resultado: **PASS**. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/018-entrega-claves-recuperacion/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── delivery-format.md     # formato ECIES de la entrega (S-05)
└── checklists/
    └── requirements.md        # ya existente (spec)
```

### Source Code (repository root)

```text
client-v2/
├── public/
│   └── sw.js                            # Service Worker para streaming a disco (nuevo)
└── src/
    ├── lib/
    │   ├── delivery-crypto.ts           # ECIES: cifrar/descifrar IV+clave (nuevo)
    │   ├── delivery-crypto.test.ts
    │   ├── dataset-download.ts          # descarga+descifrado por partes (nuevo)
    │   ├── dataset-download.test.ts
    │   ├── download-sink.ts             # native-file-system-adapter + aviso de fallback (nuevo)
    │   ├── download-sink.test.ts
    │   ├── kubo-client.ts               # se amplía con listDirectory/readFile (modificar)
    │   ├── cid.ts                       # se reutiliza bytes32ToBase58 (sin cambios)
    │   ├── dataset-crypto.ts            # se reutiliza decryptPart (sin cambios)
    │   └── dataset-manifest.ts          # se reutiliza validateManifest (sin cambios)
    ├── hooks/
    │   ├── useDeliverKeys.ts            # passwordUpload con IV+clave cifradas (nuevo)
    │   ├── useAllowWithdrawal.ts        # allowWithdrawal (nuevo)
    │   ├── useRecovery.ts               # recoverTransactionBalance (nuevo)
    │   └── useBuyerDownload.ts          # descarga+descifrado del comprador (nuevo)
    └── components/
        └── catalog/
            ├── DeliverKeysDialog.tsx    # entrega del vendedor (nuevo)
            ├── BuyerDownloadDialog.tsx  # descarga + clave privada efímera (nuevo)
            └── PrivateKeyModal.tsx      # modal único A-27 (nuevo, sustituye duplicado)
```

**Structure Decision**: todo el código nuevo vive en `client-v2/`; se reutilizan
las utilidades de S-07 (identidad, `decryptPart`, `validateManifest`) y de S-03
(`purchase.ts`, clave pública del comprador). La única modificación de un
fichero existente es `kubo-client.ts` (lectura). El Service Worker vive en
`public/sw.js` (scope `/`). No se toca el legado ni S-02/S-03/S-04.

## Diseño técnico

### 1. ECIES de entrega (`lib/delivery-crypto.ts`)

- `encryptToPublicKey(recipientPubHex, plaintextBytes)` → `string` base64 con el
  sobre `v1 || ephemeralPub(65) || iv(12) || ciphertext||tag`.
  - Clave efímera secp256k1 (`new SigningKey(random)` de `ethers`).
  - `ephemeralSigningKey.computeSharedSecret(recipientPubHex)` → secreto de 32 B.
  - HKDF-SHA256 (`crypto.subtle.deriveBits`) → clave AES de 32 B.
  - `crypto.subtle.encrypt({name:"AES-GCM", iv, tagLength:128}, key, plaintext)`.
- `decryptWithPrivateKey(privHex, envelopeBase64)` → `Uint8Array` (inverso:
  `new SigningKey(privHex).computeSharedSecret(ephemeralPub)`).
- Se cifran **por separado** la IV y la clave (dos sobres), porque el contrato
  guarda dos `string` (`passwordUpload`).
- Formato fijado en `contracts/delivery-format.md`. Sin `eth-ecies`.
- Tests: roundtrip, vectores fijos, clave equivocada/manipulación falla,
  validez de longitudes y versión.

### 2. Entrega del vendedor (`hooks/useDeliverKeys.ts`, `DeliverKeysDialog.tsx`)

- La UI pide la **IV y la clave** (hex) que el vendedor guardó al publicar en
  S-07; no se persisten (A-14).
- Lee `getPublicKey(buyer)`; si está vacía, avisa (guard de UI, RN-22) pero el
  contrato no lo impide.
- Cifra IV y clave con `encryptToPublicKey` y llama a
  `passwordUpload(buyer, id, encIV, encKey)`.
- Single-shot: la segunda entrega revierte en el contrato (RN-24); la UI
  deshabilita el envío tras la primera.

### 3. Autorización y recuperación (`hooks/useAllowWithdrawal.ts`, `hooks/useRecovery.ts`)

- `allowWithdrawal(id)` tras la entrega; irreversible e idempotente (RN-27).
- `recoverTransactionBalance(owner, id)` cuando no hay entrega y se cumple el
  plazo inclusivo; devuelve el 100 % y deshace la compra (RN-34/RN-36). Solo el
  comprador. La elegibilidad temporal se calcula con `useWithdrawalCountdown` /
  `useChainClock` (S-08), sin reimplementar la frontera.
- Errores de contrato se muestran como error visible.

### 4. Descarga y descifrado (`lib/dataset-download.ts`, `lib/download-sink.ts`)

- **Lectura**: se amplía `KuboClient` con `listDirectory(cid)` (`ls`) y
  `readFile(cid, name)` (`cat`) vía `kubo-rpc-client` sobre `/kubo`.
- **Identificación**: `datasetId` (bytes32) → CIDv0 con `bytes32ToBase58`
  (utilidad de S-07); el digest coincide con el directorio aunque Kubo lo
  devuelva como CIDv1.
- **Manifiesto**: leer y validar `manifest.json` con `validateManifest`;
  rechazar si no cumple.
- **Partes**: para `i = 0 .. partCount-1`, `readFile(dirCid, partName(i))`,
  `decryptPart(key, ivBase, i, ciphertext)` (S-07) y **escritura secuencial** al
  `WritableStream`. Solo una parte en vuelo.
- **Sink** (`download-sink.ts`): `showSaveFilePicker` de
  `native-file-system-adapter` con
  `_preferredMethods: ['native','sw-transferable-stream','sw-message-channel','constructing-blob']`.
  Se detecta el método efectivo y se **avisa** si cae a `constructing-blob`
  (RAM). El Service Worker `public/sw.js` se registra al arrancar (scope `/`);
  en producción exige HTTPS.
- **Clave privada del comprador**: se solicita en un campo tipo password; se
  descifra la IV y la clave con `decryptWithPrivateKey`, y se **borra** de
  memoria al terminar (riesgo residual → evolución).

### 5. Interfaz A-27 / A-14 (`components/catalog/PrivateKeyModal.tsx`)

- Un único modal de clave privada con una sola condición (A-27); elimina la
  duplicación del legado (`Buyer.js:371-383` frente a `423-441`).
- La clave y la IV no se muestran en claro a terceros ni se persisten (A-14).

### 6. Tests y árbitro

- **Cripto ECIES (Vitest, entorno Node)**: roundtrip cifrar/descifrar; vectores
  fijos; clave privada equivocada y manipulación fallan; formato y longitudes.
- **Entrega/autorización/recuperación (Vitest con contrato simulado)**: llamada
  a `passwordUpload` con dos sobres; segunda entrega deshabilitada; guard de
  clave pública; `allowWithdrawal` idempotente; elegibilidad de recuperación
  inclusiva; solo comprador.
- **Descarga (Vitest con mocks)**: `ls`+`cat` por parte; descifrado correcto
  byte a byte; una parte en vuelo; memoria acotada estructuralmente; sink con
  `showSaveFilePicker` simulado; aviso de fallback a memoria.
- **Integración opcional (Docker)**: publicar un fichero pequeño con S-07 y
  descargarlo/descifrarlo contra Kubo/Cluster reales; se salta sin servicios.
- **Árbitro**: `npm test` (raíz) debe quedar **235/235** sin modificar tests
  congelados ni el legado.
- **Manual**: entrega → autorización → recuperación; descarga de operación
  activa y cerrada (A-19); descarga de 2 GB con memoria acotada.

### 7. Orden de implementación

1. `delivery-crypto.ts` + `contracts/delivery-format.md` + tests.
2. `kubo-client.ts` (lectura) + `dataset-download.ts` + `download-sink.ts` +
   `public/sw.js` + tests.
3. Hooks `useDeliverKeys`, `useAllowWithdrawal`, `useRecovery`,
   `useBuyerDownload`.
4. Componentes: `DeliverKeysDialog`, `BuyerDownloadDialog`, `PrivateKeyModal`
   (A-27).
5. Validación manual (2 GB + memoria) y quickstart.
6. Verificación completa: árbitro 235/235, Vitest, `tsc -b`, `git diff` del
   legado vacío, `git diff --check`.

## Complexity Tracking

No hay violaciones constitucionales que justificar. La dependencia nueva
(`native-file-system-adapter`) está aprobada (2026-12-06) y sustituye a
`streamsaver`/`eth-ecies` con una API más limpia. La complejidad (ECIES +
Service Worker + streaming por partes) está exigida por el comportamiento actual
(entrega cifrada), A-19 (descarga real) y la memoria acotada de la descarga.

## Riesgos y mitigaciones

- **Fallback a `constructing-blob` (RAM) fuera de Chromium**: se detecta el
  método efectivo y se avisa; se valida que el Service Worker quede registrado.
  En producción, HTTPS y SW en scope `/`.
- **Exposición de la clave privada del comprador**: se usa solo en memoria y se
  borra al terminar; el riesgo residual se registra para evolución (no se
  persiste ni se registra en logs).
- **ECIES a mano**: se usan primitivas robustas (`ethers` ECDH + WebCrypto
  HKDF/AES-GCM) con vectores de prueba; formato versionado en
  `contracts/delivery-format.md`.
- **Paridad con el contrato**: se apoyan las pruebas en `c04`/`c06` sin tocarlos;
  los cambios de UI no alteran la semántica congelada.
- **Lectura de partes**: `readFile` acumula una parte (≤30 MB) en memoria; una
  parte en vuelo evita crecimiento con el tamaño total.
- **Kubo/Cluster caídos**: sonda rápida y error visible con reintento (patrón de
  S-07); la integración Docker se salta si no responden.
- **Service Worker en Vite/dev**: `public/sw.js` se sirve en la raíz; se
  registra en arranque; en algunos navegadores requiere una recarga tras el
  primer registro.

## Re-evaluación constitucional post-diseño

- El diseño solo cambia comportamiento en lo amparado por A-14, A-27, A-19 y la
  enmienda 2026-12-06; preserva entrega única, autorización idempotente,
  recuperación inclusiva y solo-comprador.
- No se modifica ningún test congelado ni fichero del legado; S-02/S-03/S-04/S-07
  se reutilizan sin cambios de comportamiento.
- Se añade `native-file-system-adapter` (aprobada); el ECIES no añade paquete.
- La clave, la IV y la clave privada no se persisten en claro; P2/P2b/A-01 quedan
  fuera (evolución).

Resultado: **PASS**.
