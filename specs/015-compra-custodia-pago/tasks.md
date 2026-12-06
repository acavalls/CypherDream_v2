# Tasks: Compra, custodia y pago (modernizado)

**Input**: Design documents from `/specs/015-compra-custodia-pago/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/`

**Tests**: incluidos porque la spec exige SC-001..SC-005 y la constitución
exige el árbitro y la equivalencia. Los tests de cada historia se escriben
antes de la implementación y deben fallar primero.

**Organization**: tareas agrupadas por historia de usuario para permitir
implementación y prueba independientes.

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin
  dependencias pendientes).
- **[Story]**: US1..US6, solo en las fases de historia.
- Todas las tareas incluyen la ruta exacta del fichero.

## Path Conventions

- Contrato: `blockchain/contracts/`, `blockchain/test/`.
- Árbitro: `test/caracterizacion/contrato/`.
- Cliente: `client-v2/src/`.
- API: `catalog-api/` (solo lectura; sin cambios).
- Validación manual: `validacion_manual/015-compra-custodia-pago/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirmar rama y preparar el kit de validación. La rama
`015-compra-custodia-pago` y los artefactos de spec/plan ya existen.

- [x] T001 Verificar que la rama es `015-compra-custodia-pago`, que el árbol
  está limpio y que `.specify/feature.json` apunta a
  `specs/015-compra-custodia-pago` (evidencia en el commit).
- [x] T002 [P] Crear `validacion_manual/015-compra-custodia-pago/` con
  `README.md`, `onchain-validation.cjs` y `api-validation.cjs` vacíos (se
  completan en la fase de pulido).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: contrato con A-04, artefacto compilado, árbitro actualizado y
utilidades de cliente. Ninguna historia puede cerrarse sin esto.

**⚠️ CRITICAL**: no empezar las historias hasta completar esta fase.

- [x] T003 Añadir en `blockchain/contracts/Marketplace.sol` (función
  `purchaseDataset`) la guarda `require(dataOwner[owner][id] == true)` tras
  `require(datasetActive[id] == true)`, sin tocar el resto del cuerpo
  (A-04; preserva A-33).
- [x] T004 Compilar con `npm run compile` en `blockchain/` y confirmar que
  la firma/ABI de `purchaseDataset` no cambia; si no cambia, NO reescribir
  `client-v2/src/lib/marketplace-abi.json`.
- [x] T005 [P] Crear `blockchain/test/compra.test.ts` (Hardhat/ethers) con
  casos de: compra con propietario correcto (prospera), propietario erróneo
  (revierte, A-04), dataset retirado (revierte), fronteras de dinero,
  custodia = precio, acceso/checkpoint y unicidad por trío.
- [x] T006 [P] Reescribir en `test/caracterizacion/contrato/c03-compra.test.js`
  los 3 tests de RN-15 (`:190`, `:212`, `:224`) para afirmar que la compra a
  un propietario erróneo REVIERTE y no deja custodia congelada; actualizar la
  cabecera citando A-04. No tocar el resto de c03.
- [x] T007 [P] Regenerar `test/caracterizacion/contrato/master-contrato/master-contrato.json`
  con `node generar.js` (el `gasUsed` de compra cambia por A-04); verificar
  que los saldos en wei y los resultados de los pasos NO cambian.
- [x] T008 [P] Ejecutar `npm test` en la raíz y registrar que la base queda
  verde con solo los cambios citados de A-04 (c03 + master). Cualquier otro
  `CONGELA` en rojo ⇒ revertir.
- [x] T009 [P] Añadir a `client-v2/src/lib/catalog-api.ts` la lectura
  `fetchDataset(id)` sobre `GET /catalog-api/datasets/:id`, con tipo
  `{ id; owner; priceWei; active; metadata }` y normalización de `price_wei`
  como cadena entera.
- [x] T010 [P] Implementar `client-v2/src/lib/purchase.ts`: `value` en wei
  entero (contraste índice↔cadena), recuperación de la clave pública desde
  la transacción de compra y serialización hex sin `0x`; crear
  `client-v2/src/lib/purchase.test.ts`.

---

## Phase 3: User Story 1 — Pagar con el importe correcto y custodia fiel al precio (P1) 🎯 MVP

**Goal**: comprar un dataset activo desde el cliente nuevo con importe
menor/exacto/mayor y custodia = precio.

**Independent Test**: comprar desde `/marketplace/:id` (menor revierte,
exacto prospera, mayor devuelve sobrante) y comprobar saldo/custodia.

### Tests for User Story 1

- [x] T011 [P] [US1] `client-v2/src/components/catalog/PurchasePanel.test.tsx`:
  muestra precio formateado desde wei; deshabilita sin wallet; envía el
  `value` exacto.
- [x] T012 [P] [US1] `client-v2/src/pages/DatasetDetail.test.tsx`: carga
  metadatos/precio, compra y refleja éxito/errores.

### Implementation for User Story 1

- [x] T013 [US1] Implementar `client-v2/src/pages/DatasetDetail.tsx` y la
  ruta `/marketplace/:id` en `client-v2/src/App.tsx`.
- [x] T014 [US1] Implementar `client-v2/src/components/catalog/PurchasePanel.tsx`
  (precio con `price.ts`, estado, botón y mensajes en inglés).
- [x] T015 [US1] Implementar `client-v2/src/hooks/useDatasetView.ts`
  (índice + `getDatasetOwner`/`getDatasetPrice`/`isDatasetActive`).
- [x] T016 [US1] Implementar `client-v2/src/hooks/usePurchaseDataset.ts`
  (mutación `purchaseDataset` con `value` entero) e invalidación de queries.
- [x] T017 [US1] Añadir entrada por identificador en
  `client-v2/src/pages/Marketplace.tsx` que navega a `/marketplace/:id`.

---

## Phase 4: User Story 2 — Acceso inmediato y reloj de recuperación (P1)

**Goal**: tras comprar, el dataset figura en la lista del comprador y la
cuenta atrás arranca en el pago.

**Independent Test**: comprar y ver el dataset en *Buyer view* con cuenta
atrás desde el `block.timestamp` del pago.

### Tests for User Story 2

- [x] T018 [P] [US2] `client-v2/src/components/catalog/BuyerDatasetList.test.tsx`:
  lista compras, estado «pending delivery» y cuenta atrás.
- [x] T019 [P] [US2] `client-v2/src/hooks/useBuyerDatasets.test.tsx`: lee
  `getBuyerDatasetsList` y el checkpoint del comprador.

### Implementation for User Story 2

- [x] T020 [US2] Implementar `client-v2/src/hooks/useBuyerDatasets.ts`
  (`getBuyerDatasetsList`, `getWithdrawalCheckpointStartBuyer`,
  `getDatasetPrice`).
- [x] T021 [US2] Implementar `client-v2/src/components/catalog/BuyerDatasetList.tsx`
  reutilizando `WithdrawalCountdown` de S-08.
- [x] T022 [US2] Sustituir el placeholder de `BuyerView` en
  `client-v2/src/pages/Profile.tsx` por la lista real de compras.

---

## Phase 5: User Story 3 — Verificación de propiedad on-chain (P1)

**Goal**: comprar indicando un propietario distinto del registrado revierte
y no congela dinero; índice y cadena se contrastan antes de firmar.

**Independent Test**: intentar comprar con propietario erróneo (revierte y
no hay custodia) y con el correcto (prospera).

### Tests for User Story 3

- [x] T023 [P] [US3] Ampliar `client-v2/src/pages/DatasetDetail.test.tsx`:
  índice desincronizado (owner/active/precio) bloquea la compra con aviso.
- [x] T024 [P] [US3] Caso de cliente en `usePurchaseDataset`: propietario
  erróneo ⇒ error explícito sin operación fantasma.

### Implementation for User Story 3

- [x] T025 [US3] En `client-v2/src/hooks/useDatasetView.ts` comparar
  `index.owner` con `getDatasetOwner(id)` y `index.active` con
  `isDatasetActive(id)`; exponer `desynced` y motivo.
- [x] T026 [US3] En `client-v2/src/components/catalog/PurchasePanel.tsx`
  deshabilitar la compra y mostrar el motivo cuando `desynced` (A-04).
- [x] T027 [US3] En `client-v2/src/hooks/usePurchaseDataset.ts` mapear el
  revert de `purchaseDataset` (propietario no verificado) a un error legible.

---

## Phase 6: User Story 4 — Clave pública en ambos caminos (P2)

**Goal**: tras comprar, la clave pública se registra en GENOMICS y en DICOM
si no existía; una sola vez y no rotable.

**Independent Test**: comprar desde cada camino, comprobar `getPublicKey`
no vacía; sin compra previa revierte; segundo registro revierte.

### Tests for User Story 4

- [x] T028 [P] [US4] `client-v2/src/lib/purchase.test.ts`: recuperación de
  clave, formato hex sin `0x`, omisión si ya existe, fallo de registro no
  invalida la compra.
- [x] T029 [P] [US4] `client-v2/src/hooks/usePurchaseDataset.test.tsx`:
  tras compra, llama `registerPublicKey` solo si `getPublicKey == ""`.

### Implementation for User Story 4

- [x] T030 [US4] Completar en `client-v2/src/hooks/usePurchaseDataset.ts`
  el paso de `registerPublicKey` con la clave deducida de la transacción de
  compra (unificado, sin distinguir camino).
- [x] T031 [US4] En `client-v2/src/components/catalog/PurchasePanel.tsx`
  informar del segundo prompt y de la consecuencia de rechazarlo (A-02).

---

## Phase 7: User Story 5 — Compra única por trío y recompra (P2)

**Goal**: la segunda compra del mismo trío revierte; tras recuperación se
puede recomprar.

**Independent Test**: comprar dos veces (segunda revierte); recompra tras
recuperación (la recuperación se valida en S-05).

### Tests for User Story 5

- [x] T032 [P] [US5] `client-v2/src/hooks/usePurchaseDataset.test.tsx`:
  el revert por trío existente se muestra como error y no como éxito.

### Implementation for User Story 5

- [x] T033 [US5] En `client-v2/src/hooks/usePurchaseDataset.ts` mostrar el
  revert como error y nunca como éxito. Nota: el contrato no expone motivos
  de revert, así que no se distingue la unicidad de otras causas; el mensaje
  es genérico y no promete recompra en esta fase (la recuperación es S-05).

---

## Phase 8: User Story 6 — Solo datasets activos y errores claros (P3)

**Goal**: no se ofrece comprar un dataset retirado; los rechazos no dejan
estado engañoso.

**Independent Test**: dataset retirado ⇒ botón deshabilitado y contrato
revierte; rechazos muestran motivo.

### Tests for User Story 6

- [x] T034 [P] [US6] `client-v2/src/pages/DatasetDetail.test.tsx`: dataset
  inactivo deshabilita la compra y explica que no está disponible.
- [x] T035 [P] [US6] `client-v2/src/components/catalog/PurchasePanel.test.tsx`:
  todo rechazo muestra `role="alert"` y no deja estado de éxito.

### Implementation for User Story 6

- [x] T036 [US6] En `client-v2/src/pages/DatasetDetail.tsx` y
  `PurchasePanel.tsx` tratar `active === false` (índice o cadena) y mostrar
  el estado retirado (P6/A-03).

---

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T037 [P] Completar `validacion_manual/015-compra-custodia-pago/onchain-validation.cjs`
  (despliegue, compras, A-04, retirado, fronteras, acceso, clave).
- [x] T038 [P] Completar `validacion_manual/015-compra-custodia-pago/api-validation.cjs`
  (contraste índice↔cadena antes de comprar).
- [x] T039 [P] Escribir `validacion_manual/015-compra-custodia-pago/README.md`
  y `pruebas-ui.md` (T1..T7 del plan).
- [x] T040 Actualizar el índice `validacion_manual/README.md` con la fila de
  015.
- [x] T041 Verificación completa: `npm test` (235 base con cambios A-04
  citados), `cd blockchain && npm test`, `cd client-v2 && npm test`,
  `cd catalog-api && npm test`, `cd client-v2 && npx tsc -b`,
  `git diff 7584bfbe..HEAD -- client/ contracts/ installed_contracts/
  migrations/ server.js secret.js truffle.js truffle-config.js build/`
  vacío, `git diff --check`.
- [x] T042 [P] Revisar que no se añadieron dependencias ni se tocó el legado;
  registrar hallazgos en `specs/000-reconocimiento/registro-de-anomalias.md`
  si aparecen (registrar, no corregir).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias.
- **Foundational (Phase 2)**: depende de Setup; BLOQUEA todas las historias.
- **User Stories (Phases 3-8)**: dependen de Foundational. US1 es el MVP;
  US2 depende de US1 (necesita compra); US3 depende de US1; US4 depende de
  US1; US5 y US6 dependen de US1.
- **Polish (Phase 9)**: depende de las historias elegidas.

### User Story Dependencies

- US1 (P1): MVP; sin dependencias de otras historias.
- US2 (P1): requiere US1 (compra) y `WithdrawalCountdown` (S-08).
- US3 (P1): requiere US1; endurece A-04 en cliente.
- US4 (P2): requiere US1 (necesita una compra para registrar la clave).
- US5 (P2): requiere US1; la recompra real depende de S-05.
- US6 (P3): requiere US1.

### Within Each User Story

- Tests primero (deben fallar), luego implementación.
- Libs/hooks antes de componentes; componentes antes de páginas/rutas.

### Parallel Opportunities

- T005, T006, T007, T008 pueden ir en paralelo tras T003/T004.
- T009 y T010 en paralelo con lo anterior (cliente).
- Tests de cada historia en paralelo con la implementación de otra historia
  solo si no comparten fichero.

---

## Parallel Example: Foundational

```bash
# Tras T003/T004 (contrato compilado):
Task: "T005 compra.test.ts (ownership + dinero + acceso)"
Task: "T006 actualizar los 3 tests RN-15 de c03 (A-04)"
Task: "T007 regenerar master-contrato.json (A-04)"
Task: "T009 fetchDataset en catalog-api.ts"
Task: "T010 purchase.ts + purchase.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 + Phase 2.
2. US1: detalle + compra + custodia.
3. Validar de forma independiente: comprar menor/exacto/mayor.
4. Es el incremento mínimo demostrable de S-03.

### Incremental Delivery

1. Foundational (contrato A-04 + árbitro actualizado).
2. US1 (compra) → demo.
3. US2 (acceso/reloj) → demo.
4. US3 (verificación de propiedad) → endurecimiento.
5. US4 (clave pública) → demo de entrega preparada.
6. US5/US6 (unicidad/estados) → pulido.
7. Polish + revisión constitucional.

---

## Notes

- `[P]` = ficheros distintos y sin dependencia pendiente.
- Los tests congelados solo cambian los 3 de RN-15 y el master, con A-04
  citada en el commit; el resto del árbitro queda intacto.
- No se implementan S-04 (retiro/comisiones) ni S-05 (entrega/rechazo/
  recuperación); la UI lo indica.
- No se añaden dependencias; no se toca `client/` legado.
- Evidencia obligatoria en cada afirmación (fichero:línea o decisión).
