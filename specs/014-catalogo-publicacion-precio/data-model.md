# Data Model: Catálogo: publicación, precio y baja (modernizado)

**Feature**: `014-catalogo-publicacion-precio` | **Date**: 2026-12-05

## 1. Contrato on-chain

### 1.1 Estado nuevo

| Nombre | Tipo | Descripción |
|---|---|---|
| `datasetOwner` | `mapping(bytes32 => address)` | Primer registrante; permanente, no se borra en la baja. |
| `datasetActive` | `mapping(bytes32 => bool)` | `true` si el dataset está disponible; `false` si está retirado. |
| `datasetOpenPurchases` | `mapping(bytes32 => uint256)` | Compras con saldo en custodia > 0; guarda de baja P10. |
| `datasetsByOwnerHistory` | `mapping(address => bytes32[])` | Lista append-only de ids del vendedor; incluye retirados. |
| `datasetKnownByOwner` | `mapping(address => mapping(bytes32 => bool))` | Evita duplicados en el historial. |

### 1.2 Estado existente que se conserva

- `datasetById[id]` (`Dataset { bytes32 id; uint256 price; }`): precio e id
  del dataset activo; se borra en la baja.
- `datasetsByOwner[owner]`: lista ACTIVA; swap-delete en la baja.
- `registeredDatasetsId`: lista GLOBAL activa; swap-delete en la baja.
- `dataOwner[owner][id]`: permiso de operación del vendedor; `false` tras
  la baja, lo que impide actualizar/retirar hasta republicar.
- `transactionsHistory[owner][id]`: historial de compradores; se conserva
  para S-03/S-05 y ya no es la guarda de baja.
- `transactionStatus[owner][id][buyer]`: estado de la compra; `balance > 0`
  indica compra en curso.

### 1.3 Transiciones

```text
          registerDataset                 removeDataset
  (nuevo) ───────────────▶ ACTIVO ─────────────────────▶ RETIRADO
                              ▲                              │
                              │        registerDataset       │
                              └──────────────────────────────┘
                                  (solo el primer owner)

  ACTIVO ──updateDatasetPrice──▶ ACTIVO (nuevo precio)
  ACTIVO ──purchaseDataset────▶ ACTIVO (compra en curso, si active)
  RETIRADO ──purchaseDataset──▶ REVIERTE (P6/A-03)
```

- `registerDataset`:
  - primer registro: `datasetOwner = msg.sender`, `active = true`,
    `datasetsByOwnerHistory.push(id)`;
  - republicación: solo si `datasetOwner == msg.sender` y `active == false`;
    `active = true`, nuevo precio y metadatos; el historial no duplica.
  - intento de otro vendedor: revierte (P8).
  - intento del mismo vendedor con `active == true`: revierte (duplicado).
- `removeDataset`: exige `active == true`, `dataOwner == true` y
  `datasetOpenPurchases == 0`; `active = false`, borra `datasetById`,
  `dataOwner = false`, swap-delete de listas activas; conserva owner e
  historial.
- `purchaseDataset`: exige `active == true`; incrementa
  `datasetOpenPurchases`; el resto del flujo de compra/custodia no cambia.
- `withdrawTransactionBalance` / `recoverTransactionBalance`: si
  `balances > 0`, decrementan `datasetOpenPurchases`; el saldo pasa a 0.

### 1.4 Invariantes

1. `datasetOwner[id] != address(0)` ⇒ solo ese owner puede registrar,
   actualizar o retirar `id`.
2. `datasetActive[id] == false` ⇒ `getDatasetPrice(id) == 0` y
   `purchaseDataset` revierte.
3. `datasetActive[id] == true` ⇒ `id` está en `registeredDatasetsId` y en
   `datasetsByOwner[datasetOwner[id]]`.
4. `datasetOpenPurchases[id] == 0` ⇔ no hay ninguna compra con
   `transactionStatus.balance > 0`.
5. `datasetsByOwnerHistory[owner]` no contiene duplicados y nunca se
   reduce.
6. La baja no borra `datasetOwner` ni el historial (decisión 2026-12-05).

### 1.5 Getters nuevos

| Función | Retorno |
|---|---|
| `getDatasetOwner(bytes32 id)` | `address` |
| `isDatasetActive(bytes32 id)` | `bool` |
| `getDatasetOpenPurchases(bytes32 id)` | `uint256` |
| `getOwnerDatasetsHistory(address owner)` | `bytes32[]` |
| `getOwnerDatasetsHistoryCount(address owner)` | `uint256` |

Los getters existentes (`getDatasetPrice`, `getDatasetInfo`,
`getOwnerDatasetsList`, `getOwnerDatasetsCount`, `getTotalDatasetsCount`,
`getTotalDatasets`) se conservan; los que listan datasets devuelven solo
activos.

## 2. Índice PostgreSQL

### 2.1 `datasets`

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `TEXT` PK | `0x` + 64 hex, minúsculas. |
| `owner` | `TEXT` | Dirección `0x` + 40 hex, minúsculas. |
| `price_wei` | `NUMERIC(78,0)` | Entero decimal como texto; nunca float. |
| `active` | `BOOLEAN` | Estado de disponibilidad. |
| `metadata` | `JSONB` | Metadatos estándar; `{}` si aún no llegaron. |
| `state_block` | `BIGINT` | Bloque del último evento de estado aplicado. |
| `state_log_index` | `INTEGER` | Índice del log del último evento de estado. |
| `metadata_block` | `BIGINT` | Bloque del último evento de metadatos aplicado. |
| `metadata_log_index` | `INTEGER` | Índice del log del último evento de metadatos. |
| `last_tx_hash` | `TEXT` | Última transacción aplicada. |
| `updated_at` | `TIMESTAMPTZ` | `now()` por defecto. |

Índices: `(active)`, `(owner)`.

### 2.2 `catalog_events`

| Columna | Tipo | Notas |
|---|---|---|
| `idempotency_key` | `TEXT` PK | UUID generado por el cliente. |
| `dataset_id` | `TEXT` | Id del dataset. |
| `event_type` | `TEXT` | `PUBLISHED`, `REACTIVATED`, `PRICE_UPDATED`, `REMOVED`. |
| `owner` | `TEXT` | Dirección que firmó. |
| `block_number` | `BIGINT` | Orden on-chain. |
| `transaction_index` | `INTEGER` | Orden on-chain. |
| `log_index` | `INTEGER` | Orden on-chain. |
| `tx_hash` | `TEXT` | Transacción verificada. |
| `payload` | `JSONB` | Evento completo (incluye metadatos si aplica). |
| `applied_at` | `TIMESTAMPTZ` | `now()` por defecto. |

### 2.3 Reglas de aplicación

- `idempotency_key` repetida ⇒ `duplicate: true`, sin cambios.
- Evento con orden `<= (state_block, state_log_index)` ⇒ no cambia estado;
  si es `PUBLISHED`/`REACTIVATED` y su orden es `> (metadata_block,
  metadata_log_index)`, actualiza solo metadatos; responde `ignored: true`.
- Evento con orden mayor ⇒ upsert de estado; si es publicación o
  republicación, upsert de metadatos y de su orden.
- Evento sin fila previa ⇒ se crea con `owner` on-chain, precio/active del
  evento y metadatos vacíos; un `PUBLISHED` posterior pero más antiguo
  solo actualiza metadatos si procede.
- Si la verificación on-chain falla o el RPC no responde ⇒ `503`, sin
  escritura; el outbox reintenta.

## 3. Evento de catálogo (cliente ↔ API)

```ts
type CatalogEventType =
  | "PUBLISHED"
  | "REACTIVATED"
  | "PRICE_UPDATED"
  | "REMOVED";

interface CatalogEvent {
  idempotencyKey: string;      // UUID v4
  type: CatalogEventType;
  datasetId: string;           // 0x + 64 hex
  owner: string;               // 0x + 40 hex
  priceWei: string;            // decimal string
  active: boolean;
  metadata: DatasetMetadata | null;
  metadataHash: string;        // 0x + 64 hex, o "" si no hay metadata
  blockNumber: number;
  transactionIndex: number;
  logIndex: number;
  txHash: string;              // 0x + 64 hex
}
```

Cadena canónica para la firma EIP-191 (campos en orden fijo, separador
`\n`):

```text
cypherdream-catalog-v1
idempotencyKey:<uuid>
type:<type>
datasetId:<id>
owner:<owner>
priceWei:<priceWei>
active:<true|false>
metadataHash:<hash>
blockNumber:<n>
transactionIndex:<n>
logIndex:<n>
txHash:<txHash>
```

## 4. Metadatos estándar

```ts
interface Code {
  system: string;
  code: string;
  display: string;
}

type DatasetMetadata =
  | {
      schemaVersion: "1.0";
      type: "genomics";
      format: "BAM" | "CRAM" | "VCF";
      sex: Code;                 // FHIR AdministrativeGender
      age?: number;
      country?: string;
    }
  | {
      schemaVersion: "1.0";
      type: "imaging";
      format: "DICOM";
      modality: Code;            // DICOM
      anatomy: Code;             // SNOMED CT
      device?: {
        manufacturer: "Shimadzu" | "LG Biocare";
        type?: Code;             // FHIR Device
      };
      resolution?: string;
    };
```

### 4.1 Tabla de códigos

| Campo | Legado | Sistema | Código | Display |
|---|---|---|---|---|
| format | BAM-FILE | GA4GH file format | `BAM` | BAM |
| format | VCF | GA4GH file format | `VCF` | VCF |
| sex | Male | `http://hl7.org/fhir/administrative-gender` | `male` | Male |
| sex | Female | `http://hl7.org/fhir/administrative-gender` | `female` | Female |
| modality | XR | `http://dicom.nema.org/resources/ontology/DCM` | `XR` | X-ray |
| modality | PET | `http://dicom.nema.org/resources/ontology/DCM` | `PET` | PET |
| anatomy | Leg | `http://snomed.info/sct` | `30021000` | Leg |
| anatomy | Pancreas | `http://snomed.info/sct` | `15776009` | Pancreas |
| device | Shimadzu | FHIR Device | `manufacturer: "Shimadzu"` | Shimadzu |
| device | LG Biocare | FHIR Device | `manufacturer: "LG Biocare"` | LG Biocare |

- Los códigos SNOMED CT se verifican en el navegador oficial antes de
  cerrar la implementación; si cambian, se actualiza la tabla y los tests.
- El cliente nuevo no acepta las etiquetas del legado; el cliente legado
  conserva las suyas y no se toca.

## 5. Outbox del cliente

```ts
interface OutboxEntry {
  id: string;                  // local
  idempotencyKey: string;      // UUID
  status: "draft" | "sent" | "confirmed" | "failed";
  event: CatalogEvent;         // sin txHash/orden hasta confirmar
  signature?: string;
  txHash?: string;
  blockNumber?: number;
  transactionIndex?: number;
  logIndex?: number;
  attempts: number;
  nextAttemptAt: number;       // epoch ms
  lastError?: string;
}
```

- Clave de almacenamiento: `cypherdream.catalog.outbox.v1`.
- `draft`: creado antes de enviar; si no hay txHash, la UI ofrece descartar.
- `sent`: txHash conocido; el sync consulta el recibo.
- `confirmed`: recibo verificado y orden extraído; falta firma y/o POST.
- `failed`: error definitivo (firma inválida, 4xx, revert); se muestra y se
  puede reintentar manualmente.
- `synced` no se persiste como estado: la entrada se elimina tras el 200.
- La UI deriva `Pending index` de las entradas `draft/sent/confirmed` del
  dataset.

## 6. Validaciones

### Precio (cliente nuevo)

- No vacío tras `trim`; solo dígitos y como máximo un punto; hasta 18
  decimales; sin comas, exponentes, signos ni separadores de miles;
  `parseUnits(texto, 18)`; `wei <= 2^256 - 1`.
- `0` es válido (P9); `0.07` ⇒ `70000000000000000` (A-23); vacío ⇒ error
  (A-42).

### Identificador

- `^0x[0-9a-fA-F]{64}$`; no todo ceros; normalizar a minúsculas.

### Metadatos

- `type` obligatorio; genómica: `format` y `sex`; imagen: `modality` y
  `anatomy`.
- Los códigos deben llevar `system`, `code` y `display`; se rechazan las
  etiquetas legadas.
- `metadataHash` se calcula con `stableStringify` + `keccak256`.

### API

- Body máximo 64 KB; JSON válido; campos obligatorios; tipos correctos;
  `datasetId`/`owner`/`txHash` con formato hex; `priceWei` decimal;
  `signature` recuperable; `metadataHash` coincide con `metadata` cuando
  hay metadatos.
