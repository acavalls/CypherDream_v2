# Data Model: Compra, custodia y pago (modernizado)

Fecha: 2026-12-05. S-03 no introduce tablas ni migraciones: la compra LEE el
índice derivado de S-02 y ESCRIBE en la cadena. Este documento fija las
entidades, sus campos y las transiciones de estado que la compra toca.

## Sin cambios en el índice

`catalog-api/migrations/001_init.sql` no se modifica. La compra solo usa la
tabla existente `datasets` en modo lectura.

### `datasets` (vista de solo lectura para la compra)

| Campo | Tipo | Uso en la compra |
|---|---|---|
| `id` | `TEXT` PK | identificador del dataset (`bytes32`) |
| `owner` | `TEXT` | propietario según el índice; se contrasta con la cadena (A-04) |
| `price_wei` | `NUMERIC(78,0)` | precio entero en wei que se ofrece |
| `active` | `BOOLEAN` | si es `false`, no se ofrece comprar (P6/A-03) |
| `metadata` | `JSONB` | metadatos estándar para mostrar en el detalle |
| `state_block`, `state_log_index` | `BIGINT`/`INTEGER` | orden de la proyección (informativo) |

La compra NO escribe en `datasets` ni en `catalog_events`; la proyección de
compras, si se necesita, corresponde a S-05/S-06.

## Entidades on-chain (fuente de verdad)

### Compra / transacción (`transactionStatus[owner][id][buyer]`)

| Campo | Tipo | Significado |
|---|---|---|
| `id` | `bytes32` | dataset comprado |
| `buyer` | `address` | comprador |
| `owner` | `address` | vendedor; con A-04, propietario REAL verificado |
| `balance` | `uint256` | custodia = PRECIO (no lo pagado) (RN-17) |
| `purchased` | `bool` | compra activa; base de la unicidad por trío (RN-16) |

- Clave lógica: `(owner, id, buyer)`.
- Transiciones: **inexistente → activa** al comprar (si `purchased == false`
  y el owner es el propietario); **activa → inexistente** al recuperar
  (S-05); `balance` pasa a 0 en retiro (S-04) o recuperación (S-05).

### Custodia

- `balance` de la compra: dinero retenido; registra el PRECIO.
- Custodia del comprador: `withdrawalCustodyBuyer[owner][id][buyer].time =
  block.timestamp` al comprar; es el **punto de control de recuperación**
  (RN-19, S-08).
- Custodia del vendedor: `withdrawalCustodyOwner[...]` se fija en la
  entrega (S-05), no en la compra.

### Marca de comprador / acceso

- `dataBuyer[buyer][id] = true` y `datasetsByBuyer[buyer].push(id)` al
  comprar: acceso inmediato (RN-18).
- `allowWithdrawalbyDataPurchaser[buyer][id] = false` al comprar: el retiro
  del vendedor espera autorización del comprador (S-04/S-05).

### Clave pública del comprador (`publicKeys[buyer]`, `publicKeyStatus[buyer]`)

- `string` hex ECIES (sin prefijo `0x`, compatibilidad con el legado).
- `publicKeyStatus` pasa a `true` en el primer registro y no vuelve a
  `false`; no es rotable (RN-21).
- Requiere `transactionStatus[owner][id][buyer].purchased == true`.

### Contador de compras en curso (`datasetOpenPurchases[id]`)

- `+1` al comprar; `-1` al cerrar una compra con `balance > 0` (retiro o
  recuperación). S-03 solo lo incrementa; su decremento es S-04/S-05. La
  baja exige `== 0` (P10).

## Reglas de integridad

- **A-04**: comprar exige `datasetActive[id] == true` ∧
  `dataOwner[owner][id] == true`. Un `owner` no propietario revierte.
- **A-33/RN-14**: `msg.value >= price`; sobrante devuelto en la misma TX;
  custodia = `price`.
- **RN-16**: no se puede comprar dos veces el mismo `(owner, id, buyer)`
  mientras `purchased == true`.
- **A-02**: tras comprar por cualquier camino, se registra la clave pública
  si no existía.
- **P6/A-03**: un dataset retirado (`datasetActive == false`) revierte.

## Diagrama de estados de una compra

```text
        purchaseDataset (owner verificado, value >= price)
inexistente ───────────────────────────────────────────────► activa
     ▲                                                          │
     │                                                          │ recuperación (S-05)
     └──────────────────────────────────────────────────────────┘
                                                                │
                                       retiro del vendedor (S-04) ──► cerrada (balance 0)
```

`activa` confiere acceso y fija el checkpoint; `cerrada` (retiro o
recuperación) permite recomprar (RN-16).
