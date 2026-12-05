# Implementation Plan: Catálogo: publicación, precio y baja (modernizado)

**Branch**: `014-catalogo-publicacion-precio` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/014-catalogo-publicacion-precio/spec.md`

## Summary

Modernizar S-02 Catálogo en un solo módulo: contrato, cliente nuevo, índice
PostgreSQL y API. El contrato pasa a unicidad global con propiedad
permanente del primer registrante (P8), retirada efectiva sin compra
fantasma (P6/A-03), baja solo sin compras en curso (P10) y conversión de
precio exacta en el cliente (A-23/A-42). La publicación y la baja se
sincronizan con un índice derivado mediante un outbox duradero e
idempotente (A-06), con la cadena como fuente de verdad. La UI nueva
publica, cambia precio, retira y republica con metadatos estándar
(decisión 5). El legado `client/`, `server.js` y la red congelada no se
tocan.

## Technical Context

**Language/Version**: Solidity 0.8.24 (Hardhat 2.22.19); TypeScript 5.5 +
React 19 + Vite 5; Node.js 20 para la API.

**Primary Dependencies**: OpenZeppelin Contracts 5, ethers 6, TanStack
Query 5, React Router 6, Tailwind 3, Vitest 2; PostgreSQL 16; `pg` y
`ethers` en el paquete nuevo de API. No se añaden frameworks HTTP
(Express queda fuera; se usa `node:http`).

**Storage**: PostgreSQL 16 (índice derivado); `localStorage` versionado
para el outbox del navegador; cadena local Hardhat (fuente de verdad).

**Testing**: corredor nativo `npm test` (árbitro, 235 base); Hardhat tests
para el contrato nuevo; Vitest para el cliente; `node --test` para la API;
kit manual `validacion_manual/014-catalogo-publicacion-precio/`.

**Target Platform**: Linux/WSL para desarrollo; Hardhat Network 31337;
Vite 5173; API 3002; PostgreSQL 5432 en Docker.

**Project Type**: web application + smart contract + servicio de índice.

**Performance Goals**: publicación/percepción de éxito < 10 s tras la
confirmación (incluye firma de metadatos y sync); upsert del índice p95
< 200 ms en local; reintentos del outbox cada 5 s, 15 s, 60 s, 5 min.

**Constraints**: sin dependencias nuevas fuera de las aprobadas
(`pg`/`ethers` en API); sin cambios en el legado; sin búsqueda ni compra;
precio exacto sin coma flotante; índice no autoritativo; una sola
instancia de API; datos de demo.

**Scale/Scope**: demo local; decenas de datasets; un vendedor por prueba;
una instancia de PostgreSQL/API; sin multi-tenant ni alta disponibilidad.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principio I (comportamiento sagrado)**: los cambios están amparados por
  P6/P8/P9/P10/P25 (acta 2026-11-18), A-03/A-06/A-09/A-23/A-42 y las
  decisiones de stack 4/5; la decisión del identificador retirado
  (2026-12-05) se ampara en P8. No hay cambios de comportamiento sin
  decisión citada.
- **Principio II (tests árbitro)**: la batería base sigue siendo la
  autoridad; se modifican `c02-catalogo` y el master on-chain citando
  P6/P8/P10/P25; `01-conversion`, `09-formularios-taxonomias` y el resto
  del legado permanecen intactos.
- **Principio III (estrangulamiento)**: solo S-02; el cliente legado, su
  servidor y sus tests no se tocan.
- **Principio IV (dependencias)**: `pg` y `ethers` para la API están
  amparados por la decisión de stack 4 (PostgreSQL) y 9 (cliente
  PostgreSQL/ethers); no se añade nada más.
- **Principio V (idiomas)**: código e interfaz en inglés; documentación,
  specs y commits en español de España.
- **Evidencia**: cada requisito y test cita fichero:línea o decisión; las
  afirmaciones no verificables se marcan como suposición.
- **Secretos**: no se lee, imprime ni versiona `secret.js`; la API usa
  variables de entorno.

Resultado: **PASS**. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/014-catalogo-publicacion-precio/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── marketplace-catalog.md
│   └── catalog-api.openapi.yaml
├── checklists/
│   └── requirements.md
└── tasks.md              # /speckit.tasks
```

### Source Code (repository root)

```text
blockchain/
├── contracts/Marketplace.sol          # cambios S-02
└── test/catalogo.test.ts              # tests Hardhat nuevos

client-v2/
├── src/App.tsx                        # rutas /vendor/publish y /vendor/datasets
├── src/pages/Profile.tsx              # VendorView con enlaces
├── src/pages/PublishDataset.tsx       # publicación/republicación
├── src/pages/MyDatasets.tsx           # catálogo personal
├── src/components/catalog/
│   ├── PublishDatasetForm.tsx
│   ├── SellerDatasetList.tsx
│   ├── PriceEditor.tsx
│   ├── RemoveDatasetDialog.tsx
│   └── IndexSyncBadge.tsx
├── src/hooks/
│   ├── useCatalogMutations.ts
│   ├── useOutboxSync.ts
│   └── useSellerDatasets.ts
└── src/lib/
    ├── price.ts                       # parseUnits/formatUnits exactos
    ├── identifier.ts                  # validación bytes32
    ├── catalog-metadata.ts            # esquema y tabla estándar
    ├── catalog-events.ts              # evento canónico + firma
    ├── outbox.ts                      # cola duradera en localStorage
    └── catalog-api.ts                 # cliente fetch del índice

catalog-api/                           # paquete nuevo
├── package.json                       # pg + ethers; node:http
├── src/
│   ├── server.js
│   ├── config.js
│   ├── db.js
│   ├── events.js
│   ├── verify.js
│   └── canonical.js
├── migrations/001_init.sql
└── test/catalog-api.test.js           # node --test

test/caracterizacion/contrato/
├── c02-catalogo.test.js               # cambios citando P6/P8/P10/P25
└── master-contrato/                   # regeneración si aplica

validacion_manual/014-catalogo-publicacion-precio/
├── README.md
├── onchain-validation.cjs
├── api-validation.cjs
└── pruebas-ui.md

docker-compose.yml                     # sin cambios (Postgres ya existe)
client-v2/vite.config.ts               # proxy /catalog-api -> 3002
```

**Structure Decision**: se mantiene la estructura de la modernización:
contrato en `blockchain/`, cliente nuevo en `client-v2/`, servicio de
índice en un paquete nuevo `catalog-api/` y el legado intacto. El índice
PostgreSQL ya está en `docker-compose.yml`; no se añade un servicio API a
Compose para no acoplar el ciclo de desarrollo del servidor.

## Diseño técnico

### 1. Contrato (`blockchain/contracts/Marketplace.sol`)

**Nuevo estado**:

```solidity
mapping(bytes32 => address) private datasetOwner;      // permanente
mapping(bytes32 => bool) private datasetActive;
mapping(bytes32 => uint256) private datasetOpenPurchases;
mapping(address => bytes32[]) private datasetsByOwnerHistory;
mapping(address => mapping(bytes32 => bool)) private datasetKnownByOwner;
```

- `datasetOwner[id]` se fija en el primer registro y NO se borra en la baja
  (P8 + decisión 2026-12-05).
- `datasetActive[id]` distingue activo/retirado (P6).
- `datasetOpenPurchases[id]` cuenta compras con saldo en custodia > 0
  (P10).
- `datasetsByOwnerHistory` es la lista append-only del vendedor para que el
  cliente pueda mostrar también los retirados; `datasetKnownByOwner` evita
  duplicados. No sustituye a `datasetsByOwner`, que sigue siendo la lista
  ACTIVA con swap-delete.

**Funciones**:

- `registerDataset(bytes32 id, uint256 price)`:
  - exige `onlyDataOwnerStatus` y `whenNotPaused` (sin cambio);
  - `require(dataOwner[msg.sender][id] != true)` (duplicado activo del
    mismo vendedor);
  - `address current = datasetOwner[id]`;
  - `require(current == address(0) || current == msg.sender)` (P8);
  - si `current == address(0)`, fija `datasetOwner[id] = msg.sender`;
  - `require(datasetActive[id] == false)` (si está activo y es del mismo
    vendedor, ya lo cazó la primera guarda; si está activo y es de otro,
    la guarda de owner revierte);
  - activa, añade a `datasetsByOwner` y `registeredDatasetsId`, fija
    `dataOwner`, `datasetById`, y si es la primera vez añade a
    `datasetsByOwnerHistory`;
  - emite `DatasetRegistered(id)` (también en republicación).
- `updateDatasetPrice(bytes32 id, uint256 newPrice)`:
  - `onlyDataOwner(id)` y `whenNotPaused` (sin cambio);
  - añade `require(datasetActive[id] == true)` (P6);
  - mantiene el evento `PriceUpdated`.
- `removeDataset(bytes32 id)`:
  - `onlyDataOwner(id)` y `whenNotPaused` (sin cambio);
  - sustituye la guarda `transactionsHistory.length == 0` por
    `require(datasetOpenPurchases[id] == 0)` (P10);
  - marca `datasetActive[id] = false`, borra `datasetById[id]`, pone
    `dataOwner[msg.sender][id] = false`, swap-delete en
    `registeredDatasetsId` y `datasetsByOwner[msg.sender]`;
  - **NO** borra `datasetOwner[id]` ni `datasetsByOwnerHistory`
    (decisión 2026-12-05);
  - emite `DatasetRemoved(msg.sender, id)`.
- `purchaseDataset(bytes32 id, address owner)`:
  - añade `require(datasetActive[id] == true)` al principio (P6/A-03);
  - mantiene el resto del comportamiento (precio, refund, custodia,
    historial) sin tocar A-04 (fuera de S-02);
  - incrementa `datasetOpenPurchases[id]` al crear la operación.
- `withdrawTransactionBalance(...)`:
  - antes de poner `balance = 0`, si `balances > 0`, decrementa
    `datasetOpenPurchases[id]` (la operación se cierra).
- `recoverTransactionBalance(...)`:
  - antes de poner `balance = 0`, si `balances > 0`, decrementa
    `datasetOpenPurchases[id]` (la operación se cierra).
  - El uso de `balances > 0` evita dobles decrementos si una operación ya
    cerrada se vuelve a tocar (por ejemplo, retirada seguida de una
    recuperación con saldo 0).
- **Getters nuevos** (no cambian los existentes):
  - `getDatasetOwner(bytes32) returns (address)`
  - `isDatasetActive(bytes32) returns (bool)`
  - `getDatasetOpenPurchases(bytes32) returns (uint256)`
  - `getOwnerDatasetsHistory(address) returns (bytes32[] memory)`
  - `getOwnerDatasetsHistoryCount(address) returns (uint256)`
- **Invariantes**:
  - `datasetOwner[id] != 0` ⇒ solo ese owner puede registrar/actualizar/retirar.
  - `datasetActive[id] == false` ⇒ `getDatasetPrice(id) == 0` y
    `purchaseDataset` revierte.
  - `datasetActive[id] == true` ⇒ `id` está en `registeredDatasetsId` y en
    `datasetsByOwner[owner]`.
  - `datasetOpenPurchases[id] == 0` ⇔ no hay compras con saldo en custodia.

### 2. Índice PostgreSQL y API (`catalog-api/`)

**Paquete**: `catalog-api/package.json` con `"type": "module"`,
dependencias `pg` y `ethers`; servidor `node:http`; sin Express. Scripts:
`start`, `test` (`node --test`), `migrate` (`node src/migrate.js`).

**Configuración** (variables de entorno, sin secretos versionados):

- `DATABASE_URL` (por defecto `postgres://demo:demo@127.0.0.1:5432/indice`)
- `CATALOG_API_PORT` (por defecto `3002`)
- `RPC_URL` (por defecto `http://127.0.0.1:8546`)
- `MARKETPLACE_ADDRESS` (obligatoria; la misma que `VITE_CONTRACT_ADDRESS`)
- `CHAIN_ID` (por defecto `31337`)

**Esquema** (`migrations/001_init.sql`):

```sql
CREATE TABLE datasets (
  id               TEXT PRIMARY KEY,
  owner            TEXT NOT NULL,
  price_wei        NUMERIC(78,0) NOT NULL,
  active           BOOLEAN NOT NULL,
  metadata         JSONB NOT NULL DEFAULT '{}'::jsonb,
  state_block      BIGINT NOT NULL,
  state_log_index  INTEGER NOT NULL,
  metadata_block   BIGINT NOT NULL DEFAULT 0,
  metadata_log_index INTEGER NOT NULL DEFAULT -1,
  last_tx_hash     TEXT NOT NULL,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE catalog_events (
  idempotency_key  TEXT PRIMARY KEY,
  dataset_id       TEXT NOT NULL,
  event_type       TEXT NOT NULL,
  owner            TEXT NOT NULL,
  block_number     BIGINT NOT NULL,
  transaction_index INTEGER NOT NULL,
  log_index        INTEGER NOT NULL,
  tx_hash          TEXT NOT NULL,
  payload          JSONB NOT NULL,
  applied_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX datasets_active_idx ON datasets (active);
CREATE INDEX datasets_owner_idx ON datasets (owner);
```

**Modelo de evento** (`catalog-events.ts` en cliente y `canonical.js` en
API):

```json
{
  "idempotencyKey": "uuid-v4",
  "type": "PUBLISHED | REACTIVATED | PRICE_UPDATED | REMOVED",
  "datasetId": "0x…64 hex…",
  "owner": "0x…40 hex…",
  "priceWei": "70000000000000000",
  "active": true,
  "metadata": { "schemaVersion": "1.0", "type": "genomics", "...": "..." },
  "metadataHash": "0x…32 bytes…",
  "blockNumber": 123,
  "transactionIndex": 0,
  "logIndex": 2,
  "txHash": "0x…32 bytes…"
}
```

- `metadata` solo viaja en `PUBLISHED` y `REACTIVATED`; en
  `PRICE_UPDATED`/`REMOVED` va `null` y `metadataHash` es la cadena vacía.
- La firma es EIP-191 (`signer.signMessage`) sobre una cadena canónica con
  campos en orden fijo; incluye `idempotencyKey`, `type`, `datasetId`,
  `owner`, `priceWei`, `active`, `metadataHash`, `blockNumber`,
  `transactionIndex`, `logIndex`, `txHash`. La API recupera la dirección y
  exige que coincida con `owner`.
- `metadataHash = keccak256(toUtf8Bytes(stableStringify(metadata)))`;
  `stableStringify` ordena claves recursivamente y se implementa igual en
  cliente y API (con test cruzado).

**Algoritmo de aplicación** (`events.js`):

1. Validar el cuerpo y la firma; recuperar `owner`; exigir
   `datasetOwner(id) == owner` en la cadena (lectura `eth_call`).
2. Verificar el recibo de `txHash`:
   - `status == 1`;
   - `tx.from == owner`;
   - `blockNumber`, `transactionIndex` y `logIndex` coinciden;
   - existe un log del contrato con el evento esperado y el `id`/`owner`
     correctos (`DatasetRegistered`, `PriceUpdated`, `DatasetRemoved`).
3. En una transacción SQL:
   - insertar en `catalog_events` con `ON CONFLICT (idempotency_key) DO
     NOTHING`; si no inserta, responder `duplicate: true` sin tocar
     `datasets`;
   - leer la fila actual;
   - si el evento es más antiguo que `(state_block, state_log_index)`,
     actualizar solo metadatos si es `PUBLISHED`/`REACTIVATED` y su orden
     es más nuevo que `(metadata_block, metadata_log_index)`; responder
     `ignored: true`;
   - si es más nuevo, hacer upsert de estado (`active`, `price_wei`,
     `last_tx_hash`, orden) y, en publicaciones/republicaciones, de
     metadatos y su orden.
4. Responder `{ applied, duplicate, ignored }`.

- Si el RPC no está disponible o la verificación falla, responder `503` sin
  aplicar; el outbox reintenta.
- Si un `PRICE_UPDATED`/`REMOVED` llega sin fila, se crea la fila con
  `owner` on-chain, `price_wei` del evento, `active` on-chain, metadatos
  vacíos y el orden del evento; un `PUBLISHED` posterior pero más antiguo
  solo actualiza metadatos si su orden es más nuevo que el de metadatos.
  Así convergen las entregas fuera de orden.

**Endpoints**:

- `POST /catalog-api/events` — body `{ event, signature }`; respuestas
  `200 {applied|duplicate|ignored}`, `400` validación, `401` firma,
  `422` verificación on-chain, `503` RPC disponible.
- `GET /catalog-api/datasets/:id` — `{ id, owner, priceWei, active,
  metadata, stateBlock, stateLogIndex }` o `404`.
- `GET /catalog-api/health` — `{ ok: true }`.
- Límite de body 64 KB; `Content-Type: application/json`; sin CORS (Vite
  proxy en desarrollo; bind a `127.0.0.1`).

**Vite**: `server.proxy["/catalog-api"] = "http://127.0.0.1:3002"`.

### 3. Cliente nuevo (`client-v2/`)

**Precio exacto** (`src/lib/price.ts`):

- `parseEthToWei(input: string): bigint`:
  - `trim`; rechaza vacío;
  - rechaza `,`, `e`/`E`, signos, separadores de miles y cualquier carácter
    fuera de `[0-9.]`;
  - exige como máximo un punto y hasta 18 decimales;
  - usa `parseUnits(texto, 18)` de ethers (string, sin coma flotante);
  - comprueba `wei <= 2^256 - 1`.
- `formatWeiToEth(wei: bigint): string` con `formatUnits` y recorte de
  ceros finales, para mostrar.
- Mensajes de error en inglés, p. ej. `"Enter a price in ETH (up to 18
  decimals)."`, `"Price cannot be empty."`, `"Price cannot have more than
  18 decimals."`.

**Identificador** (`src/lib/identifier.ts`):

- `normalizeDatasetId(input: string): string`:
  - `trim`; exige `/^0x[0-9a-fA-F]{64}$/`;
  - rechaza todo ceros;
  - devuelve minúsculas.

**Metadatos** (`src/lib/catalog-metadata.ts`):

- `schemaVersion: "1.0"`.
- `type`: `genomics` | `imaging`.
- Genómica: `format` ∈ {`BAM`, `CRAM`, `VCF`}; `sex` con
  `{system: "http://hl7.org/fhir/administrative-gender", code:
  "male"|"female"|"other"|"unknown", display}`; `age` (entero opcional),
  `country` (texto opcional).
- Imagen: `format: "DICOM"`; `modality` con
  `{system: "http://dicom.nema.org/resources/ontology/DCM", code:
  "XR"|"PET", display}`; `anatomy` con `{system:
  "http://snomed.info/sct", code, display}` (Leg/Pancreas); `device`
  opcional `{manufacturer: "Shimadzu"|"LG Biocare", type?: {system,
  code, display}}`; `resolution` (texto opcional).
- Tabla de equivalencia (la UI nueva solo ofrece estos valores; el legado
  conserva sus etiquetas en su cliente):

  | Campo | Legado | Sistema | Código |
  |---|---|---|---|
  | format | BAM-FILE | GA4GH file format | `BAM` |
  | format | VCF | GA4GH file format | `VCF` |
  | sex | Male | FHIR AdministrativeGender | `male` |
  | sex | Female | FHIR AdministrativeGender | `female` |
  | modality | XR | DICOM | `XR` |
  | modality | PET | DICOM | `PET` |
  | anatomy | Leg | SNOMED CT | `30021000` (verificar en el navegador oficial) |
  | anatomy | Pancreas | SNOMED CT | `15776009` (verificar en el navegador oficial) |
  | device | Shimadzu | FHIR Device | `manufacturer: "Shimadzu"` |
  | device | LG Biocare | FHIR Device | `manufacturer: "LG Biocare"` |

- `validateMetadata(metadata)` devuelve errores por campo; los campos
  requeridos dependen de `type` (genómica: format+sex; imagen:
  modality+anatomy). `format` y los códigos deben llevar sistema/código.
- `stableStringify` y `metadataHash` (keccak256) para la firma.

**Outbox** (`src/lib/outbox.ts`):

- Clave `cypherdream.catalog.outbox.v1`; array JSON versionado.
- Entrada: `{ id, idempotencyKey, status: "draft"|"sent"|"confirmed"|
  "failed", event, signature?, txHash?, blockNumber?, transactionIndex?,
  logIndex?, attempts, nextAttemptAt, lastError? }`.
- `enqueueDraft(event)` antes de enviar la transacción.
- `markSent(id, txHash)` inmediatamente tras `sendTransaction`.
- `markConfirmed(id, receipt, order, signature)` tras el recibo.
- `markSynced(id)` y `markFailure(id, error)`.
- `useOutboxSync()`:
  - al cargar y cada 10 s, procesa entradas;
  - `draft` sin txHash: no hay nada que reintentar; se muestra "not sent"
    y se puede descartar;
  - `sent` con txHash: consulta el recibo; si confirmado, completa; si
    revertido, falla; si pendiente, espera;
  - `confirmed` sin firma: pide la firma al wallet y la guarda;
  - `confirmed` con firma: POST a la API; `200` ⇒ `synced`; `503`/red ⇒
    backoff; `4xx` ⇒ `failed` con mensaje;
  - serializa con `navigator.locks` si existe; si no, un mutex en memoria.
- La UI muestra `IndexSyncBadge`: `Synced`, `Pending index`, `Needs
  signature`, `Failed`, `Not sent`.

**Hooks y pantallas**:

- `useSellerDatasets(account)`:
  - lee de la cadena `getOwnerDatasetsHistory(account)`,
    `isDatasetActive(id)`, `getDatasetInfo(id)`, `getDatasetOwner(id)`;
  - lee metadatos de la API por id (fallo ⇒ `pending`);
  - combina con el estado del outbox;
  - devuelve activos, retirados y pendientes.
- `useCatalogMutations()`:
  - `publish({ id, price, metadata })`: valida, crea draft, envía
    `registerDataset`, marca sent, espera, firma y sincroniza;
  - `updatePrice({ id, price })`: valida, envía `updateDatasetPrice`;
  - `remove(id)`: envía `removeDataset`;
  - `republish({ id, price, metadata })`: envía `registerDataset` (misma
    función; el contrato reactiva).
  - Invalida `["seller-datasets", account]` y `["roles"]` tras confirmar.
- `PublishDatasetForm`:
  - campos: Dataset ID, Price (ETH), Type (Genomics/Imaging), campos
    dinámicos, submit;
  - validación local; errores en inglés; submit deshabilitado mientras
    hay una operación en curso;
  - muestra el txHash, el estado del índice y el error de revert.
- `MyDatasets`:
  - lista de activos y retirados; precio, estado, metadata y badge;
  - acciones: Edit price, Remove, Republish;
  - confirmación de baja; guarda P10 mostrada como error de revert;
  - estado vacío.
- `App.tsx`: rutas `/vendor/publish` y `/vendor/datasets`; `Profile`
  VendorView con enlaces; `Marketplace.tsx` sigue como shell de S-06 (no
  buscador).
- Role gating: `useRoles` ya existe; las páginas exigen `vendor` (admin no
  publica; comprador no accede).

### 4. Tests y árbitro

- **Contrato**:
  - `blockchain/test/catalogo.test.ts` (Hardhat/ethers): unicidad global,
    retirada no comprable, propiedad permanente, republicación, P10
    (compra en curso vs cerrada/recuperada), precio con custodia,
    getters/historial.
  - `test/caracterizacion/contrato/c02-catalogo.test.js`: reescribir
    RN-08/A-09, RN-12/A-03 y RN-11/P10 citando las decisiones; añadir
    casos de republicación y bloqueo del segundo vendedor.
  - `master-contrato/`: revisar `escenario.js`; si incluye colisión, baja o
    compra tras baja, regenerar `master-contrato.json` con
    `node generar.js` y citar P6/P8/P10/P25.
  - `01-conversion-eth-wei.test.js` y `09-formularios-taxonomias.test.js`
    NO se tocan (legado).
- **Cliente (Vitest)**:
  - `price.test.ts`: 0.07 → 70000000000000000; 1 wei; 18 decimales; vacío,
    19 decimales, coma, exponente, negativo, no numérico → error.
  - `identifier.test.ts`: válido, mayúsculas, longitud, cero, prefijo.
  - `catalog-metadata.test.ts`: opciones estándar, campos requeridos,
    rechazo de etiquetas legadas, hash estable.
  - `outbox.test.ts`: draft→sent→confirmed→synced; reintento; duplicado;
    fuera de orden; revertido; firma pendiente.
  - `PublishDatasetForm.test.tsx` y `MyDatasets.test.tsx`: validación,
    estados, role gating, acciones.
- **API (`node --test`)**:
  - migración y seed de un dataset;
  - idempotencia por `idempotencyKey`;
  - orden por bloque/log (evento viejo ignorado; metadatos antiguos
    actualizan solo metadata si son más nuevos);
  - firma inválida/tercero; txHash inválido; RPC caído ⇒ 503;
  - `GET /datasets/:id` y health.
  - Requiere PostgreSQL (`indice_test` o esquema de test); el test se salta
    con un mensaje claro si no hay `DATABASE_URL`/Postgres.
- **Manual**:
  - `onchain-validation.cjs`: despliega, aprueba vendedores, publica,
    colisión, baja, compra retirada, republicación, P10.
  - `api-validation.cjs`: levanta la API contra Postgres, publica, simula
    índice caído, reintenta, duplicado, fuera de orden.
  - `pruebas-ui.md`: T1 publicar, T2 precio vacío, T3 colisión, T4 cambio
    de precio con custodia, T5 baja, T6 compra retirada, T7 republicación,
    T8 outbox pendiente, T9 role gating.

### 5. Orden de implementación

1. Contrato + Hardhat tests + `c02` + master; `npm test` base.
2. Esquema/migración + API + tests de API.
3. Cliente: libs exactas, metadatos, outbox, API client.
4. Pantallas y hooks; Vitest.
5. Vite proxy, quickstart, kit manual.
6. Verificación completa: 235 base, Hardhat, Vitest, API, `tsc -b`, legacy
   diff vacío, `git diff --check`.

## Complexity Tracking

No hay violaciones de la constitución que justificar. El único incremento
de complejidad (servicio de índice + outbox) está exigido por A-06 y la
decisión de stack 4; la alternativa (indexer on-chain o base de datos
única) se pospone a S-10.

## Riesgos y mitigaciones

- **Códigos SNOMED CT**: los valores propuestos para Leg/Pancreas se
  verifican en el navegador oficial antes de cerrar la tarea; si cambian,
  se actualiza la tabla y los tests.
- **Firma de metadatos**: añade un segundo prompt al wallet; se explica en
  la UI y se puede reintentar. Si el usuario rechaza, el dataset queda
  on-chain y el índice pendiente, sin pérdida.
- **localStorage**: el outbox es duradero entre recargas, pero se pierde si
  se borran los datos del sitio. Se documenta en la spec/quickstart; la
  cadena sigue siendo la verdad y el vendedor puede republicar/actualizar
  para regenerar el evento.
- **RPC del API**: si el nodo no está disponible, la API responde 503 y el
  outbox reintenta; no aplica datos sin verificar.
- **Regeneración del master**: se hace solo si el escenario cambia; el
  commit cita P6/P8/P10/P25. Si no cambia, se conserva.
- **Docker daemon**: el quickstart exige `docker compose up -d postgres`;
  si no está arrancado, los tests de API se saltan con aviso.
- **P10 y doble decremento**: el decremento se hace solo si `balances > 0`;
  se cubre con un test de retirada seguida de recuperación con saldo 0.

## Re-evaluación constitucional post-diseño

- El diseño no cambia comportamiento fuera de las decisiones citadas.
- El contrato conserva las firmas existentes y añade getters; el cliente
  legado no lo consume.
- El índice es derivado y verificable; no sustituye a la cadena.
- No se añaden dependencias no aprobadas.
- El legado y los tests congelados ajenos a S-02 quedan intactos.

Resultado: **PASS**.
