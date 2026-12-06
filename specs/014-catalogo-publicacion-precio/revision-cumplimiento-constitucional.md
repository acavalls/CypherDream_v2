# Acta de revisión de cumplimiento constitucional — 014 catálogo: publicación, precio y baja

**Fecha**: 2026-12-05
**Alcance**: la feature `specs/014-catalogo-publicacion-precio/` (Fase 3 del
plan de modernización: S-02 catálogo), revisada contra la constitución
v2.2.0 (`.specify/memory/constitution.md`).
**Obligatoriedad**: la revisión de cumplimiento es obligatoria antes de dar
por cerrado cada módulo (constitution.md:128-129).
**Árbitro**: batería completa ejecutada DURANTE esta revisión (2026-12-05):
**235/235 en verde, 0 fallos** (`node test/caracterizacion/run.js`).
**Tests del módulo**: Hardhat 7/7; Vitest del cliente 107/107; `catalog-api`
10/10; `tsc -b` limpio.
**Commit de la fase**: `29be5ce9`; merge a main: `5c51abe3`.

## Veredicto: CUMPLE — la fase queda cerrada

## Verificación por principio

### I. El comportamiento actual es sagrado POR DEFECTO — CUMPLE

- Cambios observables autorizados y citados en el commit `29be5ce9`:
  - **P6** (acta 2026-11-18): un dataset retirado no es comprable ni
    editable; la compra revierte sin operación fantasma (A-03).
  - **P8**: unicidad global; el primer registrante conserva el id también
    tras la baja y es el único que puede republicarlo; otro vendedor
    revierte (A-09).
  - **P10**: la baja exige que no haya compras en curso
    (`datasetOpenPurchases[id] == 0`).
  - **P25**: despliegue nuevo sin estado heredado; no hay purga
    retroactiva de deals fantasma.
  - **Decisión 2026-12-05**: el primer registrante puede republicar
    (`REACTIVATED`) sin duplicar el historial.
  - **A-23/A-42**: conversión exacta ETH→wei y rechazo de precio vacío;
    **A-06**: outbox duradero e índice idempotente.
- Lo no citado se preserva: roles P13/P24, reparto/flags, plazos P1/P11 y
  el resto del comportamiento congelado.
- Ningún fichero del legado cambió: `git diff --stat
  7584bfbe..5c51abe3 -- client/ contracts/ installed_contracts/
  migrations/ server.js secret.js truffle.js truffle-config.js build/`
  está **vacío** (SC-002).

### II. Los tests de caracterización son el árbitro — CUMPLE

- Batería 235/235 en verde contra el contrato destino.
- Tests congelados modificados EN EL MISMO COMMIT (`29be5ce9`) citando
  P6/P8/P10/P25:
  - `test/caracterizacion/contrato/c02-catalogo.test.js`: A-09/RN-08 pasa
    a P8 (otro vendedor NO puede registrar; el precio del primero no se
    pisa); se actualizan P10 (baja con compra en curso revierte) y
    P6/A-03 (retirado no comprable, sin deal); RN-10 conserva la custodia
    al cambiar el precio.
  - `test/caracterizacion/contrato/master-contrato/`: escenario y master
    REGENERADOS (fecha 2026-12-05) con P1/P11 de la Fase 2 y P6/P8/P10 de
    la Fase 3; Z retirado ya no se compra y no queda deal fantasma; los
    `gasUsed` cambian por el crecimiento del contrato.
- Intactos y en verde: c01, c03-c07 y el resto de áreas ajenas.
- `blockchain/test/catalogo.test.ts` aísla P6/P8/P10/RN-10 (7/7).

### III. Estrangulamiento antes que reescritura — CUMPLE

- Una sola fase activa (Fase 3, S-02). El legado no se toca; contrato
  portado, índice y cliente nuevo evolucionan en sus directorios.
- Alcance respetado: publicación, precio, baja y republicación. La
  compra/entrega/liquidación (S-03/S-05) y la búsqueda (S-06) no se
  adelantan; T4/T5/T6 usan scripts para crear/cerrar compras porque la UI
  de compra no existe aún.

### IV. Dependencias nuevas con justificación y aprobación — CUMPLE

- `catalog-api/` añade `pg ^8.13.1` y `ethers ^6.17.0`: PostgreSQL +
  cliente y ethers están aprobados en bloque en
  `specs/000-reconocimiento/decisiones-de-diseno-stack.md` §9
  (2026-12-02; líneas 193 y 196), y la decisión §4 fija PostgreSQL como
  base del índice.
- Sin dependencias nuevas en `client-v2/package.json` ni
  `blockchain/package.json` (diff vacío contra `7584bfbe..5c51abe3`); se
  reutilizan ethers, TanStack Query, Vitest y Testing Library ya
  aprobadas.

### V. Idiomas — CUMPLE

- Spec, plan, tasks, quickstart, contratos, validación y esta acta en
  español de España.
- Código nuevo (identificadores) y textos de UI de `client-v2` en inglés;
  tests congelados y legado conservados tal cual (v2.2.0).

### Restricciones adicionales — CUMPLE

- `secret.js`, `truffle.js`, `truffle-config.js`, `migrations/`, `build/`
  sin tocar (diff vacío).
- Sin despliegues a redes nuevas: compilación, despliegue y validación en
  Hardhat Network local (chainId 31337, decisión §2). La validación
  on-chain usó nodos temporales (8546/8547) sin tocar el contrato de la
  demo.

## Validación manual (2026-12-05)

- `onchain-validation.cjs`: **14/14** (nodo Hardhat temporal 8547;
  despliegue fresco).
- `api-validation.cjs`: **10/10** contra PostgreSQL 16 (stack Compose).
- UI T1-T9: ejecutada por acavalls con MetaMask (nodo 8546, API 3002);
  registro en
  `validacion_manual/014-catalogo-publicacion-precio/pruebas-ui.md` §7 y
  en el índice de `validacion_manual/README.md`.
  - T1 dejó el precio exacto `0.07` ETH (`70000000000000000` wei; evento
    `PUBLISHED` del bloque 6 del índice).
  - T4 cambió el precio a `0.5` con la compra en custodia abierta; T5.2
    revirtió con compra abierta; T7 republicó sin duplicar el historial.
  - T6 se validó on-chain sobre una instantánea temporal (retirado no
    comprable, sin operación fantasma) para no desincronizar el nonce de
    MetaMask.

## Observaciones registradas (no bloqueantes)

1. **A-51 (nueva, registrada 2026-12-05)**: el badge `Failed` del outbox
   persiste tras una mutación rechazada (T5.2) aunque cadena e índice
   estén sincronizados; no hay descarte/reintento en la UI. Corrección
   pendiente (alcance por decidir); mientras tanto se limpia borrando
   `cypherdream.catalog.outbox.v1`.
2. **A-50 sigue abierta**: el cliente nuevo no reacciona al cambio de
   cuenta de la cartera; la validación UI exige ajustar los permisos del
   sitio y recargar. No es un cambio de S-02.
3. **Compras/custodia por script**: la UI de compra llega en S-03;
   T4/T5/T6 se prepararon con los scripts de `validacion_manual/`.
4. **Índice derivado**: la cadena es la fuente de verdad; el índice puede
   reconstruirse y no se purga nada retroactivamente (P25/A-06).

## Cierre

- **74/74 tareas** completadas (T001-T074; `tasks.md`).
- SC-001..SC-008 verificadas:
  - SC-001: árbitro 235/235.
  - SC-002: legado intacto (diff vacío).
  - SC-003: P8 en Hardhat y c02; T3 revierte en la UI.
  - SC-004: P6/A-03 en Hardhat, master y T6; sin operación fantasma.
  - SC-005: `0.07` ETH exactos (índice, bloque 6) y precio vacío
    rechazado (T2).
  - SC-006: API 10/10 (idempotencia, orden, 503) y T8 (`Pending index` →
    `Synced`).
  - SC-007: T1/T4/T5/T7 en «My datasets» (activos, retirados, precio,
    baja y republicación).
  - SC-008: Hardhat 7/7, Vitest 107/107 y API 10/10.

**La Fase 3 (S-02) queda formalmente CERRADA a fecha de esta acta.**
La siguiente fase del plan es la **Fase 4: S-03 compra, custodia y pago**
(`specs/000-reconocimiento/plan-de-modernizacion.md:65`: A-02 prioritario
y A-04).
