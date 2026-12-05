# Fase 0 — Investigación y decisiones (Tiempos y plazos)

> Resuelve las incógnitas técnicas de `plan.md`. No quedan
> `NEEDS CLARIFICATION`: P1/P1b y P11 están ratificadas y A-48 cierra la
> cuestión del calendario.

## D1. Plazo: constante de 5 días

- **Decisión**: `withdrawalWaitPeriod = 5 days` (432 000 s), una sola
  constante para los dos relojes.
- **Razón**: P1/P1b (acta 2026-11-18, RG) fijan 5 días para cobro y
  recuperación; el contrato actual fija 5 minutos
  (`blockchain/contracts/Marketplace.sol:71`).
- **Alternativas descartadas**: (a) variable configurable → introduce
  gobierno y estado que el negocio no pidió; (b) plazos de calendario
  (fechas, fin de mes, bisiestos) → A-48 confirma que no existe esa lógica y
  no se introduce.

## D2. Frontera: inclusiva

- **Decisión**: `>=` en `withdrawTransactionBalance`
  (`Marketplace.sol:352`) y `recoverTransactionBalance`
  (`Marketplace.sol:373`).
- **Razón**: P11 (acta 2026-11-18, RG) ordena «5 días o más»: en el segundo
  exacto ya se puede cobrar/recuperar; hoy `>` lo impide.
- **Alternativa descartada**: mantener `>` y un segundo de gracia →
  contradice la decisión ratificada.

## D3. Fuente de tiempo del cliente nuevo

- **Decisión**: leer `getTime()` y `getWithdrawalPeriod()` UNA vez, anclar la
  hora de cadena y avanzar con un desfase local (`Date.now()`), refrescando
  cada segundo.
- **Razón**: la hora relevante es el timestamp de bloque (`getTime`,
  `Marketplace.sol:599`); hacer RPC cada segundo satura la cartera y puede
  desincronizar.
- **Alternativas descartadas**: (a) solo reloj local → puede divergir del
  bloque; (b) `getTime()` por segundo → coste y ruido innecesarios.

## D4. Formato de la cuenta atrás

- **Decisión**: mostrar días/horas/minutos (p. ej. `4d 23h 59m`).
- **Razón**: con 5 días, expresarlo solo en minutos (7 200) es ilegible; el
  formato corto conserva la precisión útil.
- **Alternativa descartada**: minutos como el legado → pensado para 300 s.

## D5. Custodia inexistente (checkpoint 0)

- **Decisión**: estado vacío explícito («No custody») y nunca un número
  negativo.
- **Razón**: A-16, tratamiento «corregir en modernización: temporizador vivo
  y manejo de vacío»; hoy el legado produce −16 666 661 min (RN-46) y el
  contrato devuelve checkpoint 0 (`Marketplace.sol:609-625`).
- **Alternativa descartada**: reproducir el negativo en el cliente nuevo →
  perpetúa el defecto corregible.

## D6. Alcance del cliente en esta fase

- **Decisión**: entregar primitivas reutilizables (lib + hook + componente) y
  una tarjeta de demostración en `Profile`; el cableado a las vistas de
  compra (S-03) y recuperación (S-05) se hará en sus fases.
- **Razón**: strangler y un módulo a la vez (Principio III); aún no existen
  vistas de deals en `client-v2/`.
- **Alternativa descartada**: adelantar las vistas de deals → invadiría
  S-03/S-05.

## D7. Legado intacto

- **Decisión**: `client/` y `test/caracterizacion/04-cuenta-atras.test.js`
  no se tocan.
- **Razón**: el 04 congela el cliente legado (RN-45/RN-46); el
  comportamiento nuevo vive solo en `client-v2/`.

## D8. Golden master on-chain

- **Decisión**: regenerar `master-contrato/` con P1/P11 citadas; re-basar la
  rama de recuperación a `+432 000`.
- **Razón**: el escenario fija hoy `9110 + 301`; la constante y el operador
  cambian el comportamiento y posiblemente el gas.
