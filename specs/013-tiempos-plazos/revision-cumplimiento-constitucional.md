# Acta de revisión de cumplimiento constitucional — 013 tiempos-plazos

**Fecha**: 2026-12-05
**Alcance**: la feature `specs/013-tiempos-plazos/` (Fase 2 del plan de
modernización: S-08 tiempos y plazos), revisada contra la constitución
v2.2.0 (`.specify/memory/constitution.md`).
**Obligatoriedad**: la revisión de cumplimiento es obligatoria antes de dar
por cerrado cada módulo (constitution.md:128-129).
**Árbitro**: batería completa ejecutada DURANTE esta revisión (2026-12-05):
**235/235 en verde, 0 fallos** (`node test/caracterizacion/run.js`).
**Tests del cliente nuevo**: Vitest 29/29 en verde y `tsc -b` limpio
(`client-v2/`).

## Veredicto: CUMPLE — la fase queda cerrada

## Verificación por principio

### I. El comportamiento actual es sagrado POR DEFECTO — CUMPLE

- Cambios observables autorizados y citados en los commits que los
  ejecutan:
  - **P1/P1b** (acta 2026-11-18, RG): plazo de 5 días (432 000 s) en los dos
    relojes (commit 5d90f22f).
  - **P11** (acta 2026-11-18, RG): frontera inclusiva `>=` en retirada y
    recuperación (commit 5d90f22f).
  - **A-16** (tratamiento registrado «corregir en modernización:
    temporizador vivo y manejo de vacío»): cuenta atrás del cliente nuevo
    (commit ae141a30).
- Lo no citado se preserva: puerta 1 (RN-29), rechazo (RN-37), clave
  enviada (RN-34), `getTime`, ausencia de calendario (A-48).
- Ningún fichero del legado cambió: `git diff --stat main...HEAD -- client/
  contracts/ migrations/ server.js secret.js truffle.js installed_contracts/
  build/` está **vacío** (SC-002).

### II. Los tests de caracterización son el árbitro — CUMPLE

- Batería 235/235 en verde contra el contrato destino.
- Tests congelados modificados EN EL MISMO COMMIT citando las decisiones
  (5d90f22f):
  - `c01-roles`: `getWithdrawalPeriod` 300 → 432 000 (P1/P1b).
  - `c05-retiro`: frontera del vendedor re-basada a 5 días e inclusiva;
    se añadió el dataset de precio 0 F para el caso «un segundo después»
    sin alterar fees ni huérfanos.
  - `c06-recuperacion`: fronteras del comprador re-basadas a 5 días e
    inclusivas.
  - `c03-compra`: retiro del propietario real X4 de 8001 a 432001
    (consecuencia mecánica del plazo).
  - `c07-emergencia`: lectura en pausa devuelve 432 000.
  - `master-contrato/`: escenario y master REGENERADOS (fecha 2026-12-05),
    recuperación en `9110 + 432000` (inclusiva).
- Intactos y en verde: `04-cuenta-atras` (14, cliente legado), `c01`
  `getTime`, `07`, `08`, `c02` y el resto de áreas ajenas.

### III. Estrangulamiento antes que reescritura — CUMPLE

- Una sola fase activa (Fase 2, S-08). El legado no se toca; el contrato
  portado, el árbitro y el cliente nuevo evolucionan en sus directorios.
- Las vistas de deals que consumirán la cuenta atrás llegan en S-03/S-05;
  aquí se entrega la primitiva y una tarjeta de demostración, sin adelantar
  alcance.

### IV. Dependencias nuevas con justificación y aprobación — CUMPLE

- **Ninguna dependencia nueva** en `blockchain/`, `client-v2/` ni la raíz.
  Se reutilizan ethers v6, TanStack Query, Vitest y Testing Library ya
  aprobadas (decisión §9).

### V. Idiomas — CUMPLE

- Documentación, spec, plan, tasks, quickstart y esta acta en español de
  España.
- Código nuevo (identificadores y textos de UI de `WithdrawalCountdown`,
  `Profile`) en inglés; tests congelados y legado conservados tal cual.

### Restricciones adicionales — CUMPLE

- `secret.js`, `truffle.js`, `truffle-config.js`, `migrations/`, `build/`
  sin tocar (diff vacío).
- Sin despliegues a redes nuevas: compilación y despliegue verificados en
  Hardhat Network local (chainId 31337, decisión §2).

## Observaciones registradas (no bloqueantes)

1. **`04-cuenta-atras` sigue congelando el cliente legado**: la corrección
   de A-16 vive solo en `client-v2/`; el negativo gigante del legado se
   conserva como referencia histórica.
2. **La cuenta atrás se entrega como primitiva**: `lib/time.ts` + hook +
   componente + tarjeta de demostración en `Profile`; el cableado a los
   deals reales es de S-03/S-05.
3. **A-50 fuera de alcance**: el cambio de cuenta de la cartera sigue
   registrado para el módulo de cliente que corresponda.
4. **Re-bases mecánicos**: `c03` y `c07` cambiaron por la constante;
   `c04` y `harness.js` solo por comentarios.

## Cierre

- 24/24 tareas completadas (tasks.md).
- SC-001..SC-005 verificadas: árbitro 235/235 (SC-001), legado intocado
  (SC-002), frontera on-chain a 5 días inclusivos (SC-003), cuenta atrás
  viva y estado vacío (SC-004) y Vitest del cliente en verde (SC-005).

**La Fase 2 (S-08) queda formalmente CERRADA a fecha de esta acta.**
La siguiente fase del plan es la **Fase 3: S-02 Catálogo**
(`plan-de-modernizacion.md:64`: A-03, A-09, A-42, A-06).
