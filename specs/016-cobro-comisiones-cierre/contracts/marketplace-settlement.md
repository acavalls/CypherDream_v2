# Contrato de cobro — `Marketplace` (S-04)

Fecha: 2026-12-06. Contrato de comportamiento que el cliente nuevo consume
para cobrar, repartir y cerrar. Fuente:
`blockchain/contracts/Marketplace.sol` con los cambios A-10/A-44/A-45.

## 1. `withdrawTransactionBalance(address buyer, bytes32 id)`

```solidity
function withdrawTransactionBalance(address buyer, bytes32 id)
    onlyDataOwner(id)
    whenNotPaused
    public;
```

### Precondiciones (orden de las guardas)

1. `onlyDataOwner(id)`: solo el propietario registrado del dataset
   (`Marketplace.sol:369`).
2. `whenNotPaused`: el contrato no está en pausa.
3. **Puerta 1** (autorización): `allowWithdrawalbyDataPurchaser[buyer][id]
   == true` ∧ no retirada antes.
4. **Puerta 2** (plazo): `block.timestamp >=
   withdrawalCustodyOwner[msg.sender][id][buyer].time + withdrawalWaitPeriod`
   ∧ no retirada antes. Frontera INCLUSIVA (`>=`), fijada en S-08.
5. `rejected[buyer][id] == false`: una deal rechazada no se cobra.

Si falla cualquiera, la transacción REVIERTE sin mover dinero (solo gas).

### Efectos

1. Si `balance > 0`, `datasetOpenPurchases[id] -= 1`.
2. `rest = balance * 95 / 100` (división entera).
3. `feeValue = balance - rest` (**A-10**: la comisión absorbe el redondeo).
4. `fees += feeValue`.
5. `transactionStatus[msg.sender][id][buyer].balance = 0`.
6. `transactionBalanceWithdraw[msg.sender][id][buyer] = true`.
7. `payable(msg.sender).transfer(rest)`.
8. Emite `BalanceWithdrawn(msg.sender, id, balance)`.

**A-45**: este flujo NO escribe `allowWithdrawalbyDataPurchaser`; esa marca
solo la escribe `allowWithdrawal` del comprador (`Marketplace.sol:293`).

### Invariantes resultantes

- `rest + feeValue == balance` para todo `balance` (0 wei huérfanos).
- Tras el cobro: `balance == 0` ∧ `transactionBalanceWithdraw == true`
  (cierre irreversible, RN-32).
- La marca del comprador conserva su valor previo (solo cambia si el
  comprador llama `allowWithdrawal`).

### Evento

```solidity
event BalanceWithdrawn(address DataOwner, bytes32 DatasetId, uint256 Amount);
```

## 2. `ownerWithdrawal()`

```solidity
function ownerWithdrawal() onlyOwner public;
```

- Transfiere el acumulador `fees` completo al propietario y lo pone a 0
  (RN-33).
- Idempotente: con `fees == 0` prospera y transfiere 0, sin revertir.
- No toca las custodias abiertas; el contrato conserva la custodia íntegra
  de las deals no cerradas.

### Evento

```solidity
event OwnerWithdrawal(address Owner, uint256 Amount);
```

## 3. `getFees()` (A-44)

```solidity
function getFees() public view returns (uint256);
```

- Devuelve SOLO el acumulador de comisiones (`Marketplace.sol:744-750`).
- Getter nuevo: no cambia firmas existentes.

## 4. `getBalance()` (A-44, sin cambio)

```solidity
function getBalance() public view returns (uint256);
```

- Devuelve `address(this).balance`: el balance TOTAL, custodias abiertas
  incluidas.
- NO son las comisiones. Con custodias abiertas, `getBalance() > getFees()`;
  sin huérfanos, `getBalance() == custodias + getFees()`.

## 5. Lecturas usadas por el cliente

| Getter | Devuelve |
|---|---|
| `getWithdrawalStatus(buyer, id)` | marca de autorización del comprador |
| `getTransactionWithdrawStatus(id, buyer, owner)` | deal cerrada por el vendedor |
| `getPasswordUploadStatus(buyer, id)` | entrega realizada (S-05) |
| `getWithdrawalCheckpointStartOwner(id, buyer, owner)` | checkpoint de entrega |
| `getWithdrawalCheckpointStartBuyer(id, buyer, owner)` | checkpoint de compra |
| `getWithdrawalPeriod()` | 5 días en segundos |
| `getTime()` | reloj de la cadena |
| `getTransactionBalance(id, buyer, owner)` | custodia pendiente |
| `getDatasetOpenPurchases(id)` | compras en curso del dataset |
| `getOwnerDatasetsHistory(owner)` | datasets del vendedor (incluye retirados) |
| `getOwnerTransactionsHistory(id, owner)` | compradores de un dataset |
| `getBalance()` / `getFees()` | total / comisiones |

Evidencia: `Marketplace.sol:573`, `:580`, `:622`, `:643`, `:650`, `:657`,
`:664`, `:671`, `:686`, `:707`, `:736`, `:744`.

## 6. Preservado de S-08 / S-05 (no se reimplementa)

- Frontera temporal inclusiva de 5 días (`>=`) y dos puertas.
- `allowWithdrawal` idempotente (A-46).
- Recuperación del comprador al 100 % sin comisión (RN-31).
- `rejectPassword` deja la deal no cobrable y conserva su checkpoint.
