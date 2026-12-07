# Tasks: Búsqueda e índice de catálogo (modernizado)

**Input**: Design documents from `/specs/019-busqueda-indice-catalogo/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/catalog-search.openapi.yaml`, `contracts/search-semantics.md`,
`quickstart.md`

**Tests**: incluidos porque la spec exige SC-001..SC-007 y la constitución exige
el árbitro. Los tests de cada historia se escriben antes de la implementación y
deben fallar primero. No se modifica ningún test congelado ni fichero del legado.

**Decisiones que amparan los cambios** (constitución, Principio I):

| Cambio | Decisión |
|---|---|
| Navegar el catálogo activo paginado con 0 criterios (cliente nuevo) | **A-58** (negocio 2026-12-06) |
| Preservar total/parcial, igualdad exacta, vacío no filtra, ≤1 converge / ≥2 diverge | RN-39/RN-40; P15; A-20 cerrada |
| Taxonomías estándar (FHIR/SNOMED/DICOM) cerradas e idénticas al publicar/buscar | stack §5; spec `014` FR-023/FR-024 |
| Índice PostgreSQL público sin autenticación | stack §4; spec inversa `006` FR-007/FR-008 |
| Buscador único (consolidación A-22/A-26/A-28/A-30) | registro de anomalías (tratamiento «corregir en modernización») |

**Sin dependencias nuevas** (Principio IV); se reutilizan TanStack Query, `pg`,
`ethers` y las herramientas de test ya aprobadas.

## Format: `[ID] [P?] [Story] Descripción`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias
  pendientes).
- **[Story]**: US1..US4, solo en las fases de historia.
- Todas las tareas incluyen la ruta exacta del fichero, la decisión/FR que las
  ampara y cómo se verifican.

## Path Conventions

- API del índice: `catalog-api/src/` y `catalog-api/test/`.
- Cliente: `client-v2/src/`.
- Árbitro: `test/caracterizacion/` (solo lectura; no se toca).
- Validación manual: `validacion_manual/019-busqueda-indice-catalogo/`.
- Legado intocable: `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: verificar el entorno de la rama y preparar el kit de validación.

- [X] T001 Verificar que la rama es `019-busqueda-indice-catalogo`, que
  `.specify/feature.json` apunta a `specs/019-busqueda-indice-catalogo` y que el
  árbol está limpio (`git status`). Verificación: `git branch --show-current`,
  `cat .specify/feature.json`.
- [X] T002 [P] Crear el esqueleto de
  `validacion_manual/019-busqueda-indice-catalogo/` con `README.md` y
  `pruebas-ui.md` (se completan en la fase de pulido). Verificación: los dos
  ficheros existen y no contienen secretos.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: motor de consulta compartido por todas las historias: serialización
de la consulta en el cliente y consulta total/parcial en el servidor.

**⚠️ CRITICAL**: bloquea US1–US4.

- [X] T003 [P] Crear `client-v2/src/lib/catalog-search.ts` con los tipos
  (`DatasetType`, `SearchMode`, `SearchCriteria`, `SearchParams`,
  `SearchResultPage`), las **listas cerradas** derivadas de
  `catalog-metadata.ts` (`GENOMICS_FORMATS`, `SEX_CODES`, `MODALITY_CODES`,
  `ANATOMY_CODES`, `DEVICE_MANUFACTURERS`) y `buildSearchQuery(params)` que
  serializa **omitiendo vacíos**. Añadir
  `client-v2/src/lib/catalog-search.test.ts` (omite vacíos; incluye type, mode,
  page, pageSize y criterios; no añade parámetros de otro tipo). FR-002/FR-007;
  RN-38; `data-model.md` §2; `contracts/catalog-search.openapi.yaml`.
  Verificación: `cd client-v2 && npx vitest run src/lib/catalog-search.test.ts`
  en rojo y luego verde.
- [X] T004 [P] Crear `catalog-api/src/search.js` con `searchDatasets(pool,
  params)` y validación de parámetros: `active = true` siempre; `type` como
  ámbito (AND); criterios no vacíos combinados con **AND** (`total`) u **OR**
  (`partial`); **0 criterios ⇒ sin predicado** (catálogo activo, A-58); igualdad
  exacta (sin `LOWER`); `owner` en minúsculas; orden `updated_at DESC, id ASC`;
  `LIMIT/OFFSET`; `total` con el mismo filtro; SQL **parametrizado** y allowlist
  de campos; `400` para `type`/`mode`/`page`/`pageSize` inválidos. FR-001..FR-006/
  FR-009/FR-010; RN-39/RN-40; A-58; `data-model.md` §3-§4;
  `contracts/search-semantics.md`.
- [X] T005 Crear `catalog-api/test/search.test.js` (patrón de esquema de test y
  salto sin PostgreSQL de `catalog-api/test/catalog-api.test.js:37-88`) con el
  contraste **R1/R2/R3** portado a metadatos estándar: `total` → ninguno;
  `partial` → unión deduplicada; convergencia con 0 y 1 criterio; **A-58**
  (0 criterios ⇒ todos los activos del tipo en ambos modos); igualdad sensible a
  mayúsculas (`España` ≠ `SPAIN`); criterio vacío no filtra; solo activos;
  filtro por `owner`; paginación sin duplicados ni huecos; `400` por parámetros
  inválidos (depende de T004; FR-001..FR-006; RN-39/RN-40; A-58). Verificación:
  `cd catalog-api && npm test` (o saltos justificados sin base).

**Checkpoint**: serialización y motor de consulta listos; las historias pueden
empezar.

---

## Phase 3: User Story 1 — Navegar y buscar: dos modos y paginación (P1) 🎯

**Goal**: el Marketplace muestra el catálogo activo paginado y filtra con los dos
modos (total/parcial) sobre los metadatos estándar; los resultados enlazan al
detalle.

**Independent Test**: con el formulario vacío se ve la primera página del
catálogo activo (A-58); buscar 3 criterios diverge entre total y parcial; con 1
criterio coincide; paginar no duplica ni deja huecos. Verificable con
`catalog-api/test/search.test.js` + `Marketplace.test.tsx`.

### Tests for US1

- [X] T006 [US1] Añadir a `catalog-api/test/search.test.js` los tests HTTP de la
  ruta `GET /catalog-api/datasets` (200 con `{items,total,page,pageSize}`; 400
  por parámetros inválidos; forma de item igual a `GET /datasets/{id}`).
  Verificación: test en rojo.

### Implementation for US1

- [X] T007 [US1] Registrar la ruta `GET /catalog-api/datasets` en
  `catalog-api/src/server.js` (antes de la ruta `/:id`) que llama a
  `searchDatasets` y valida la query (depende de T004; FR-009/FR-010). Verificación:
  T006 en verde.
- [X] T008 [P] [US1] Crear `client-v2/src/hooks/useCatalogSearch.ts` con TanStack
  Query (`queryKey ["catalog-search", params]`, `placeholderData:
  keepPreviousData`, `staleTime` 5 s) y
  `client-v2/src/hooks/useCatalogSearch.test.tsx` (una query por
  búsqueda/página; estados carga/error). FR-011; research R7. Verificación: test
  en rojo y luego verde.
- [X] T009 [P] [US1] Crear `client-v2/src/components/catalog/CatalogSearchForm.tsx`
  con **un solo** formulario: selector `Type`, campos aplicables, casilla
  `Partial match` (desmarcada = total), botones `Search`/`Clear`, limpieza al
  cambiar de tipo; listas cerradas de T003 (depende de T003; FR-001/FR-007/
  FR-008/FR-012). Test en
  `client-v2/src/components/catalog/CatalogSearchForm.test.tsx` (selector de
  tipo, casilla, listas cerradas, Search/Clear). Textos de interfaz en inglés
  (constitución V). Verificación: test en rojo y luego verde.
- [X] T010 [P] [US1] Crear `client-v2/src/components/catalog/CatalogResults.tsx`
  (lista con id, owner, precio vía `formatWeiToEth`, resumen de metadatos; enlace
  a `/marketplace/:id`; total y `Previous`/`Next`; estados carga/error con
  `Retry`/vacío) y `CatalogResults.test.tsx` (depende de T003; FR-005/FR-006).
  Verificación: test en rojo y luego verde.
- [X] T011 [US1] Reescribir `client-v2/src/pages/Marketplace.tsx` para montar
  `CatalogSearchForm` + `CatalogResults` (carga inicial = primera página, A-58)
  y conservar el acceso secundario «Open by identifier» de S-03; crear
  `client-v2/src/pages/Marketplace.test.tsx` (carga inicial, filtrado, cambio de
  modo, paginación, apertura por identificador) (depende de T007/T008/T009/T010;
  FR-004/FR-005/FR-012). Verificación: test en rojo y luego verde.
- [X] T012 [US1] Ejecutar `cd catalog-api && npm test` y
  `cd client-v2 && npx vitest run src/lib/catalog-search.test.ts
  src/hooks/useCatalogSearch.test.tsx
  src/components/catalog/CatalogSearchForm.test.tsx
  src/components/catalog/CatalogResults.test.tsx src/pages/Marketplace.test.tsx`
  y comprobar la semántica total/parcial y la navegación inicial. Verificación:
  tests verdes.

**Checkpoint**: US1 demostrable de forma independiente (MVP).

---

## Phase 4: User Story 2 — Taxonomías cerradas e idénticas (P2)

**Goal**: las listas del buscador son exactamente las de publicación (códigos
estándar, mismo orden) y no admiten valores fuera de las listas.

**Independent Test**: comparar las opciones del formulario de búsqueda con las
exportadas por `catalog-metadata.ts` (valores y orden) y comprobar que los campos
taxonómicos son `select` sin entrada libre.

### Tests for US2

- [X] T013 [P] [US2] Añadir a
  `client-v2/src/lib/catalog-search.test.ts` el test de que las listas
  exportadas coinciden exactamente (valor y orden) con
  `GENOMICS_FORMATS`/`SEX_CODES`/`MODALITY_CODES`/`ANATOMY_CODES`/
  `DEVICE_MANUFACTURERS` de `catalog-metadata.ts` (FR-007/FR-008; RN-38;
  decisión §5). Verificación: test en rojo.

### Implementation for US2

- [X] T014 [US2] Asegurar en `CatalogSearchForm.tsx` que los campos taxonómicos
  son `select` ligados a esas listas y que ningún valor fuera de ellas puede
  enviarse (guard en `buildSearchQuery`) (depende de T009/T013; FR-008; RN-38).
  Añadir el caso de valor fuera de lista al test del formulario. Verificación:
  T013 y el test del formulario en verde.

**Checkpoint**: publicación y búsqueda ofrecen el mismo vocabulario cerrado.

---

## Phase 5: User Story 3 — Índice público, sin autenticación, una lectura (P2)

**Goal**: la búsqueda consulta el índice público `catalog-api/` sin credenciales
y con una sola lectura por búsqueda/página.

**Independent Test**: la petición del cliente a `/catalog-api/datasets` no lleva
cabecera de autorización y se emite una sola vez por búsqueda/página.

### Tests for US3

- [X] T015 [P] [US3] Añadir tests: en `catalog-api/test/search.test.js`, que la
  ruta responde sin autenticación; en `Marketplace.test.tsx`, que una búsqueda o
  cambio de página produce **una** llamada a `fetch('/catalog-api/datasets…')`
  (FR-009/FR-011; spec inversa `006` FR-007/FR-008; A-26/A-28). Verificación:
  tests en rojo.

### Implementation for US3

- [X] T016 [US3] Verificar/ajustar `searchDatasets` (cliente) para no enviar
  credenciales y `useCatalogSearch` para una sola query por búsqueda/página;
  cubrir con T015 (depende de T007/T008/T015; FR-009/FR-011). Verificación: T015
  en verde.

**Checkpoint**: contrato de índice público y una lectura por acción, verificado.

---

## Phase 6: User Story 4 — Un solo buscador moderno, sin duplicación (P3)

**Goal**: un único formulario (sin copia gemela), sin componente huérfano ni
lecturas múltiples, sin dependencia de un JS de acordeón no cargado.

**Independent Test**: montar el Marketplace y comprobar que hay una sola
instancia de formulario, una sola lectura por acción y que no se usa el
componente huérfano ni Bootstrap.

### Tests for US4

- [X] T017 [P] [US4] Añadir a `Marketplace.test.tsx` que existe **un** formulario
  y que no se renderiza ningún componente huérfano; añadir una comprobación
  estática (grep) de que `client-v2/src` no importa `IndexDB`/Bootstrap ni usa
  `data-toggle` (FR-012/FR-013; A-22/A-26/A-28/A-30). Verificación: test en rojo.

### Implementation for US4

- [X] T018 [US4] Retirar el shell/placeholder del Marketplace y cualquier
  manejador o dependencia muerta del dominio de búsqueda; dejar un único punto de
  lectura (`CatalogResults`/`useCatalogSearch`) (depende de T011/T017;
  FR-012/FR-013; A-22/A-26/A-28/A-30). Verificación: T017 en verde.

**Checkpoint**: buscador único y sin deuda de UI.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: validación manual, documentación, revisión constitucional y
verificación final. Sin commits automáticos.

- [X] T019 [P] Completar `validacion_manual/019-busqueda-indice-catalogo/README.md`
  con prerrequisitos, comandos (Postgres, migración, API, cliente), seed y los
  escenarios manuales.
- [X] T020 [P] Completar
  `validacion_manual/019-busqueda-indice-catalogo/pruebas-ui.md` con T1–T11 de
  `quickstart.md` §5 (navegación, dos modos, convergencia, igualdad, paginación,
  solo activos, una lectura, UI única); registrar fecha y ejecutor.
- [X] T021 [P] Añadir la fila de `019-busqueda-indice-catalogo` en
  `validacion_manual/README.md` (fecha, validaciones y resultado).
- [X] T022 Ejecutar la verificación completa:
  - `npm test` en la raíz = **235/235** en verde, sin modificar tests congelados.
  - `cd catalog-api && npm test` en verde (o saltos justificados sin PostgreSQL).
  - `cd client-v2 && npm test` (Vitest) en verde.
  - `cd client-v2 && npm run build` (tsc -b + vite) limpio.
  - `git diff --check` sin errores.
  - `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
    server.js secret.js` vacío.
  - `git diff -- test/caracterizacion/` vacío.
  Cualquier test `CONGELA` en rojo sin decisión que lo ampare ⇒ revertir.
- [X] T023 [P] Redactar
  `specs/019-busqueda-indice-catalogo/revision-cumplimiento-constitucional.md`
  citando A-58, RN-39/RN-40/P15/A-20, A-22/A-26/A-28/A-30, stack §4/§5/§7/§8 y
  la spec inversa `006`; confirmar legado intacto, sin dependencias nuevas y sin
  secretos.
- [X] T024 Preparar (sin ejecutar) el mensaje de commit en español que cite A-58,
  RN-39/RN-40/P15, A-22/A-26/A-28/A-30 y stack §4/§5. **No se crea ningún
  commit** sin confirmación explícita del usuario.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Fase 1)**: sin dependencias.
- **Foundational (Fase 2)**: depende de Setup; BLOQUEA todas las historias
  (motor de consulta y serialización).
- **US1 (P1)**: depende de Foundational; MVP (navegación + dos modos +
  paginación).
- **US2 (P2)**: depende de US1 (formulario); verifica listas cerradas idénticas.
- **US3 (P2)**: depende de US1 (ruta + hook); verifica índice público y una
  lectura.
- **US4 (P3)**: depende de US1; verifica un solo formulario y ausencia de deuda.
- **Polish (Fase 7)**: depende de todas las historias.

### Critical Path

1. T001-T002 → T003/T004 → T005.
2. T006 → T007; T008/T009/T010 en paralelo → T011 → T012 (US1).
3. T013 → T014 (US2).
4. T015 → T016 (US3).
5. T017 → T018 (US4).
6. T019-T021 → T022; T023 en paralelo; T024 al final sin ejecutar.

### Parallel Opportunities

- Setup: T002.
- Foundational: T003 y T004 en paralelo; T005 tras T004.
- US1: T008/T009/T010 en paralelo (ficheros distintos); T011 tras ellos.
- US2/US3/US4: independientes entre sí una vez cerrada US1.
- Polish: T019, T020, T021 y T023 en paralelo; T022 y T024 al final.

### Within Each User Story

- Tests primero y en rojo antes de implementar.
- Utilidades puras (serialización/motor) antes de hook/UI.
- Una verificación por historia antes de pasar a la siguiente.

---

## Parallel Example: User Story 1

```bash
# Hook y componentes en paralelo (ficheros distintos):
Task: "useCatalogSearch.ts + test"
Task: "CatalogSearchForm.tsx + test"
Task: "CatalogResults.tsx + test"

# Integración después:
Task: "Marketplace.tsx + Marketplace.test.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Completar Fase 1 (Setup) y Fase 2 (Foundational).
2. Completar US1 (navegación + dos modos + paginación).
3. **PARAR y VALIDAR**: catálogo activo paginado sin criterios (A-58), total vs
   parcial divergen con ≥2 y coinciden con ≤1 (RN-39/40), paginación correcta.
4. Este es el **MVP de búsqueda**.

### Incremental Delivery

1. Setup + Foundational → base lista.
2. US1 → buscador funcionando → validar (MVP).
3. US2 → listas cerradas idénticas → validar.
4. US3 → índice público y una lectura → validar.
5. US4 → un solo formulario, sin deuda → validar.
6. Polish → validación manual, revisión constitucional y verificación final.

---

## Notes

- [P] = ficheros distintos, sin dependencias pendientes.
- Los tests de cada historia deben fallar antes de la implementación.
- No se toca el legado (`client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js`, `secret.js`).
- No se modifican tests congelados (`test/caracterizacion/`); el árbitro sigue
  **235/235**.
- Sin dependencias nuevas; se reutilizan TanStack Query, `pg`, `ethers` y test.
- El índice es solo lectura y no autoritativo; la cadena sigue siendo la verdad.
- No se crea ningún commit automáticamente; T024 solo prepara el mensaje.
