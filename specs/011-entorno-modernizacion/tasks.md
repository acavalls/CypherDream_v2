---
description: "Lista de tareas de implementación de la feature"
---

# Tasks: Entorno de modernización (Fase 0)

**Input**: Documentos de diseño de `/specs/011-entorno-modernizacion/` (spec.md, plan.md, quickstart.md)

**Prerequisites**: plan.md (hecho), spec.md (hecha). Sin research.md, data-model.md ni contracts/ (justificado en plan.md).

**Tests**: La batería de caracterización existente (235 tests, corredor nativo) ES el árbitro y NO se modifica salvo el golden master on-chain con decisión citada. Test nuevo solo para el shell del cliente (humo en Vitest, US3).

**Organization**: Tareas agrupadas por historia de usuario (US1 entorno, US2 contrato, US3 shell).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias)
- **[Story]**: historia de usuario a la que pertenece (US1, US2, US3)
- Incluir rutas exactas de ficheros

## Phase 1: Setup (infraestructura compartida)

**Purpose**: estructura inicial de las tres adiciones del plan

- [X] T001 Crear `docker-compose.yml` en raíz con PostgreSQL 16, nodo Kubo (puerto 5001) y peer de IPFS Cluster (9094), con volúmenes nombrados persistentes y healthchecks por servicio
- [X] T002 [P] Crear esqueleto del proyecto Hardhat en `blockchain/`: `package.json`, `tsconfig.json`, `hardhat.config.ts` (red local por defecto, Solidity 0.8.x), `scripts/deploy.ts` y `.gitignore` propio (artefactos y caché)
- [X] T003 [P] Crear esqueleto del cliente en `client-v2/`: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx` y estructura `src/pages/` con las cuatro pantallas shell

---

## Phase 2: Foundational (prerrequisitos bloqueantes)

**Purpose**: dependencias instaladas y entorno arrancable; nada de historia de usuario puede completarse sin esto

**⚠️ CRITICAL**: US2 (despliegue de contrato) requiere el entorno levantado (T006); US3 es independiente (FR-008)

- [ ] T004 Instalar y fijar dependencias de `blockchain/` (hardhat, @openzeppelin/contracts, toolchain Solidity 0.8.x) registrando las versiones exactas en `blockchain/package.json`
- [ ] T005 [P] Instalar y fijar dependencias de `client-v2/` (vite, react, typescript, tailwindcss, shadcn/ui base, vitest, @tanstack/react-query) registrando las versiones exactas en `client-v2/package.json`
- [ ] T006 Levantar el entorno con `docker compose up -d` y verificar los tres servicios según `specs/011-entorno-modernizacion/quickstart.md` §1 (pg_isready, API del nodo 5001, API del cluster 9094)

**Checkpoint**: entorno operativo; US2 puede empezar. US3 puede ejecutarse en paralelo desde aquí (o desde el Setup).

---

## Phase 3: User Story 1 — Entorno de demo con un comando (Priority: P1) 🎯 MVP

**Goal**: los tres servicios de infraestructura operan en local, persistentes y con fallos informativos

**Independent Test**: desde un checkout limpio, `docker compose up -d` → comprobaciones del quickstart §1; `down` + `up` no pierde datos

### Implementation for User Story 1

- [ ] T007 [US1] Completar `docker-compose.yml` con la persistencia definitiva (volúmenes para datos de índice y bloques IPFS/pins) y healthchecks con condiciones de arranque (`depends_on` con `condition: service_healthy`)
- [ ] T008 [US1] Manejo de errores informativos: comprobar el mensaje cuando el daemon de Docker no responde y cuando un puerto histórico (5001/9094) está ocupado; documentar los mensajes esperados en el quickstart (edge cases de la spec)
- [ ] T009 [US1] Validar persistencia: `docker compose down` + `up -d` conserva los datos; ejecutar el ciclo completo del quickstart §1

**Checkpoint**: US1 completa y verificable de forma independiente (criterio de salida SC-001)

---

## Phase 4: User Story 2 — Contrato portado a Solidity 0.8 (Priority: P2)

**Goal**: el Marketplace compila, despliega en la cadena local y pasa la batería de caracterización completa

**Independent Test**: `npm run compile` + `npm run deploy` en `blockchain/` → desplegador admin+owner; `node test/caracterizacion/run.js` → 235/235 verde

### Implementation for User Story 2

- [ ] T010 [US2] Portar `contracts/Marketplace.sol` a `blockchain/contracts/Marketplace.sol` aplicando el checklist de `specs/000-reconocimiento/decisiones-de-diseno-stack.md` §3: `now`→`block.timestamp` (Marketplace.sol:198, 290, 310-311), `payable(msg.sender).transfer(fees)` (Marketplace.sol:227), `constructor()` sin visibilidad (Marketplace.sol:39), retirar herencia de Destructible (P12; Destructible.sol:19,23), sustituir zeppelin 0.4 por OpenZeppelin moderno (Ownable/Pausable) y revisar aritmética/conversiones
- [ ] T011 [US2] Documentar la resolución punto a punto del checklist de portado en `blockchain/test/portado/CHECKLIST-PORTADO.md` (FR-006: cada punto con su evidencia fichero:línea del antes y el después)
- [ ] T012 [US2] Ajustar `blockchain/scripts/deploy.ts` para desplegar en Hardhat Network e imprimir la dirección; verificar que el desplegador es admin y propietario (equivalencia RN-01)
- [ ] T013 [US2] Extender el harness de caracterización `test/caracterizacion/contrato/harness.js` (tooling, no test congelado) para cargar el artefacto compilado nuevo de `blockchain/artifacts/` sin modificar ningún fichero `*.test.js` congelado
- [ ] T014 [US2] Ejecutar `node test/caracterizacion/run.js`: c01-c07 en verde contra el bytecode nuevo; si el golden master on-chain difiere por gas, regenerarlo EN EL MISMO COMMIT citando la decisión §3 (texto del commit: «Regenera el golden master on-chain autorizado por decisiones-de-diseno-stack.md §3») y dejar la batería completa 235/235 en verde (SC-003)

**Checkpoint**: US2 completa: contrato portado desplegable y árbitro en verde (SC-002, SC-003)

---

## Phase 5: User Story 3 — Shell del cliente nuevo (Priority: P3)

**Goal**: `client-v2/` navegable en las cuatro rutas equivalentes con el aspecto nuevo, sin negocio

**Independent Test**: `npm run dev` en `client-v2/` → navegar `/`, `/tutorial`, `/marketplace`, `/profile` sin errores en consola (no requiere los servicios: FR-008)

### Implementation for User Story 3

- [ ] T015 [US3] Implementar el router con las cuatro rutas equivalentes (App.js:69-124) en `client-v2/src/App.tsx`: `/` Home, `/tutorial` Tutorial, `/marketplace` Marketplace, `/profile` Profile
- [ ] T016 [P] [US3] Componentes base shadcn/ui para el shell (layout/toolbar) en `client-v2/src/components/ui/` con Tailwind configurado en `client-v2/tailwind.config`
- [ ] T017 [US3] Test de humo en Vitest (`client-v2/src/App.test.tsx`): las cuatro rutas renderizan sin errores

**Checkpoint**: US3 completa de forma independiente (SC-004)

---

## Phase 6: Polish & Cross-Cutting

- [ ] T018 Ejecutar la validación completa de `specs/011-entorno-modernizacion/quickstart.md` (los 5 pasos de principio a fin) y anotar el resultado
- [ ] T019 Verificar SC-005: `git diff --stat main...HEAD -- client/ contracts/ migrations/ server.js secret.js truffle.js installed_contracts/` vacío; commit final de la fase citando las decisiones que autorizan cada cambio (decisiones-de-diseno-stack.md §2, §3, §6, §7)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)**: sin dependencias; T002 y T003 en paralelo con T001
- **Foundational (2)**: depende del Setup; T006 (entorno arriba) bloquea US2
- **US1 (3)**: completa el entorno (continúa el Foundational); debe cerrarse antes de dar la fase por salida (criterio de demo)
- **US2 (4)**: depende de T006 (T010 puede redactarse en paralelo con US1, pero solo se verifica con la cadena arriba)
- **US3 (5)**: independiente del entorno (FR-008); puede ejecutarse en paralelo con US1 y US2
- **Polish (6)**: depende de todas las anteriores

### User Story Dependencies

- **US1 (P1)**: única dependencia es el Setup
- **US2 (P2)**: requiere US1 operativa para desplegar y verificar
- **US3 (P3)**: sin dependencias de US1/US2 (shell autocontenido)

### Within Each User Story

- Documentación/evidencia (T011) junto a su implementación (T010)
- El árbitro (T014) SIEMPRE al cierre de US2; nunca se ajusta un test congelado sin decisión citada
- Core antes de integración; checkpoint de validación al final de cada historia

### Parallel Opportunities

- T002 + T003 en paralelo (Setup)
- T004 + T005 en paralelo (Foundational)
- US3 completa en paralelo con US1+US2 (agentes o sesiones distintas)
- T016 en paralelo con T015 (ficheros distintos)

---

## Implementation Strategy

### MVP First (US1)

1. Setup + Foundational → entorno arriba
2. US1 completa → **demo del entorno** (criterio de salida mínimo)
3. Validar con quickstart §1

### Incremental Delivery

1. US1 → entorno de demo operativo
2. US2 → contrato 0.8 desplegable con árbitro en verde
3. US3 → shell navegable con el look nuevo
4. Polish → validación completa y cierre de la Fase 0

### Notas

- [P] = ficheros distintos, sin dependencias
- Los tests de caracterización existentes NO se modifican salvo el golden master con decisión citada en el commit (constitución, Principio II)
- Commit tras cada tarea o grupo lógico
- Detenerse en cada checkpoint para validar la historia de forma independiente
