# Contrato de compra — `Marketplace.purchaseDataset`

Fecha: 2026-12-05. Contrato de comportamiento que el cliente nuevo consume.
Fuente: `blockchain/contracts/Marketplace.sol:311-355` (estado actual de
S-02) con el cambio A-04 de S-03.

## Firma (sin cambio de ABI)

```solidity
function purchaseDataset(bytes32 id, address owner)
    whenNotPaused
    payable
    public;
```

- `id`: identificador del dataset (`bytes32`).
- `owner`: dirección del vendedor; con A-04 debe ser el propietario
  registrado y activo.
- `msg.value`: importe en wei; debe alcanzar el precio registrado.

## Precondiciones (orden de las guardas)

1. `whenNotPaused`: el contrato no está en pausa.
2. `datasetActive[id] == true` (S-02, P6/A-03).
3. `dataOwner[owner][id] == true` (**A-04, nueva**).
4. `msg.value >= datasetById[id].price` (RN-14).
5. `transactionStatus[owner][id][msg.sender].purchased != true` (RN-16).

Si falla 2, 3, 4 o 5, la transacción REVIERTE sin mover dinero (solo gas).

## Efectos (sin cambio, A-33)

1. Si `msg.value > price`, devolver `msg.value - price` a `msg.sender` en la
   misma transacción (RN-14).
2. Crear/actualizar `transactionStatus[owner][id][buyer]` con
   `balance += price` (RN-17), `purchased = true`, `buyer`, `owner`.
3. Registrar el trío en `transactionsHistory[owner][id]` y
   `transactionsHistoryBuyer[buyer][id]`.
4. `passwordSentbyDataOwner[buyer][id] = false`.
5. Acceso: `datasetsByBuyer[buyer].push(id)` y `dataBuyer[buyer][id] = true`
   (RN-18).
6. `allowWithdrawalbyDataPurchaser[buyer][id] = false`.
7. Custodia del comprador: `withdrawalCustodyBuyer[owner][id][buyer].time =
   block.timestamp` (RN-19).
8. `rejected[buyer][id] = false` (RN-20).
9. `datasetOpenPurchases[id] += 1` (P10).
10. Emitir `PurchasedDataset(buyer, id)`.

## Invariantes resultantes

- Tras una compra que prospera:
  `datasetActive[id] == true` ∧ `dataOwner[owner][id] == true` ∧
  `transactionStatus[owner][id][buyer].balance == datasetById[id].price` ∧
  `dataBuyer[buyer][id] == true`.
- No existe estado alcanzable con custodia ligada a un `owner` que no sea el
  propietario registrado del dataset (A-04).
- `datasetOpenPurchases[id]` cuenta exactamente las compras con
  `balance > 0`.

## Evento

```solidity
event PurchasedDataset(address DataBuyer, bytes32 DatasetId);
```

## Registro de clave pública (sin cambio)

```solidity
function registerPublicKey(address owner, bytes32 id, string memory publicKey)
    whenNotPaused
    public;
```

- Requiere `transactionStatus[owner][id][msg.sender].purchased == true`.
- Requiere `publicKeyStatus[msg.sender] == false`.
- El contrato NO verifica criptográficamente que `publicKey` pertenezca al
  comprador; el cliente la deduce de la firma de la compra (A-02).

Getter de lectura: `getPublicKey(address) returns (string)`; devuelve `""`
si no hay registro.

## Lecturas usadas por el cliente

- `getDatasetOwner(bytes32) returns (address)` — contraste con el índice.
- `getDatasetPrice(bytes32) returns (uint256)` — importe exacto en wei.
- `isDatasetActive(bytes32) returns (bool)` — disponibilidad.
- `getWithdrawalCheckpointStartBuyer(bytes32, address, address)
  returns (uint256)` — punto de control del comprador (S-08).
- `getBuyerDatasetsList(address) returns (bytes32[])` — compras del
  comprador.
