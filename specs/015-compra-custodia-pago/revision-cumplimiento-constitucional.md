# Acta de revisión de cumplimiento constitucional — 015 compra, custodia y pago

**Fecha**: 2026-12-05 (actualizada 2026-12-06 tras la validación manual de UI)
**Alcance**: la feature `specs/015-compra-custodia-pago/` (Fase 4 del plan de
modernización: S-03 compra, custodia y pago), revisada contra la constitución
v2.2.0 (`.specify/memory/constitution.md`).
**Obligatoriedad**: la revisión de cumplimiento es obligatoria antes de dar
por cerrado cada módulo (constitution.md:128-129).
**Árbitro**: batería completa ejecutada DURANTE esta revisión (2026-12-05) y
re-ejecutada tras la UI (2026-12-06): **235/235 en verde, 0 fallos**
(`node test/caracterizacion/run.js`).
**Tests del módulo**: Hardhat 15/15 (7 de S-02 + 8 de S-03); Vitest del
cliente 133/133; `catalog-api` 10/10; `tsc -b` limpio.
**Validación manual**: on-chain 13/13 y API 5/5 (2026-12-05, agente); UI
T1-T7 ejecutada y registrada (2026-12-06, usuario; T6/T7 verificados además
on-chain por el agente).
**Estado**: rama `015-compra-custodia-pago`; cambios sin commitear.

## Veredicto: CUMPLE — UI T1-T7 validada; pendiente solo el commit de cierre

La implementación respeta la constitución en todos los principios. La
validación manual de UI T1-T7 se ejecutó y registró (2026-12-06) y el árbitro
se re-ejecutó (235/235). Falta únicamente el commit citando A-04/A-02/P4.

## Verificación por principio

### I. El comportamiento actual es sagrado POR DEFECTO — CUMPLE

- Cambios observables autorizados y citados:
  - **A-04** (`registro-de-anomalias.md:110-125`): `purchaseDataset` verifica
    on-chain que el `owner` indicado es el propietario registrado
    (`blockchain/contracts/Marketplace.sol:315-318`). La compra a un
    propietario erróneo pasa de prosperar y congelar el dinero a revertir sin
    custodia.
  - **A-02/P4** (acta 2026-11-18, DICOM es vía viva): el flujo de compra del
    cliente nuevo registra la clave pública en ambos caminos
    (`client-v2/src/hooks/usePurchaseDataset.ts`), en lugar de omitirla en
    DICOM como el legado (`DicomForm.js:228-235`).
  - **A-04 fuente de pago**: el importe sale del índice derivado autenticado
    (precio entero en wei) contrastado con la cadena
    (`client-v2/src/lib/purchase.ts`, `useDatasetView.ts`), no del Firebase
    extinguido (acta de cierre 2026-12-01 §2.5).
- Lo no citado se PRESERVA: A-33/P7 confirmadas (pago `>=` precio con
  devolución, custodia = precio, acceso inmediato, reloj desde el pago,
  unicidad por trío), la guarda de dataset retirado (A-03/P6, de S-02) y el
  registro único/no rotable de la clave (RN-21).
- Ningún fichero del legado cambió: `git diff --stat -- client/ contracts/
  installed_contracts/ migrations/ server.js secret.js truffle.js
  truffle-config.js build/` está **vacío**.

### II. Los tests de caracterización son el árbitro — CUMPLE

- Batería 235/235 en verde contra el contrato destino.
- Tests congelados modificados citando **A-04**:
  - `test/caracterizacion/contrato/c03-compra.test.js`: los 3 tests de RN-15
    (`:190`, `:212`, `:224`) pasan a comportamiento DESTINO (comprar a un
    owner erróneo revierte y no deja custodia congelada). El resto de c03
    (13 tests) se conserva.
  - `test/caracterizacion/contrato/master-contrato/master-contrato.json`:
    regenerado con A-04; cambian los `gasUsed` de despliegue y compra y, con
    ellos, el saldo final de las cuentas que pagan ese gas (owner y
    comprador). Los importes económicos (precio, sobrante, custodia, retiro
    del vendedor) no cambian.
- `blockchain/test/compra.test.ts` aísla A-04, A-33, RN-16, RN-18/19 y
  A-02/RN-21 (8/8).
- Intactos y en verde: c01, c02, c04-c07, el resto de áreas y los 10 tests
  del índice.

### III. Estrangulamiento antes que reescritura — CUMPLE

- Una sola fase activa (Fase 4, S-03). El legado no se toca; contrato
  portado y cliente nuevo evolucionan en sus directorios.
- Alcance respetado: compra, custodia, pago y registro de clave. El cobro y
  las comisiones (S-04), la entrega/rechazo/recuperación (S-05) y la
  búsqueda (S-06) no se adelantan; la UI lo indica.

### IV. Dependencias nuevas con justificación y aprobación — CUMPLE

- No se añade ninguna dependencia: `git diff` de todos los `package.json` y
  sus locks está vacío. Se reutilizan `ethers`, TanStack Query y `pg` ya
  aprobados (stack 4 y 9).

### V. Idiomas — CUMPLE

- Código, identificadores y textos de interfaz en inglés; spec, plan,
  research, data-model, contratos, quickstart, validación manual y este acta
  en español de España.

## Restricciones y reglas operativas

- **Evidencia**: cada requisito y test cita fichero:línea o decisión; lo no
  verificado se marca como pendiente.
- **Registrar, no corregir**: no apareció ninguna anomalía nueva. La
  ausencia de motivos de revert en el contrato se documenta como límite en
  `tasks.md` T033, no se corrige.
- **Secretos**: no se leyó, imprimió ni versionó `secret.js`; la demo usa el
  mnemónico público de Hardhat y variables de entorno.
- **Ficheros intocables**: `git diff` del legado vacío; `migrations/`,
  `build/`, `truffle*` sin cambios.
- **Dependencias**: ninguna nueva.
- **`git diff --check`**: limpio.

## Validación ejecutada

| Validación | Comando | Resultado |
|---|---|---|
| Árbitro | `npm test` (raíz) | 235/235 |
| Contrato | `npm test` en `blockchain/` | 15/15 |
| Cliente | `npx vitest run` en `client-v2/` | 133/133 |
| Tipos | `npx tsc -b` en `client-v2/` | limpio |
| Índice | `npm test` en `catalog-api/` | 10/10 |
| On-chain S-03 | `onchain-validation.cjs` (Hardhat 8547) | 13/13 |
| API S-03 | `api-validation.cjs` (PostgreSQL 16) | 5/5 |
| UI S-03 | T1-T7 en MetaMask (nodo 8546, API 3002) | ok (T6/T7 verificados on-chain) |

## Pendiente para el cierre

1. ~~Ejecutar y registrar la validación manual de UI T1-T7~~ — hecho
   2026-12-06 (`pruebas-ui.md` §7 y el índice de `validacion_manual/README.md`).
2. Crear el commit de la fase citando **A-04** y **A-02/P4** y los tests
   congelados modificados.
3. ~~Re-ejecutar el árbitro tras cualquier ajuste~~ — re-ejecutado
   2026-12-06: 235/235.

## Siguiente fase

Fase 5 — S-04 Cobro, comisiones y cierre
(`specs/000-reconocimiento/plan-de-modernizacion.md:66`), que aterriza
A-10, A-23, A-44 y A-45.
