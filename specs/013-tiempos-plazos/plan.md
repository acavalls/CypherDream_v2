# Plan técnico: Tiempos y plazos (modernizado) — Fase 2 (S-08)

**Feature**: `specs/013-tiempos-plazos/spec.md`
**Branch**: `013-tiempos-plazos`
**Consumes**: `decisiones-de-diseno-stack.md` (§2 estrategia en dos fases,
§3 contrato 0.8, §7 cliente Vite+TS, §9 dependencias aprobadas); spec
inversa `specs/008-tiempos-plazos/spec.md`; `registro-de-anomalias.md`
(A-07, A-16, A-48); `plan-de-modernizacion.md:63` y `:134`; constitución
v2.2.0.

## Summary

Modernizar el dominio de tiempos y plazos en dos frentes strangler:

- **Contrato** `blockchain/contracts/Marketplace.sol`: el periodo de espera
  pasa de 5 minutos a **5 días (432 000 s)** en AMBOS relojes (P1/P1b) y la
  frontera pasa de estricta (`>`) a **inclusiva** (`>=`) en la retirada del
  vendedor y en la recuperación del comprador (P11).
- **Cliente nuevo** `client-v2/`: se estrena la cuenta atrás de la custodia
  con el periodo leído del contrato, **temporizador vivo** y **estado vacío**
  ante custodia inexistente (A-16). El cliente legado `client/` y su test
  congelado `04-cuenta-atras` NO se tocan.

El árbitro de caracterización se actualiza en el MISMO commit citando
P1/P11, y el golden master on-chain se regenera con la misma autorización.

## Technical Context

**Language/Version**: Solidity 0.8.24 (portado, decisión §3) con
`evmVersion: constantinople` (`blockchain/hardhat.config.ts:10-17`);
TypeScript 5.5 + React 19 + Vite 5.4 (`client-v2/package.json`).

**Primary Dependencies**: ya aprobadas y presentes (decisión §9): ethers v6,
TanStack Query, Vitest, Testing Library. **SIN dependencias nuevas** en esta
fase.

**Storage**: N/A. El dominio no toca índice ni IPFS.

**Testing**: árbitro `node test/caracterizacion/run.js` (235 tests); Vitest
en `client-v2/` para la cuenta atrás nueva.

**Target Platform**: Hardhat Network local (chainId 31337, demo) y navegador.

**Constraints**: bytecode ejecutable en la EVM del árbitro (constantinople);
sin tocar `client/`, `contracts/`, `migrations/`, `server.js`, `build/`,
`secret.js`, `truffle*.js`.

**Scale/Scope**: un mercado, dos relojes (vendedor y comprador), una
constante de periodo y una cuenta atrás reutilizable.

## Constitution Check

*GATE: pasa antes de la Fase 0; re-evaluado tras el diseño.*

- **I. Comportamiento sagrado por defecto — CUMPLE.** Los únicos cambios
  observables están autorizados: P1/P1b (plazo de 5 días, acta 2026-11-18,
  RG), P11 (frontera inclusiva, acta 2026-11-18, RG) y A-16 (tratamiento
  registrado «temporizador vivo y manejo de vacío»). Todo lo demás se
  preserva (RN-29, RN-34, RN-37, `getTime`, ausencia de calendario).
- **II. El árbitro es la autoridad — CUMPLE.** Los tests de frontera de
  `c01`/`c05`/`c06` y el master se modifican/regeneran en el mismo commit
  citando P1/P11. `04-cuenta-atras` (legado) permanece intacto.
- **III. Estrangulamiento — CUMPLE.** Una sola fase activa (S-08); legado
  intacto; el cliente nuevo evoluciona en su directorio.
- **IV. Dependencias — CUMPLE.** No se añade ninguna dependencia.
- **V. Idiomas — CUMPLE.** Documentación y commits en español; el código
  nuevo (identificadores y textos de UI) en inglés; tests congelados y
  legado conservados tal cual.

Sin violaciones que justificar (Complexity Tracking vacío).

## Decisiones de diseño de la fase

1. **Constante `5 days` (= 432 000 s)** en `withdrawalWaitPeriod`
   (`blockchain/contracts/Marketplace.sol:71`). Es la misma constante para
   los dos relojes: no se duplica ni se hace configurable (A-48: sin
   calendario).
2. **Frontera inclusiva con `>=`** en las dos puertas temporales:
   `withdrawTransactionBalance` (`Marketplace.sol:352`) y
   `recoverTransactionBalance` (`Marketplace.sol:373`). La puerta 1
   (`allowWithdrawal`) sigue sin espera (RN-29).
3. **`getWithdrawalPeriod` devuelve 432 000** sin cambio de firma
   (`Marketplace.sol:593-597`); el ABI del dominio de plazos no cambia.
4. **Tests de frontera re-basados** y re-etiquetados
   «CONGELA comportamiento DESTINO (P1/P11)» en el mismo commit:
   - `c01-roles.test.js`: `getWithdrawalPeriod` 300 → 432 000.
   - `c05-retiro.test.js`: la frontera de X (entrega 5800) pasa a
     437 799/437 800/437 801 (antes/igual/después); los retiros de
     P/Q1/Q2/Q3/W se re-basan a entrega + 432 000; la puerta 1 no cambia
     de semántica (solo comentario).
   - `c06-recuperacion.test.js`: R1 (compra 7000) pasa a
     438 999/439 000 (antes/igual, inclusiva); R3 (7200) a 439 200;
     R4 (7300) a 439 301; D (entrega 7410) a 441 411; los
     `ownerWithdrawal` posteriores se re-basan para seguir después.
5. **Golden master on-chain regenerado** (`master-contrato/`): el escenario
   de recuperación fija hoy `9110 + 301`; se re-basa a `9110 + 432 000`
   (o el mismo instante para demostrar la inclusión) y se regenera con
   P1/P11 citadas. El gas puede cambiar por la constante y el operador.
6. **Cuenta atrás del cliente nuevo**: se implementa como pieza reutilizable
   (lib + hook + componente) porque las vistas de deals llegan en S-03/S-05:
   - `client-v2/src/lib/time.ts`: funciones puras
     `remainingSeconds(checkpoint, now, period)`, `formatRemaining(...)`
     (días/horas/minutos/segundos) y detección de custodia inexistente
     (`checkpoint === 0` → estado vacío).
   - `client-v2/src/hooks/useWithdrawalCountdown.ts`: lee
     `getWithdrawalPeriod` y `getTime` una vez (TanStack Query), ancla la
     hora de cadena y avanza con un `setInterval` local de 1 s; nunca hace
     una lectura por segundo.
   - `client-v2/src/components/timing/WithdrawalCountdown.tsx`: muestra la
     cuenta atrás viva o el aviso de custodia inexistente.
   - `client-v2/src/pages/Profile.tsx`: tarjeta de demostración en modo
     lectura con la cuenta atrás de 5 días, hasta que S-03/S-05 cableen los
     deals reales (decisión de alcance de esta fase).
7. **El reloj de referencia es el de la cadena**: `getTime()` una vez al
   montar + desfase local; no se usa solo `Date.now()` para evitar
   divergencias con el timestamp de bloque.
8. **`04-cuenta-atras` no se toca**: congela el cliente LEGADO (RN-45/RN-46,
   negativo gigante). El comportamiento nuevo solo existe en `client-v2/`.
9. **A-50 (cambio de cuenta) queda fuera de alcance**: registrada para el
   módulo de cliente que corresponda; no se cuela en S-08.

## Impacto preciso en el árbitro

| Fichero congelado | Efecto | Autorización |
|---|---|---|
| `c01-roles.test.js` (`getWithdrawalPeriod`) | 300 → 432 000 (texto + assert) | P1/P1b |
| `c05-retiro.test.js` frontera de X | 6099/6100/6101 → 437 799/437 800/437 801; 437 800 PROSPERA (inclusiva) | P1/P11 |
| `c05-retiro.test.js` retiros P/Q1/Q2/Q3/W | Re-basar a entrega + 432 000 | P1 |
| `c05-retiro.test.js` puerta 1 / rechazo | Sin cambio semántico (solo comentarios a 5 días) | — |
| `c06-recuperacion.test.js` R1, R3, R4, D | Re-basar fronteras y recuperaciones/retiros posteriores a +432 000; el instante exacto PROSPERA | P1/P11 |
| `c03-compra.test.js` RN-15 (X4) | Rebasar el retiro del propietario real de 8001 a 432001 (custodia vacía en 0; antes el plazo de 300 lo dejaba pasar) | P1/P1b |
| `c07-emergencia.test.js` lectura en pausa | `getWithdrawalPeriod` 300 → 432 000 (lectura viva) | P1/P1b |
| `c04-entrega.test.js` | Solo comentario «5 días» | — |
| `master-contrato/` | Escenario y master REGENERADOS (recuperación a +432 000, inclusiva); gas puede cambiar | P1/P11 |
| `04-cuenta-atras.test.js` (14) | SIN CAMBIO (cliente legado) | — |
| `c01` `getTime`, `07`, `08`, `c02`, resto de `c03`/`c04`/`c07` | SIN CAMBIO en sus áreas | — |

La batería completa debe quedar **235/235** en verde (SC-001).

## Project Structure

### Documentation (esta feature)

```text
specs/013-tiempos-plazos/
├── plan.md              # este fichero
├── research.md          # Fase 0: decisiones y alternativas
├── data-model.md        # Fase 1: entidades temporales
├── quickstart.md        # Fase 1: guía de validación/demo
├── checklists/
│   └── requirements.md  # calidad de la spec
└── tasks.md             # /speckit.tasks (no lo crea /speckit.plan)
```

### Source Code (repository root)

```text
blockchain/
  contracts/Marketplace.sol          # periodo 5 days + frontera >=
test/caracterizacion/
  contrato/c01-roles.test.js         # periodo 432 000
  contrato/c05-retiro.test.js        # fronteras re-basadas (P1/P11)
  contrato/c06-recuperacion.test.js  # fronteras re-basadas (P1/P11)
  contrato/master-contrato/          # escenario + master regenerados
client-v2/src/
  lib/time.ts                        # aritmética y formato de la cuenta atrás
  lib/time.test.ts                   # Vitest: frontera, vacío, formato
  hooks/useWithdrawalCountdown.ts    # lectura única + tick local
  hooks/useWithdrawalCountdown.test.tsx
  components/timing/WithdrawalCountdown.tsx
  components/timing/WithdrawalCountdown.test.tsx
  pages/Profile.tsx                  # tarjeta de demostración (lectura)
```

**Structure Decision**: se reutiliza la partición existente (contrato 0.8 +
cliente nuevo + árbitro nativo); no se crean proyectos ni se toca el legado.

## Implementation Phases (borrador para `/speckit.tasks`)

1. **Contrato**: `5 days` y `>=` en las dos puertas; `npm run compile` y
   `npm run deploy` local (SC-003).
2. **Árbitro**: re-basar `c01`/`c05`/`c06`, regenerar el master, citar
   P1/P11 en el commit; batería 235/235 (SC-001).
3. **Cliente — primitivas**: `lib/time.ts` + hook + componente; tests Vitest
   de la frontera, el tick vivo y el estado vacío (SC-004/SC-005).
4. **Cliente — demo**: tarjeta de cuenta atrás en `Profile` (modo lectura).
5. **Verificación y cierre**: árbitro 235/235, Vitest en verde, diff del
   legado vacío (SC-002), quickstart/demo y acta de cumplimiento.

## Risks / Trade-offs

- **Re-basar timestamps es delicado**: un escenario de `c06` encadena
  recuperaciones, recompras y `ownerWithdrawal`; se re-ejecuta la batería
  completa tras cada bloque y se revisa el orden temporal.
- **El master cambia también por gas**: la constante y el operador pueden
  alterar `gasUsed`; la regeneración queda autorizada y citada (P1/P11).
- **La cuenta atrás no tiene aún deals reales que mostrar**: se entrega como
  primitiva + tarjeta de demostración; el cableado a las vistas de compra y
  recuperación es de S-03/S-05 (se registra como observación, no se adelanta
  alcance).
- **Divergencia reloj local vs. cadena**: se mitiga anclando la hora de
  cadena (`getTime`) y avanzando con el desfase local.
