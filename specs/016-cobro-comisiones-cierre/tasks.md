# Tasks: Cobro, comisiones y cierre (modernizado)

**Input**: Design documents from `/specs/016-cobro-comisiones-cierre/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/`

**Tests**: incluidos porque la spec exige SC-001..SC-005 y la constitución
exige el árbitro. Los tests de cada historia se escriben antes de la
implementación y deben fallar primero.

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin
  dependencias pendientes).
- **[Story]**: US1..US6.
- Todas las tareas incluyen la ruta exacta del fichero.

## Path Conventions

- Contrato: `blockchain/contracts/`, `blockchain/test/`.
- Árbitro: `test/caracterizacion/`.
- Cliente: `client-v2/src/`.
- API: `catalog-api/` (solo lectura; sin cambios).
- Validación manual: `validacion_manual/016-cobro-comisiones-cierre/`.

---

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Verificar rama `016-cobro-comisiones-cierre`, árbol limpio y
  `.specify/feature.json` apuntando a `specs/016-cobro-comisiones-cierre`.
- [x] T002 [P] Redactar `spec.md`, `plan.md` y `checklists/requirements.md`;
  resolver Q1 (la comisión absorbe el redondeo).

## Phase 2: Foundational (Blocking Prerequisites)

**⚠️ CRITICAL**: no empezar las historias hasta completar esta fase.

- [x] T003 En `blockchain/contracts/Marketplace.sol`
  (`withdrawTransactionBalance`, :383-385) cambiar el reparto a un solo
  truncado: `rest = balances * 95 / 100; feeValue = balances - rest;`
  (A-10; 0 huérfanos).
- [x] T004 En `blockchain/contracts/Marketplace.sol` eliminar
  `allowWithdrawalbyDataPurchaser[buyer][id] = true;` del retiro del vendedor
  (:386; A-45).
- [x] T005 En `blockchain/contracts/Marketplace.sol` añadir
  `function getFees() public view returns (uint256) { return fees; }`
  (A-44), junto a `getBalance()` (:736).
- [x] T006 `npm run compile` en `blockchain/` y actualizar
  `client-v2/src/lib/marketplace-abi.json` solo con `getFees()` (sin tocar
  firmas existentes).
- [x] T007 [P] Crear `blockchain/test/cobro.test.ts` (Hardhat) con A-10
  (fronteras 19/20/21/99/1/101), A-44 (getter vs getBalance), A-45 (flag tras
  puerta 2), cierre, owner fees e idempotencia/recuperación preservadas.
- [x] T008 [P] Actualizar `test/caracterizacion/utilidades.js`
  (`reparto95y5`) a un solo truncado con `bloqueado: '0'` (A-10).
- [x] T009 [P] Actualizar `test/caracterizacion/06-reparto-95-5.test.js`
  con los nuevos valores (A-10) y cita en cabecera.
- [x] T010 [P] Actualizar `test/caracterizacion/contrato/c05-retiro.test.js`:
  RN-30 (nombres/comentarios de huérfanos) y RN-33 (`feesEsperadas` =
  3×0,1 ETH + 9; residuo 2 ETH, 0 huérfanos) citando A-10; A-45 si aplica.
- [x] T011 Regenerar
  `test/caracterizacion/contrato/master-contrato/master-contrato.json` con
  `node generar.js` (gas; A-10/A-44/A-45) y verificar que los importes
  económicos no cambian.
- [x] T012 Ejecutar `npm test` en la raíz y confirmar 235/235 con solo los
  cambios citados (06-reparto, c05-retiro, master). Cualquier otro `CONGELA`
  en rojo ⇒ revertir.

## Phase 3: User Story 1 — Dos puertas de cobro con frontera inclusiva (P1)

**Goal**: el vendedor cobra por autorización (inmediato) o plazo inclusivo
(S-08); se preserva.

### Tests
- [x] T013 [P] [US1] En `blockchain/test/cobro.test.ts`: puerta 1 cobra sin
  esperar; puerta 2 en el segundo exacto prospera y un segundo antes revierte
  (RN-29/RN-47).

### Implementation
- [x] T014 [US1] Confirmar que el contrato no cambia estas puertas
  (`Marketplace.sol:373-377`) y documentarlo en
  `contracts/marketplace-settlement.md`.

## Phase 4: User Story 2 — Reparto 95/5 sin huérfanos (P1)

**Goal**: vendedor = ⌊95 %⌋, comisión = resto, 0 huérfanos (A-10).

### Tests
- [x] T015 [P] [US2] Casos A-10 en `blockchain/test/cobro.test.ts`
  (99→94/5, 19→18/1, 21→19/2, 20→19/1, 1→0/1, 101→95/6; huérfanos 0).

### Implementation
- [x] T016 [US2] (Cubierto por T003/T008/T009/T010.) Verificar que
  vendedor + comisión = custodia en todas las fronteras.

## Phase 5: User Story 3 — Getter de fees y retirada del owner (P2)

**Goal**: `getFees()` público; `getBalance()` total; retirada del owner
idempotente (A-44).

### Tests
- [x] T017 [P] [US3] `client-v2/src/hooks/useOwnerFees.test.tsx`: lee
  `getFees()` y `getBalance()`, retira y refresca; repetir transfiere 0.
- [x] T018 [P] [US3] `client-v2/src/components/catalog/OwnerFeesPanel.test.tsx`:
  muestra fees vs total; botón solo para owner/admin; errores con
  `role="alert"`.

### Implementation
- [x] T019 [US3] `client-v2/src/hooks/useOwnerFees.ts` (`getFees`,
  `getBalance`, `ownerWithdrawal`) e invalidación de queries.
- [x] T020 [US3] `client-v2/src/components/catalog/OwnerFeesPanel.tsx` y su
  integración en `client-v2/src/pages/Profile.tsx`.

## Phase 6: User Story 4 — Cierre y flag del comprador (P2)

**Goal**: cierre irreversible preservado; el retiro del vendedor no escribe
la marca del comprador; autorización idempotente preservada (A-45/A-46).

### Tests
- [x] T021 [P] [US4] `blockchain/test/cobro.test.ts`: tras puerta 2,
  `getWithdrawalStatus` sigue `false`; tras puerta 1, `true`; repetir retiro
  revierte; reautorizar prospera.
- [x] T022 [P] [US4] `client-v2/src/lib/settlement.test.ts`: decisión de
  cobrabilidad por cada puerta y estado cerrado.

### Implementation
- [x] T023 [US4] `client-v2/src/lib/settlement.ts` (helpers puros) y
  `client-v2/src/hooks/useWithdrawSale.ts`.
- [x] T024 [US4] `client-v2/src/components/catalog/SellerSalesList.tsx`
  (ventas, estado y botón de cobro) e integración en `Profile.tsx`
  (*Seller view*).

## Phase 7: User Story 5 — Visibilidad del dinero (P2)

- [x] T025 [P] [US5] En `blockchain/test/cobro.test.ts`: con custodias
  abiertas, `getBalance() > getFees()` y
  `getBalance() == custodias + getFees()` (sin huérfanos, A-10/A-44).
- [x] T026 [US5] Documentar en `contracts/marketplace-settlement.md` la
  diferencia `getBalance()` (total) vs `getFees()` (comisiones).

## Phase 8: User Story 6 — Conversión exacta en el cliente moderno (P3)

- [x] T027 [P] [US6] Confirmar `client-v2/src/lib/price.test.ts`: «8.2» →
  8200000000000000000, «0.07» → 70000000000000000, «2.05» →
  2050000000000000000 (A-23), sin tocar `01-conversion` (legado).

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T028 [P] Completar `validacion_manual/016-cobro-comisiones-cierre/`
  (`README.md`, `onchain-validation.cjs`, `pruebas-ui.md`).
- [x] T029 Actualizar `validacion_manual/README.md` (fila 016) y
  `specs/016-cobro-comisiones-cierre/quickstart.md`.
- [x] T030 Verificación completa: `npm test` (235 con cambios citados),
  `blockchain/ npm test`, `client-v2/ npx vitest run`, `client-v2/ npx tsc -b`,
  `catalog-api/ npm test`, `git diff --check`, legado/deps intactos.
- [x] T031 [P] `research.md`, `data-model.md` y `contracts/` definitivos
  (decisiones, modelos y firmas).
- [x] T032 Acta de cumplimiento constitucional
  (`revision-cumplimiento-constitucional.md`) y commit de cierre citando
  A-10/A-23/A-44/A-45.

---

## Dependencies & Execution Order

- **Foundational (Phase 2)**: bloquea todas las historias.
- US1 y US2 dependen de T003/T008-T011.
- US3 y US5 dependen de T005 (getter).
- US4 depende de T004 (A-45) y T023.
- US6 es verificación (T027).
- Polish depende de las historias.

## Notes

- Los tests congelados que cambian (06-reparto, c05-retiro, master) citan
  A-10/A-44/A-45 en el commit; el resto del árbitro queda intacto.
- No se implementan entrega/rechazo/recuperación (S-05) ni búsqueda (S-06).
- No se añaden dependencias; no se toca `client/` legado.
- Verificación automática y on-chain completada (2026-12-06): árbitro
  235/235, Hardhat 25/25, Vitest 171/171, `tsc -b` limpio, on-chain 48/48.
- Validación manual de UI T1-T6 ejecutada y registrada (2026-12-06, usuario);
  cobros, comisiones, cierre, rechazo e importes exactos verificados además
  on-chain por el agente
  (`validacion_manual/016-cobro-comisiones-cierre/pruebas-ui.md` §7).
