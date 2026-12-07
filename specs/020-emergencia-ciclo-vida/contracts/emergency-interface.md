# Contrato — Interfaz de emergencia (S-09)

**Fecha**: 2026-12-07 · **Spec**: [../spec.md](../spec.md) · **Plan**: [../plan.md](../plan.md)

Interfaz externa del dominio de emergencia del contrato `Marketplace`
(`blockchain/contracts/Marketplace.sol`, Solidity `^0.8.24`). Es la parte del ABI
que consume el cliente nuevo y el árbitro.

## 1. Operaciones conservadas (P11)

```solidity
// OpenZeppelin 5 Pausable + wrappers del marketplace
function pause() public onlyOwner whenNotPaused;   // active -> paused
function unpause() public onlyOwner whenPaused;     // paused -> active
function paused() public view returns (bool);       // estado actual

event Paused(address account);    // OZ 5, al pausar
event Unpaused(address account);  // OZ 5, al reanudar
```

- `pause()` y `unpause()` son **solo del propietario** (`onlyOwner`).
- Guardas de idempotencia: `pause()` con el mercado ya pausado revierte
  (`whenNotPaused`); `unpause()` con el mercado activo revierte (`whenPaused`).
- Toda función de mutación del marketplace lleva `whenNotPaused`; las de lectura
  no.

## 2. Operaciones retiradas (P12)

```solidity
// YA NO EXISTEN en el contrato moderno
// function destroy() public onlyOwner;                 // selfdestruct(owner)
// function destroyAndSend(address _recipient) public onlyOwner;  // selfdestruct(_recipient)
```

- No se hereda `Destructible`; no hay `selfdestruct` alcanzable.
- Llamar a un selector inexistente revierte (no hay `fallback`): no hay no-ops
  silenciosos (A-47 eliminada).
- El balance del contrato (custodias + fees) no puede transferirse en bloque por
  ninguna cuenta, ni siquiera el propietario.

## 3. Invariantes

| ID | Invariante |
|---|---|
| INV-1 | `paused == true` ⇒ toda mutación con `whenNotPaused` revierte. |
| INV-2 | `paused == true` ⇒ las funciones `view` responden con normalidad. |
| INV-3 | La pausa no mueve el balance/custodia (`address(this).balance` constante durante la pausa, salvo gas de las tx que revierten). |
| INV-4 | `pause`/`unpause` solo prosperan desde `owner()`. |
| INV-5 | No existe ninguna función que ejecute `selfdestruct` ni transfiera el balance total del contrato (P12). |
| INV-6 | El mercado no puede quedar en un estado «sin código» alcanzable (A-47 eliminada). |

## 4. Consumo desde el cliente nuevo

- **Lectura** (`usePaused`): `paused()` con proveedor de solo lectura
  (`JsonRpcProvider`, RPC configurable por `VITE_RPC_URL`); también sin wallet.
- **Escritura** (`useEmergency`): `pause()`/`unpause()` con contrato firmado por
  la cuenta conectada; la UI solo muestra los controles si `roles.owner` es
  verdadero.
- **ABI**: `client-v2/src/lib/marketplace-abi.json` debe incluir `pause`,
  `unpause`, `paused` y **no** incluir `destroy`/`destroyAndSend`.
