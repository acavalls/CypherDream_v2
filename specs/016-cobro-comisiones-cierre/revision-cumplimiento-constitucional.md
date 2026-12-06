# Acta de revisión de cumplimiento constitucional — 016 cobro, comisiones y cierre

**Fecha**: 2026-12-06
**Alcance**: la feature `specs/016-cobro-comisiones-cierre/` (Fase 5 del plan
de modernización: S-04 cobro, comisiones y cierre), revisada contra la
constitución v2.2.0 (`.specify/memory/constitution.md`).
**Obligatoriedad**: la revisión de cumplimiento es obligatoria antes de dar
por cerrado cada módulo (constitution.md:128-129).
**Árbitro**: batería completa ejecutada DURANTE esta revisión (2026-12-06):
**235/235 en verde, 0 fallos** (`node test/caracterizacion/run.js`).
**Tests del módulo**: Hardhat 25/25 (7 de S-02 + 8 de S-03 + 10 de S-04);
Vitest del cliente 171/171; `catalog-api` 6/6 con 4 saltos por PostgreSQL no
disponible; `tsc -b` limpio.
**Validación manual**: on-chain 48/48 (2026-12-06, agente, Hardhat 8547); UI
T1-T6 ejecutada y registrada (2026-12-06, usuario; cobros, fees y precios
verificados además on-chain por el agente).
**Estado**: rama `016-cobro-comisiones-cierre`; UI validada, pendiente solo el
commit de la fase.

## Veredicto: CUMPLE — UI T1-T6 validada; pendiente solo el commit de la fase

La implementación respeta la constitución en todos los principios. Los
cambios observables están amparados por A-10/A-23/A-44/A-45; el resto del
comportamiento queda preservado y en verde. La validación manual de UI
T1-T6 se ejecutó y registró, y sus efectos (cobros, comisiones, cierre,
rechazo e importes exactos) se verificaron on-chain. Falta únicamente el
commit de la fase citando A-10/A-23/A-44/A-45.

## Verificación por principio

### I. El comportamiento actual es sagrado POR DEFECTO — CUMPLE

- Cambios observables autorizados y citados:
  - **A-10** (`registro-de-anomalias.md:240-257`): el reparto 95/5 pasa a un
    solo truncado; la comisión absorbe el redondeo y no quedan wei huérfanos
    (`blockchain/contracts/Marketplace.sol:383-386`). La dirección (la
    comisión absorbe) se decidió el 2026-12-06 (Q1 de `spec.md`).
  - **A-44** (`registro-de-anomalias.md:836-864`): se añade el getter público
    `getFees()` (`Marketplace.sol:744-750`); `getBalance()` conserva su
    semántica de balance total (custodias incluidas).
  - **A-45** (`registro-de-anomalias.md:865-889`): el retiro del vendedor deja
    de escribir `allowWithdrawalbyDataPurchaser`; la marca solo la escribe
    `allowWithdrawal` del comprador (`Marketplace.sol:293-300`).
  - **A-23** (`registro-de-anomalias.md:455`): el cliente moderno ya convierte
    ETH↔wei por string con aritmética entera (`client-v2/src/lib/price.ts`);
    S-04 amplía su cobertura con `8.2` y `2.05`.
- Lo no citado se PRESERVA: dos puertas de cobro y frontera inclusiva de
  S-08 (RN-29/RN-47), cierre irreversible (RN-32), idempotencia de la
  autorización (A-46) y de `ownerWithdrawal` (RN-33), y recuperación al
  100 % sin comisión (RN-31).
- Ningún fichero del legado cambió: `git diff --stat -- client/ contracts/
  installed_contracts/ migrations/ server.js secret.js truffle.js
  truffle-config.js build/` está **vacío**.

### II. Los tests de caracterización son el árbitro — CUMPLE

- Batería 235/235 en verde contra el contrato destino.
- Tests congelados modificados citando **A-10**:
  - `test/caracterizacion/06-reparto-95-5.test.js` (9 tests): fronteras
    19/20/21/99/1/101 wei sin huérfanos; los múltiplos de 20 no cambian.
  - `test/caracterizacion/utilidades.js` (`reparto95y5`): un solo truncado,
    `bloqueado: '0'`.
  - `test/caracterizacion/contrato/c05-retiro.test.js`: RN-30 y RN-33 con el
    reparto sin huérfanos.
  - `test/caracterizacion/contrato/master-contrato/master-contrato.json` y
    `test/caracterizacion/master/golden-master.json`: regenerados por
    A-10/A-44/A-45; el `golden-master` solo cambia los campos
    `reparto95y5` (documentado en `master/LEEME.md`).
- Cobertura nueva del módulo:
  - `blockchain/test/cobro.test.ts` (10 tests): A-10, A-44, A-45, dos puertas,
    cierre, `ownerWithdrawal` idempotente, recuperación y guarda de rechazo
    (T5: una deal rechazada no se cobra y conserva la custodia).
  - Vitest: `settlement.test.ts`, `useOwnerFees.test.tsx`,
    `OwnerFeesPanel.test.tsx`, `SellerSalesList.test.tsx`,
    `useWithdrawSale.test.tsx` y `price.test.ts`.
- Intactos y en verde: c01-c04, c06-c07, el resto de áreas y los tests del
  índice.

### III. Estrangulamiento antes que reescritura — CUMPLE

- Una sola fase activa (Fase 5, S-04). El legado no se toca; contrato
  portado y cliente nuevo evolucionan en sus directorios.
- Alcance respetado: cobro, reparto, comisiones y cierre. La entrega,
  rechazo y recuperación como flujo (S-05) y la búsqueda (S-06) no se
  adelantan; la UI y el quickstart lo indican.

### IV. Dependencias nuevas con justificación y aprobación — CUMPLE

- No se añade ninguna dependencia: `git diff` de todos los `package.json` y
  sus locks está vacío. Se reutilizan `ethers`, TanStack Query, React y `pg`
  ya aprobados.

### V. Idiomas — CUMPLE

- Código, identificadores y textos de interfaz en inglés; spec, plan,
  research, data-model, contratos, quickstart, validación manual y este acta
  en español de España.

## Restricciones y reglas operativas

- **Evidencia**: cada requisito y test cita fichero:línea o decisión; lo no
  verificado se marca como pendiente.
- **Registrar, no corregir**: no apareció ninguna anomalía nueva; no se
  corrigió nada fuera de A-10/A-23/A-44/A-45.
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
| Contrato | `npm test` en `blockchain/` | 25/25 |
| Cliente | `npx vitest run` en `client-v2/` | 171/171 |
| Tipos | `npx tsc -b` en `client-v2/` | limpio |
| Índice | `npm test` en `catalog-api/` | 6/6 (4 saltos sin PostgreSQL) |
| On-chain S-04 | `onchain-validation.cjs` (Hardhat 8547) | 48/48 |
| UI S-04 | T1-T6 en MetaMask (nodo 8545) | ok (cobros, fees, cierre e importes verificados on-chain) |

## Pendiente para el cierre

1. ~~Ejecutar y registrar la validación manual de UI T1-T6~~ — hecho
   2026-12-06 (`pruebas-ui.md` §7 y el índice de
   `validacion_manual/README.md`).
2. Crear el commit de la fase citando **A-10/A-23/A-44/A-45** y los tests
   congelados modificados.
3. ~~Re-ejecutar el árbitro tras cualquier ajuste~~ — re-ejecutado
   2026-12-06: 235/235.

## Siguiente fase

Fase 6 — S-05 entrega, rechazo y recuperación
(`specs/000-reconocimiento/plan-de-modernizacion.md`), que cierra el flujo
de entrega/rechazo/recuperación y permite ejercitar el cobro de S-04
end-to-end en la UI.
