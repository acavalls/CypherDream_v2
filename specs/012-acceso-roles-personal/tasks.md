---
description: "Lista de tareas de implementación de la feature"
---

# Tasks: Acceso, roles y personal (modernizado) — Fase 1

**Input**: Documentos de `/specs/012-acceso-roles-personal/` (spec.md, plan.md)

**Prerequisites**: Fase 0 (011) cerrada: contrato portado, cliente shell y entorno operativo. Plan.md con las decisiones (ethers v6, revert explícito, guards P24, ABI nueva en permisos).

**Tests**: el árbitro ES `node test/caracterizacion/run.js` (235 tests). Los tests que cambian lo hacen EN EL MISMO COMMIT citando P13/P24 (constitución, Principio II). Tests nuevos solo en Vitest para client-v2 (SC-006).

**Organization**: US1 contrato (P13/P24 on-chain), US2 árbitro actualizado, US3 cliente web3+roles, US4 panel Admin, US5 verificación y cierre.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias)
- **[Story]**: historia de usuario a la que pertenece (US1-US5)
- Incluir rutas exactas de ficheros

## Phase 1: Setup (rama y verificación de partida)

- [X] T001 Rama `012-acceso-roles-personal` creada desde main; spec, plan y feature.json de la fase en su sitio (commit fa3136c6, cb76608b)

---

## Phase 2: User Story 1 — Contrato: concesión por identidad y guards P24 (Priority: P1)

**Goal**: el contrato del mercado modernizado opera las solicitudes de vendedor por identidad, sin duplicados ni zombis, y prohibe el doble rol admin/vendedor

**Independent Test**: `npm run compile` + `npm run deploy` en `blockchain/`; secuencia: solicitud duplicada revierte, aprobar por identidad concede y vacía la entrada, admin no puede solicitar ni ser aprobado, vendedor no puede ser nombrado admin

### Implementation for User Story 1

- [X] T002 [US1] Reescribir el dominio de permisos en `blockchain/contracts/Marketplace.sol` (Marketplace.sol:33-35, 111-191, 423-463): mapping `pendingRequest` nuevo; `requestDataOwnerStatus()` con guards (ya vendedora → revert, ya pendiente → revert, admin → revert P24); `addDataOwnerStatus(address)` SIN índice (busca la dirección internamente, swap-delete; exige pendiente → revert si no; admin destino → revert P24); `removeDataOwnerStatusRequest(address)` por identidad (exige pendiente); `addAdmin(address)` con guard P24 (vendedor destino → revert); evento `DataOwnerStatusRequestRemoved(address)`; comentarios del portado actualizados; ABI del dominio de permisos nueva
- [X] T003 [US1] `npm run compile` en `blockchain/` sin errores y `npm run deploy` en Hardhat Network: desplegador = owner+admin (RN-01, SC-003)

**Checkpoint**: contrato compilable, desplegable y con la semántica destino; el árbol del legado intacto

---

## Phase 3: User Story 2 — Árbitro actualizado con las citaciones (Priority: P1)

**Goal**: la batería de caracterización congela el comportamiento DESTINO del contrato con las citaciones P13/P24 y queda 235/235 en verde

**Independent Test**: `node test/caracterizacion/run.js` → 235/235; los ficheros modificados citan las decisiones en el propio commit

### Implementation for User Story 2

- [X] T004 [US2] Actualizar `test/caracterizacion/contrato/harness.js` (tooling): helpers de setup usan la API nueva (solicitud + aprobación por identidad); sin tocar ningún `*.test.js`
- [X] T005 [US2] Reescribir los tests de solicitudes de `test/caracterizacion/contrato/c02-catalogo.test.js` con el prefijo «CONGELA comportamiento DESTINO»: RN-04 → solicitud duplicada revierte; aprobación por identidad vacía la entrada; sin zombis; RN-13 → la lista no admite admins (P24) y la resolución es por identidad; RN-05 completada con la API nueva. TODOS en el mismo commit citando P13/P24
- [X] T006 [US2] Regenerar el master on-chain `test/caracterizacion/contrato/master-contrato/` (generar.js) con la autorización P13/P24 citada en el commit; verificar que c01 (12), 07 (7), 08 (8) quedan intactos y en verde
- [X] T007 [US2] Ejecutar la batería completa: 235/235 en verde (SC-001)

**Checkpoint**: árbitro en verde contra el contrato destino, citaciones en el commit

---

## Phase 4: User Story 3 — Cliente: cartera con gestión de fallos y roles en una lectura (Priority: P2)

**Goal**: client-v2 conecta la cartera gestionando los tres fallos (A-18) y clasifica el rol en una sola lectura

**Independent Test**: `npm run dev` en `client-v2/` con cartera: rechazo de permiso → mensaje + modo lectura; sin cartera → instrucción; red incorrecta → aviso y escritura bloqueada; conexión correcta → rol deducido

### Implementation for User Story 3

- [X] T008 [US3] Crear `client-v2/src/lib/marketplace-abi.json` (ABI del artefacto nuevo, dominio completo) y `client-v2/src/lib/contrato.ts` (instancia ethers v6 `Contract` con BrowserProvider/signer, dirección configurable por entorno)
- [X] T009 [US3] Crear `client-v2/src/lib/web3.ts`: conexión de cartera con los tres fallos gestionados (sin cartera → instrucción; permiso rechazado → mensaje y modo lectura; red incorrecta → aviso y bloqueo de escritura) y el chainId objetivo por entorno (`VITE_CHAIN_ID`, 31337 por defecto)
- [X] T010 [P] [US3] Crear `client-v2/src/hooks/useRoles.ts` (React Query): lectura única de checkAdminStatus/checkDataOwnerStatus/checkMKOwnerStatus y clasificación comprador por negación (equivalente App.js:44-49)
- [X] T011 [US3] Actualizar `client-v2/src/App.tsx` y `client-v2/src/pages/Profile.tsx`: sesión de cartera, aviso de red, modo lectura, y vista única por rol (Admin / shell DataOwner / shell Buyer; P24 garantiza la unicidad)

**Checkpoint**: cartera operativa con fallos gestionados y rol deducido (SC-005)

---

## Phase 5: User Story 4 — Panel Admin: operativa de personal por identidad (Priority: P2)

**Goal**: el administrador gestiona altas/bajas de admin y las solicitudes de vendedor por identidad, sin mutaciones locales de lista

**Independent Test**: con cuenta admin: alta de admin prospera/revierte según caso; la lista de pendientes muestra cuentas (nunca admins); aprobar/rechazar por identidad actualiza la lista desde el contrato (refetch), sin bug de índice nulo posible

### Implementation for User Story 4

- [X] T012 [US4] Crear `client-v2/src/hooks/useSolicitudes.ts` (React Query): consulta de `getDataOwnerRequestStatusArray` + mutaciones por identidad (aprobación, rechazo, alta/baja de admin, baja de vendedor) con refetch del contrato tras cada mutación
- [X] T013 [US4] Crear `client-v2/src/components/admin/`: formulario alta de admin con validación de dirección (ethers `isAddress`), baja de admin, lista de solicitudes con aprobar/rechazar POR IDENTIDAD, baja de vendedor; shadcn/ui (button, card, input, table) y toasts con mensajes claros (A-18); sin modal de fees (fuera de alcance, S-04)
- [X] T014 [P] [US4] Tests Vitest en `client-v2/src/`: deducción de roles (espejo de 08-roles-cliente: sin roles → comprador, admin → Admin, vendedor → DataOwner), los tres fallos de cartera (mensaje + modo lectura / bloqueo de escritura) y la lista de solicitudes sin duplicados (mocks de ethers)

**Checkpoint**: operativa de personal completa por identidad (US4) y tests del cliente nuevo en verde (SC-006)

---

## Phase 6: Polish & Cross-Cutting (verificación y cierre)

- [X] T015 Ejecutar la verificación completa: árbitro 235/235 (SC-001), `git diff --stat main...HEAD -- client/ contracts/ migrations/ server.js secret.js truffle.js installed_contracts/ build/` vacío (SC-002), Vitest client-v2 en verde (SC-006)
- [X] T016 Revisión de cumplimiento constitucional de la fase documentada en `specs/012-acceso-roles-personal/revision-cumplimiento-constitucional.md` (verificación de los cinco principios con evidencia y acta de cierre)

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup (1): sin dependencias (hecho al abrir la fase)
- US1 contrato (2) → US2 árbitro (3): el árbitro congela el bytecode nuevo
- US3 cliente (4) y US4 panel (5): independientes de US1/US2 en ficheros, pero su instancia de contrato apunta al ABI nuevo → el ABI versionado (T008) se genera tras T002
- Polish (6): depende de todas

### User Story Dependencies

- US1 → US2 (secuencial estricto: mismo dominio on-chain)
- US3 → US4 (el panel usa la capa web3 y hooks de US3)
- US3/US4 pueden ejecutarse en paralelo con US1/US2 salvo el ABI (T008 tras T002)

### Within Each User Story

- El árbitro SIEMPRE al cierre de US2; ningún test congelado se toca sin citar P13/P24 en el commit
- Cada checkpoint se valida de forma independiente

### Parallel Opportunities

- T010 en paralelo con T008/T009 (ficheros distintos)
- T014 en paralelo con T012/T013

## Notas

- [P] = ficheros distintos, sin dependencias
- Los tests de caracterización cambian SOLO con P13/P24 citadas en el commit (Principio II)
- Commit tras cada tarea o grupo lógico
- Detenerse en cada checkpoint para validar la historia de forma independiente
