# Data Model: Cobro, comisiones y cierre (modernizado)

Fecha: 2026-12-06. S-04 no introduce tablas ni migraciones: el cobro vive
entero en la cadena. Este documento fija las entidades on-chain que toca el
cobro, el reparto 95/5, las comisiones y el cierre, y su reflejo de solo
lectura en el cliente nuevo.

## Sin cambios en el índice

`catalog-api/` no se modifica: el cobro no escribe en PostgreSQL. La cadena
es la fuente de verdad de custodia, comisiones y estado del deal. Cualquier
proyección del cobro al índice sería de S-05/S-06, si llegara a necesitarse.

## Entidades on-chain

### Deal / transacción (`transactionStatus[owner][id][buyer]`)

| Campo | Tipo | Uso en el cobro |
|---|---|---|
| `balance` | `uint256` | custodia a repartir; pasa a 0 al cerrar |
| `purchased` | `bool` | compra activa; base de la unicidad del trío |
| `buyer`, `owner` | `address` | claves lógicas del deal |

- Clave lógica: `(owner, id, buyer)`.
- Transición del cobro: **abierta → cerrada** cuando el vendedor retira
  (`balance = 0`, `transactionBalanceWithdraw = true`).
- Cierre irreversible: repetir el retiro revierte (RN-32).

### Custodia y puntos de control

| Campo | Tipo | Significado |
|---|---|---|
| `transactionStatus[..].balance` | `uint256` | importe custodiado = precio (RN-17) |
| `withdrawalCustodyOwner[owner][id][buyer].time` | `uint256` | checkpoint de entrega; base del plazo (S-08) |
| `withdrawalCustodyBuyer[owner][id][buyer].time` | `uint256` | checkpoint de compra; base de la recuperación (S-05) |

- El cobro del vendedor reparte `balance`; la recuperación del comprador
  devuelve el 100 % sin comisión (RN-31).

### Reparto (`rest` / `feeValue`, locaux de `withdrawTransactionBalance`)

| Magnitud | Fórmula | Invariante |
|---|---|---|
| `rest` (vendedor) | `balance * 95 / 100` (división entera) | — |
| `feeValue` (comisión) | `balance - rest` | `rest + feeValue == balance` |

- A-10: un solo truncado; la comisión absorbe el redondeo; 0 wei huérfanos.
- Fronteras fijadas: 1→(0,1), 19→(18,1), 20→(19,1), 21→(19,2),
  99→(94,5), 101→(95,6). Múltiplos de 20 no cambian.

### Comisión acumulada (`fees`)

| Campo | Tipo | Significado |
|---|---|---|
| `fees` | `uint256` privado | acumulador del propietario |
| `getFees()` | vista pública | lectura exacta del acumulador (A-44) |
| `ownerWithdrawal()` | transacción `onlyOwner` | transfiere `fees` y lo pone a 0 |

- Solo crece con el cobro del vendedor; no con la recuperación (RN-31).
- Retirar de una pieza: transfiere todo el acumulador y lo reinicia.
- Idempotente: con el acumulador a 0, repetir prospera transfiriendo 0
  (RN-33).

### Marca de autorización del comprador (`allowWithdrawalbyDataPurchaser[buyer][id]`)

| Valor | Significado |
|---|---|
| `false` | el comprador no ha autorizado; el vendedor solo cobra por plazo |
| `true` | el comprador autorizó; el vendedor cobra de inmediato (puerta 1) |

- Solo la escribe `allowWithdrawal` del comprador (A-45); el retiro del
  vendedor NO la escribe.
- Idempotente: reautorizar reescribe `true` y prospera (A-46).
- `getWithdrawalStatus(buyer, id)` es su lectura pública.

### Estado de retiro y rechazo

| Campo | Tipo | Significado |
|---|---|---|
| `transactionBalanceWithdraw[owner][id][buyer]` | `bool` | deal cerrada por el vendedor |
| `rejected[buyer][id]` | `bool` | la deal no es cobrable |
| `passwordSentbyDataOwner[buyer][id]` | `bool` | entrega realizada (S-05) |

- Rechazo detectado en el cliente: `checkpoint > 0` ∧ `passwordSent == false`
  (solo `rejectPassword` apaga la entrega tras fijar el checkpoint).

### Balance del contrato

| Getter | Devuelve |
|---|---|
| `getBalance()` | balance TOTAL (`address(this).balance`): custodias + fees (A-44) |
| `getFees()` | SOLO las comisiones acumuladas |

- Con custodias abiertas y reparto sin huérfanos:
  `getBalance() == custodias + getFees()`.

## Verdad derivada en el cliente (`client-v2/src/lib/settlement.ts`)

| Entidad | Campos | Origen |
|---|---|---|
| `SaleTiming` | `custodyWei`, `checkpoint`, `period`, `delivered`, `authorized`, `closed`, `rejected` | getters del contrato |
| `SaleDecision` | `state`, `collectable`, `door` | función pura `decideSale` |
| `SettlementSplit` | `sellerWei`, `feeWei` | función pura `split95_5` |

Estados de una venta (`SaleState`): `closed`, `rejected`, `pending`,
`authorized`, `available`, `waiting`. Puertas (`SaleDoor`):
`authorization`, `time`, `null`.

## Diagrama de estados de una venta

```text
                   entrega (S-05)                     autorización (comprador)
   compra ───────────────► delivered ────────────────► authorized ──► cobro puerta 1
                              │                                          │
                              │ plazo inclusivo (>= 5 días)              │
                              └──────────────► available ──► cobro puerta 2
                              │                                          │
                              │ rechazo (S-05)                           ▼
                              └──────────────► rejected            closed (balance 0,
                                                                   cierre irreversible)
```

## Reglas de integridad

- **A-10**: tras el cobro, `rest + feeValue == balance`; 0 wei huérfanos.
- **A-44**: `fees` solo se lee por `getFees()`; `getBalance()` no es fees.
- **A-45**: el retiro del vendedor no escribe `allowWithdrawalbyDataPurchaser`.
- **A-46/RN-29**: la autorización es idempotente; las dos puertas usan `>=`.
- **RN-31**: la recuperación devuelve el 100 % y no genera comisión.
- **RN-32**: el cierre es irreversible; repetir el retiro revierte.
- **RN-33**: `ownerWithdrawal` transfiere el acumulador completo y es
  idempotente.
