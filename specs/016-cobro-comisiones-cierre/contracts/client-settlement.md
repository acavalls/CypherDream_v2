# Contrato del cliente nuevo — cobro y comisiones (S-04)

Fecha: 2026-12-06. Comportamiento que expone el cliente moderno
(`client-v2/`) para el cobro del vendedor y las comisiones del propietario.
No es una frontera de seguridad: el contrato re-verifica todo; la UI decide
qué ofrecer y muestra errores explícitos.

## 1. Lógica pura — `client-v2/src/lib/settlement.ts`

### `decideSale(sale, now) -> SaleDecision`

Espeja las guardas de `withdrawTransactionBalance`:

| Condición (orden) | `state` | `collectable` | `door` |
|---|---|---|---|
| `closed` | `closed` | `false` | `null` |
| `rejected` | `rejected` | `false` | `null` |
| `!delivered` | `pending` | `false` | `null` |
| `authorized` | `authorized` | `true` | `authorization` |
| `now >= checkpoint + period` | `available` | `true` | `time` |
| resto | `waiting` | `false` | `null` |

- El plazo es INCLUSIVO (`>=`), como S-08.
- `now` es el reloj de la cadena (`useChainClock`), con respaldo en el
  `getTime()` observado al cargar.

### `split95_5(custodyWei) -> { sellerWei, feeWei }`

- `sellerWei = custodyWei * 95n / 100n`; `feeWei = custodyWei - sellerWei`.
- A-10: `sellerWei + feeWei === custodyWei` (0 huérfanos).
- Se usa solo como vista previa; la verdad la fija el contrato.

### `saleLabel(state)` / `formatSaleAmount(wei)`

- Etiquetas en inglés (constitución v2.2.0): `Closed`, `Rejected`,
  `Awaiting delivery`, `Authorized by buyer`, `Withdrawal available`,
  `Waiting for the period`.
- Importes con `formatWeiToEth` de `price.ts` (A-23, sin coma flotante).

## 2. Hooks

### `useSellerSales(account)`

- Enumera `getOwnerDatasetsHistory(owner)` ×
  `getOwnerTransactionsHistory(id, owner)` y lee por trío:
  `getTransactionBalance`, `getTransactionWithdrawStatus`,
  `getPasswordUploadStatus`, `getWithdrawalStatus`,
  `getWithdrawalCheckpointStartOwner`; además `getWithdrawalPeriod` y
  `getTime`.
- Deriva `SellerSale` = datos crudos + `split95_5` + `decideSale`.
- Rechazo: `!delivered && checkpoint > 0` (solo `rejectPassword` apaga la
  entrega tras fijar el checkpoint).
- `staleTime` 5 s; se invalida al cobrar.

### `useWithdrawSale()`

- Mutación que llama `withdrawTransactionBalance(buyer, id)` y espera el
  recibo; si el recibo no es `status == 1`, lanza error explícito.
- Sin optimismo: al éxito invalida `seller-sales` y `owner-fees`.
- Sin sesión de escritura: error «Connect a wallet to collect this sale.»

### `useOwnerFees()`

- Lee `getFees()` y `getBalance()` en paralelo; los expone separados
  (`feesWei`, `balanceWei`).
- `withdraw` llama `ownerWithdrawal()`; idempotente (segunda llamada
  transfiere 0) e invalida `owner-fees` al confirmar.
- Sin sesión de escritura: error «Connect the owner wallet to withdraw fees.»

## 3. Componentes

### `SellerSalesList`

- Lista las ventas con importe, estado, vista previa 95/5 y comprador.
- Muestra cuenta atrás para `waiting`/`available`.
- Botón de cobro solo si `collectable`; errores con `role="alert"`.
- Estados vacío/cargando/error explícitos.

### `OwnerFeesPanel`

- Muestra comisiones (`getFees`) y balance total (`getBalance`) por separado,
  con el texto que aclara que el balance incluye custodias abiertas.
- Botón «Withdraw commissions» solo con `canWithdraw` (owner); los admin no
  propietarios ven el panel en solo lectura.
- Errores de lectura y de retirada con `role="alert"`; confirmación visible.

### Integración — `Profile.tsx`

- Vista de vendedor: `SellerSalesList` bajo «Sales».
- Vista de admin: `OwnerFeesPanel` con `canWithdraw={roles.data.owner}`.
- Una sola vista por rol (P24); el legado no se toca.

## 4. Índice (`catalog-api/`)

- Sin cambios de esquema ni de código. El cobro no escribe en el índice; la
  cadena es la fuente de verdad. No se añaden endpoints.

## 5. Errores y fronteras

- Wallet desconectada / sin permiso de escritura → modo lectura y mensaje
  claro; no se inventa estado.
- Cobro no permitido → el contrato revierte; la UI muestra el error del
  recibo y refresca.
- Índice desincronizado no afecta al cobro: la vista lee la cadena.
- No hay coma flotante en ninguna ruta de dinero (A-23).

## 6. Evidencia

- `client-v2/src/lib/settlement.ts`
- `client-v2/src/hooks/useSellerSales.ts`
- `client-v2/src/hooks/useWithdrawSale.ts`
- `client-v2/src/hooks/useOwnerFees.ts`
- `client-v2/src/components/catalog/SellerSalesList.tsx`
- `client-v2/src/components/catalog/OwnerFeesPanel.tsx`
- `client-v2/src/pages/Profile.tsx`
- Tests: `settlement.test.ts`, `useOwnerFees.test.tsx`,
  `OwnerFeesPanel.test.tsx`, `SellerSalesList.test.tsx`, `price.test.ts`.
