# Fase 1 — Modelo de datos: tiempos y plazos

> Entidades del dominio temporal tal como las ve el comportamiento destino.
> No hay almacenamiento nuevo; las entidades on-chain ya existen y la
> cuenta atrás es una proyección en el cliente.

## Periodo de custodia

- **Representación**: constante on-chain de 432 000 segundos (5 días).
- **Regla**: idéntica para los dos relojes (P1/P1b).
- **Sin calendario**: aritmética de segundos; no hay meses, bisiestos ni
  zonas horarias (A-48).

## Checkpoint (reloj)

- **Vendedor**: `withdrawalCheckpointStartOwner`, fijado al entregar la
  clave (`passwordUpload`).
- **Comprador**: `withdrawalCheckpointStartBuyer`, fijado al pagar
  (`purchaseDataset`).
- **Valor `0`**: custodia inexistente; el contrato lo devuelve tal cual
  (`Marketplace.sol:609-625`).
- **Frontera**: la acción se permite cuando `now >= checkpoint + 432 000`
  (inclusiva, P11).

## Estado de la cuenta atrás (cliente nuevo)

Estados posibles de `useWithdrawalCountdown`:

| Estado | Condición | Presentación |
|---|---|---|
| `loading` | lectura de `getTime`/`getWithdrawalPeriod` en curso | «Loading…» |
| `empty` | `checkpoint === 0` | «No custody» (sin negativo) |
| `remaining` | `0 < now < checkpoint + period` | `Xd Yh Zm Ws` |
| `expired` | `now >= checkpoint + period` | «Withdrawable» / «Recoverable» |
| `error` | fallo de lectura del contrato | aviso en modo lectura |

Reglas de validación:

- `checkpoint === 0` ⇒ siempre `empty` (A-16).
- El paso de `remaining` a `expired` ocurre exactamente en
  `checkpoint + 432 000` (inclusivo, P11).
- El número mostrado decrece con el tiempo (temporizador vivo, A-16).

## Transiciones temporales (on-chain)

- `purchaseDataset` fija el checkpoint del comprador.
- `passwordUpload` fija el checkpoint del vendedor.
- `withdrawTransactionBalance`:
  - puerta 1 (`allowWithdrawal` previo) → permitida sin espera (RN-29);
  - puerta 2 → permitida si `now >= checkpoint_vendedor + 432 000`;
  - deal rechazada → nunca (RN-37).
- `recoverTransactionBalance` → permitida si `passwordSent == false` y
  `now >= checkpoint_comprador + 432 000` (RN-34).
