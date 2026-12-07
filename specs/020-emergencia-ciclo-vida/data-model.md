# Data Model — S-09 Emergencia y ciclo de vida

**Fecha**: 2026-12-07 · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

Este módulo no introduce almacenamiento nuevo. Modela el **estado de emergencia**
del contrato y el estado de UI que lo refleja.

## 1. Estado on-chain

### PauseState (contrato)

| Campo | Tipo | Origen | Reglas |
|---|---|---|---|
| `paused` | `bool` | `Pausable.paused()` (OpenZeppelin 5) | `false` por defecto; `true` tras `pause()` del propietario; `false` tras `unpause()` |
| `owner` | `address` | `Ownable.owner()` | Único autorizado de `pause()`/`unpause()` (`onlyOwner`) |

- **Transiciones**: `active → paused` (`pause`, solo owner) y `paused → active`
  (`unpause`, solo owner). No existe transición a «destruido» (P12).
- **Efecto de `paused = true`**: toda función con `whenNotPaused` revierte
  (registro, compra, entrega, retiro, altas de admin, etc.); las funciones de
  lectura (`view`) siguen disponibles; el balance/custodia no cambia.
- **Invariante P12**: no hay ninguna función capaz de transferir el balance total
  ni de eliminar el código del contrato.

### Delta de interfaz (ABI)

| Operación | Antes (portado Fase 0) | Después (S-09) |
|---|---|---|
| `pause()` | presente (`onlyOwner`) | **se conserva** |
| `unpause()` | presente (`onlyOwner`) | **se conserva** |
| `paused()` | presente (view) | **se conserva** |
| `destroy()` | presente (`onlyOwner`, `selfdestruct`) | **se retira** (P12) |
| `destroyAndSend(address)` | presente (`onlyOwner`, `selfdestruct`) | **se retira** (P12) |
| Eventos `Paused`/`Unpaused` | OZ 5 (`Paused(address)`) | **se conservan** |

## 2. Estado de UI

### PauseSnapshot (cliente)

| Campo | Tipo | Reglas |
|---|---|---|
| `state` | `"unknown" \| "active" \| "paused"` | `unknown` mientras carga o si falla la lectura; con `error`, no se afirma que el mercado esté activo |
| `paused` | `boolean \| undefined` | derivado de `paused()`; `undefined` si desconocido |
| `source` | `"read-only" \| "wallet"` | la lectura usa proveedor público por defecto (también sin wallet) |

- **Regla fail-safe**: si `state === "unknown"`, las acciones de mutación se
  deshabilitan/advierten y el aviso indica que no se pudo confirmar el estado.

### EmergencyControls (propietario)

| Campo | Tipo | Reglas |
|---|---|---|
| `isOwner` | `boolean` | de `roles.owner` (`checkMKOwnerStatus`); independiente del rol admin |
| `canPause` | `boolean` | `isOwner && state === "active"` |
| `canUnpause` | `boolean` | `isOwner && state === "paused"` |
| `pending` | `boolean` | mientras hay una mutación `pause`/`unpause` en vuelo |

## 3. Reglas de validación (derivadas de los FR)

1. Solo `owner` puede pausar/reanudar; desde otra cuenta la transacción revierte
   en cadena y la UI no muestra los controles (FR-005, FR-009).
2. Con `paused = true`, ninguna mutación on-chain prospera y el balance/custodia
   permanece (FR-001..FR-003).
3. Las lecturas (`getDatasetPrice`, `paused`, consultas de estado, catálogo)
   siguen vivas en pausa (FR-002).
4. `destroy`/`destroyAndSend` no existen; intentarlas revierte y el balance sigue
   en el contrato (FR-006, FR-007).
5. El aviso de pausa se muestra en todas las páginas y también sin wallet
   (FR-008).

## 4. Superficies de mutación afectadas por el bloqueo

| Acción | Componente / hook |
|---|---|
| Publicar dataset | `pages/PublishDataset.tsx` · `useDatasetPublishJob` / `useCatalogMutations` |
| Editar precio / eliminar dataset | `PriceEditor`, `RemoveDatasetDialog` · `useCatalogMutations` |
| Comprar | `PurchasePanel` · `usePurchaseDataset` |
| Entregar IV+clave | `DeliverKeysDialog` · `useDeliverKeys` |
| Autorizar cobro / recuperar | `BuyerDatasetList` · `useAllowWithdrawal` / `useRecovery` |
| Retirar / cobrar venta | `SellerSalesList` · `useWithdrawSale` |
| Cobrar comisiones | `OwnerFeesPanel` · `useOwnerFees` |
| Admin / solicitud de vendedor | `AdminPanel`, `Profile` · `usePermissions` |

Descargar (off-chain, S-05) no es una mutación on-chain y no se bloquea por la
pausa.
