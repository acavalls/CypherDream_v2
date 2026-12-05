# Contrato de catálogo: cambios ABI y comportamiento

**Feature**: `014-catalogo-publicacion-precio` | **Date**: 2026-12-05

Documento de contrato para el cambio de `blockchain/contracts/Marketplace.sol`.
No sustituye a la spec; fija la interfaz observable que consumen el cliente
nuevo, los tests y el índice.

## Funciones modificadas

### `registerDataset(bytes32 id, uint256 price)`

- **Permiso**: `onlyDataOwnerStatus` + `whenNotPaused` (sin cambio).
- **Precondiciones**:
  - `dataOwner[msg.sender][id] != true` (no duplicado activo del mismo
    vendedor);
  - `datasetOwner[id] == address(0) || datasetOwner[id] == msg.sender`
    (P8; primer registrante permanente);
  - `datasetActive[id] == false` (si está activo, revierte; el caso del
    mismo vendedor ya lo cubre la primera guarda).
- **Efectos**:
  - si es el primer registro, `datasetOwner[id] = msg.sender`;
  - `datasetActive[id] = true`;
  - alta en `datasetsByOwner[msg.sender]` (lista activa) y en
    `registeredDatasetsId` (lista global activa);
  - alta en `datasetsByOwnerHistory[msg.sender]` solo la primera vez;
  - `dataOwner[msg.sender][id] = true`;
  - `datasetById[id] = { id, price }`.
- **Evento**: `DatasetRegistered(id)` (también en republicación).
- **Revierte**: vendedor no aprobado; duplicado activo; id de otro
  vendedor; contrato pausado.

### `updateDatasetPrice(bytes32 id, uint256 newPrice)`

- **Permiso**: `onlyDataOwner(id)` + `whenNotPaused` (sin cambio).
- **Precondición nueva**: `datasetActive[id] == true` (P6).
- **Efectos**: `datasetById[id].price = newPrice`.
- **Evento**: `PriceUpdated(id, oldPrice, newPrice)`.

### `removeDataset(bytes32 id)`

- **Permiso**: `onlyDataOwner(id)` + `whenNotPaused` (sin cambio).
- **Precondición nueva**: `datasetOpenPurchases[id] == 0` (P10; sustituye
  `transactionsHistory.length == 0`).
- **Efectos**:
  - `datasetActive[id] = false`;
  - `delete datasetById[id]` (precio 0);
  - `dataOwner[msg.sender][id] = false`;
  - swap-delete en `registeredDatasetsId` y en
    `datasetsByOwner[msg.sender]`;
  - **no** borra `datasetOwner[id]` ni `datasetsByOwnerHistory`;
- **Evento**: `DatasetRemoved(msg.sender, id)`.

### `purchaseDataset(bytes32 id, address owner)`

- **Precondición nueva**: `datasetActive[id] == true` (P6/A-03).
- **Efectos**: los mismos que antes (precio, refund, custodia, historial),
  más `datasetOpenPurchases[id] += 1`.
- **No cambia**: la validación de `owner` (A-04) queda fuera de S-02.

### `withdrawTransactionBalance(address buyer, bytes32 id)`

- **Efecto nuevo**: si `balances > 0`, `datasetOpenPurchases[id] -= 1`
  antes de poner el saldo a 0.
- **Sin cambio**: puertas de retirada, reparto 95/5, eventos.

### `recoverTransactionBalance(address owner, bytes32 id)`

- **Efecto nuevo**: si `balances > 0`, `datasetOpenPurchases[id] -= 1`
  antes de poner el saldo a 0.
- **Sin cambio**: condiciones de recuperación, borrado de estado, eventos.

## Getters nuevos

| Firma | Retorno | Uso |
|---|---|---|
| `getDatasetOwner(bytes32 id)` | `address` | Propietario permanente (activo o retirado). |
| `isDatasetActive(bytes32 id)` | `bool` | Vigencia (P6). |
| `getDatasetOpenPurchases(bytes32 id)` | `uint256` | Compras en curso (P10). |
| `getOwnerDatasetsHistory(address owner)` | `bytes32[]` | Todos los ids del vendedor, incluidos retirados. |
| `getOwnerDatasetsHistoryCount(address owner)` | `uint256` | Longitud del historial. |

## Getters existentes

Sin cambios de firma. `getDatasetPrice` devuelve 0 para un dataset
retirado (el struct se borra). `getOwnerDatasetsList` y
`getTotalDatasets` devuelven solo activos.

## Eventos

Se conservan los eventos existentes:

```solidity
event DatasetRegistered(bytes32 DatasetId);
event PriceUpdated(bytes32 DatasetId, uint256 oldPrice, uint256 newPrice);
event DatasetRemoved(address DataOwner, bytes32 DatasetId);
```

El índice usa `DatasetRegistered` tanto para publicación como para
republicación; el tipo `REACTIVATED` es una distinción del evento de
catálogo del cliente, no un evento on-chain nuevo.

## Invariantes verificables

- Un segundo vendedor no puede registrar un id ya registrado.
- El primer vendedor puede republicar tras la baja; el segundo no.
- Un dataset retirado tiene precio 0 y `purchaseDataset` revierte.
- La baja exige `datasetOpenPurchases == 0`; las compras cerradas o
  recuperadas no bloquean.
- La baja no borra `datasetOwner` ni el historial.
- Las listas activas se reordenan por swap-delete; el historial es
  append-only.

## Compatibilidad

- El cliente legado no consume este contrato (estrategia dos fases).
- Las firmas existentes se conservan; solo se añaden getters y guardas.
- Los tests de caracterización `c02` y el master on-chain se actualizan
  citando P6/P8/P10/P25; el resto de la red congelada no cambia.
