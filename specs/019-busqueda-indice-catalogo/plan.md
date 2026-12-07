# Implementation Plan: Búsqueda e índice de catálogo (modernizado)

**Branch**: `019-busqueda-indice-catalogo` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/019-busqueda-indice-catalogo/spec.md`

## Summary

Modernizar S-06 Búsqueda e índice en el cliente nuevo (`client-v2/`) y en el
índice autoalojado (`catalog-api/`). El buscador ofrece los **dos modos** del
legado —«total» (intersección exacta) y «parcial» (unión deduplicada)— sobre
los **metadatos estándar** que S-02 ya escribe en el índice (FHIR/SNOMED/DICOM,
decisión de stack §5), con igualdad exacta y sin normalizar mayúsculas
(RN-39/RN-40; P15; A-20 cerrada). El único cambio de comportamiento es el caso
de **cero criterios**: en el cliente nuevo se muestra el catálogo **activo**
**paginado** y al introducir criterios se filtra (A-58, decisión de negocio
2026-12-06); la convergencia con ≤1 criterio y la divergencia con ≥2 se
conservan. Se **unifica** el buscador (un solo formulario con selector de tipo)
y se corrigen **A-22, A-26, A-28 y A-30**. La consulta se resuelve en el
servidor (`GET /catalog-api/datasets`) sobre PostgreSQL, con una sola lectura
por búsqueda/página. El legado y los tests congelados no se tocan: la batería
base sigue **235/235**.

## Technical Context

**Language/Version**: TypeScript 5.5 + React 19 + Vite 5 (cliente nuevo);
Node.js 20 con `node:http` (índice `catalog-api/`); SQL sobre PostgreSQL 16.

**Primary Dependencies**: existentes `@tanstack/react-query` 5 (capa de datos
del índice), `react-router-dom` 6 (navegación a `/marketplace/:id`), `pg` en
`catalog-api/`, `ethers` (comparación/normalización de direcciones), Vitest 2
(cliente) y `node --test` (API). **No se añade ninguna dependencia nueva**
(Principio IV).

**Storage**: la tabla `datasets` de PostgreSQL (S-02) como proyección derivada
del catálogo: `id`, `owner`, `price_wei`, `active`, `metadata` (JSONB) y orden
on-chain. No se modifica el esquema: se consulta con SQL por igualdad exacta
sobre `active`, `owner` y campos de `metadata`. Sin caché adicional; TanStack
Query cachea en el cliente.

**Testing**: corredor nativo `npm test` (raíz, árbitro 235) sin modificar;
`node --test` en `catalog-api/` con esquema de test y salto si PostgreSQL no
está disponible (patrón `catalog-api/test/catalog-api.test.js:37-88`); Vitest
en `client-v2/` para serialización de consulta, hook y UI; validación manual en
`validacion_manual/019-busqueda-indice-catalogo/`.

**Target Platform**: Linux/WSL para desarrollo; navegador; Vite 5173 con proxy
`/catalog-api` → `127.0.0.1:3002` (ya existente); PostgreSQL 5432 en Docker.

**Project Type**: aplicación web + servicio de índice (sin contrato nuevo ni
cambios on-chain).

**Performance Goals**: una búsqueda o cambio de página ⇒ **una** lectura del
índice; p95 de la consulta de catálogo < 200 ms en local para decenas-cientos
de datasets; tamaño de página por defecto 20.

**Constraints**: sin tocar el legado (`client/`, `contracts/`,
`installed_contracts/`, `migrations/`, `build/`, `server.js`, `secret.js`); sin
dependencias nuevas; resultados solo de datasets **activos**; lectura pública
sin autenticación; igualdad exacta sin normalizar mayúsculas; el índice no es
autoritativo (la cadena sigue siendo la fuente de verdad).

**Scale/Scope**: demo local; decenas-cientos de datasets; una instancia de
API/PostgreSQL; sin multi-tenant ni alta disponibilidad.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principio I (comportamiento sagrado)**: se preservan RN-39/RN-40
  (total/parcial, igualdad exacta, vacío no filtra, convergencia ≤1 /
  divergencia ≥2; P15; A-20 cerrada) y el contrato de índice público sin
  autenticación de la spec inversa `006`. El único cambio (cero criterios →
  catálogo activo paginado) está amparado por la decisión de negocio
  **2026-12-06** registrada como **A-58**. Las correcciones A-22/A-26/A-28/A-30
  siguen su tratamiento «corregir en modernización» del registro.
- **Principio II (tests árbitro)**: **no se modifica ningún test congelado ni
  fichero del legado**. `02-busqueda-parcial-total` (17) y
  `09-formularios-taxonomias` congelan el cliente LEGADO y siguen en verde. La
  equivalencia moderna se demuestra con tests nuevos en `catalog-api/` y
  `client-v2/`. Batería base **235/235**.
- **Principio III (estrangulamiento)**: solo S-06; se consumen el índice y los
  metadatos de S-02 sin reescribir su ingesta ni su verificación; S-03/S-05/
  S-07 se reutilizan sin cambios; `client/` y `server.js` intactos.
- **Principio IV (dependencias)**: **ninguna dependencia nueva**; se reutilizan
  TanStack Query, `pg`, `ethers` y las herramientas de test ya aprobadas.
- **Principio V (idiomas)**: identificadores, tipos, ficheros de código y
  textos de interfaz en inglés; documentación, specs y commits en español de
  España.
- **Evidencia**: cada afirmación cita fichero:línea o decisión.
- **Secretos**: no se lee, imprime ni versiona `secret.js`; la lectura del
  índice no usa credenciales (servicio público).

Resultado: **PASS**. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/019-busqueda-indice-catalogo/
├── spec.md
├── plan.md                    # este fichero
├── research.md                # Fase 0
├── data-model.md              # Fase 1
├── quickstart.md              # Fase 1
├── contracts/
│   ├── catalog-search.openapi.yaml   # contrato del endpoint de búsqueda
│   └── search-semantics.md           # equivalencia RN-39/40 + A-58
└── checklists/
    └── requirements.md        # ya existente (spec)
```

### Source Code (repository root)

```text
catalog-api/
├── src/
│   ├── search.js              # consulta total/parcial + paginación (nuevo)
│   └── server.js              # ruta GET /catalog-api/datasets (modificar)
└── test/
    └── search.test.js         # node --test (nuevo; salta sin PostgreSQL)

client-v2/src/
├── lib/
│   ├── catalog-search.ts      # tipos + serialización de la consulta (nuevo)
│   ├── catalog-search.test.ts
│   └── catalog-metadata.ts    # se reutiliza (listas cerradas estándar)
├── hooks/
│   └── useCatalogSearch.ts    # TanStack Query + keepPreviousData (nuevo)
├── components/catalog/
│   ├── CatalogSearchForm.tsx  # único formulario + selector de tipo (nuevo)
│   ├── CatalogSearchForm.test.tsx
│   ├── CatalogResults.tsx     # resultados + paginación + total (nuevo)
│   └── CatalogResults.test.tsx
└── pages/
    ├── Marketplace.tsx        # sustituye el shell por buscador+navegación (modificar)
    └── Marketplace.test.tsx   # (nuevo)
```

**Structure Decision**: la consulta vive en el índice (`catalog-api/`) porque
la decisión de stack §4 fija PostgreSQL y una «capa de API que devuelva la
misma forma de datos que filtraba el cliente». El cliente nuevo solo serializa
la consulta y pinta resultados; reutiliza las listas cerradas de
`catalog-metadata.ts` (S-02) para que publicación y búsqueda ofrezcan los
mismos valores. No se añaden servicios ni dependencias; se reutiliza el proxy
`/catalog-api` de Vite y la ruta `/marketplace` ya existentes.

## Diseño técnico

### 1. Endpoint de búsqueda (`catalog-api/src/search.js`, `server.js`)

`GET /catalog-api/datasets` con parámetros de consulta:

- `type` ∈ `genomics|imaging` (opcional): **ámbito** (AND) del tipo.
- `mode` ∈ `total|partial` (por defecto `total`): **total** = AND de criterios,
  **partial** = OR de criterios.
- Criterios opcionales (cada uno, igualdad exacta):
  - comunes: `owner` (dirección; se compara en minúsculas).
  - genómica: `format`, `sex` (código), `age`, `country`.
  - imagen: `modality`, `anatomy` (código), `device` (fabricante),
    `resolution`.
- `page` (≥1, por defecto 1), `pageSize` (1..100, por defecto 20).

Semántica (equivalente a RN-39/RN-40):

- **Siempre**: `active = true`; si `type`, `metadata->>'type' = type`.
- Criterios = pares campo/valor **no vacíos** y aplicables.
- **total** con ≥1 criterio: `AND` de igualdades.
- **partial** con ≥1 criterio: `OR` de igualdades (las filas ya son únicas ⇒
  unión deduplicada).
- **0 criterios** (ambos modos): sin predicado de criterios ⇒ catálogo activo
  del tipo (A-58).
- Sin normalización de valores de metadatos (SQL `=` es sensible a mayúsculas);
  `owner` se normaliza a minúsculas por ser dirección.

Orden estable `updated_at DESC, id ASC`; `LIMIT/OFFSET` por página. Respuesta:

```json
{ "items": [/* IndexedDataset */], "total": 42, "page": 1, "pageSize": 20 }
```

- Item con la **misma forma** que `GET /datasets/{id}` (id, owner, priceWei,
  active, metadata, stateBlock, stateLogIndex) para no cambiar la forma de los
  datos (decisión §4).
- Predicados construidos con **SQL parametrizado**; nombres de campo desde una
  **allowlist** fija (no se interpola entrada del usuario). `400` si `type`,
  `mode`, `page` o `pageSize` son inválidos.
- Se registra la ruta en `server.js` antes de la ruta `/:id`; `GET
  /catalog-api/datasets` (sin id) no colisiona con `/:id` (que exige 64 hex).

### 2. Cliente de búsqueda (`client-v2/src/lib/catalog-search.ts`)

- Tipos: `DatasetType`, `SearchMode`, `SearchCriteria` (campos opcionales),
  `SearchParams`, `SearchResultPage`.
- `buildSearchQuery({ type, mode, criteria, page, pageSize })` → `URLSearchParams`
  omitiendo vacíos; función pura y testeable.
- `searchDatasets(params)` → `GET /catalog-api/datasets?…`; reutiliza
  `CatalogApiError`/`toApiError` de `catalog-api.ts`; devuelve `SearchResultPage`.
- `useCatalogSearch(params)` (TanStack Query): `queryKey`
  `["catalog-search", params]`, `queryFn`, `placeholderData: keepPreviousData`
  para paginar sin parpadeo; `staleTime` corto (5 s, coherente con
  `useDatasetView`).

### 3. UI unificada (`CatalogSearchForm.tsx`, `CatalogResults.tsx`)

- **Un solo formulario** con selector `Type` (`genomics|imaging`), que revela
  los campos aplicables; las opciones provienen **exclusivamente** de
  `catalog-metadata.ts` (`GENOMICS_FORMATS`, `SEX_CODES`, `MODALITY_CODES`,
  `ANATOMY_CODES`, `DEVICE_MANUFACTURERS`): mismas listas que publicación
  (RN-38). Campos opcionales `Age`, `Country`/`Resolution` y `Owner`.
- Casilla `Partial match`: desmarcada ⇒ `total`; marcada ⇒ `partial` (nombres
  de modo conservados, P15). Botones `Search` y `Clear`; al cambiar de tipo se
  limpian los criterios.
- `CatalogResults`: lista de resultados (id, owner, precio formateado con
  `formatWeiToEth` de S-04, resumen de metadatos) con enlace a
  `/marketplace/:id`; total y controles `Previous`/`Next`. Estados: carga,
  error con `Retry`, vacío («No datasets match»).
- `Marketplace.tsx`: monta `CatalogSearchForm` + `CatalogResults` (carga
  inicial = primera página del catálogo activo, A-58) y conserva el acceso
  secundario «Open by identifier» de S-03.
- Un único punto de lectura del índice (una query por búsqueda/página):
  corrige A-22 (un formulario), A-26/A-28 (una lectura, sin componente
  huérfano) y A-30 (UI Tailwind, sin acordeones Bootstrap).

### 4. Tests y árbitro

- **API (`node --test`, salta sin PostgreSQL)**:
  - contraste R1/R2/R3 portado a metadatos estándar: `total` → ninguno;
    `partial` → unión deduplicada (equivalencia con `02-busqueda`, RN-39/40);
  - convergencia con 0 y 1 criterio; A-58 (0 criterios → todos los activos del
    tipo, en ambos modos);
  - igualdad exacta sensible a mayúsculas (`España` ≠ `SPAIN`);
  - criterio vacío no filtra; solo activos; filtro por `owner`;
  - paginación: total correcto, sin duplicados ni huecos entre páginas;
  - validación de parámetros inválidos (`400`).
- **Cliente (Vitest)**: `catalog-search.test.ts` (serialización: omite vacíos,
  modo/tipo/página; error de API); `CatalogSearchForm` (selector de tipo,
  casilla parcial, listas cerradas, Search/Clear); `CatalogResults`
  (paginación, vacío, error, enlaces); `Marketplace` (carga inicial, filtrado,
  cambio de modo, paginación).
- **Árbitro**: `npm test` (raíz) debe quedar **235/235** sin modificar tests
  congelados ni el legado.
- **Manual**: `validacion_manual/019-busqueda-indice-catalogo/` con escenarios
  de navegación, dos modos, paginación y solo-activos.

### 5. Orden de implementación

1. `catalog-api/src/search.js` + ruta en `server.js` + `test/search.test.js`.
2. `client-v2/src/lib/catalog-search.ts` + tests.
3. `useCatalogSearch` + `CatalogSearchForm` + `CatalogResults` + tests.
4. `Marketplace.tsx` (buscador + accesso por identificador) + tests.
5. Contratos (`catalog-search.openapi.yaml`, `search-semantics.md`),
   `data-model.md`, `quickstart.md` y kit de validación manual.
6. Verificación completa: 235/235, `node --test` (API), Vitest, `tsc -b`,
   `git diff` del legado vacío, `git diff --check`.

## Complexity Tracking

No hay violaciones constitucionales que justificar. La consulta en servidor es
la opción más simple que cumple la decisión de stack §4 (PostgreSQL + API con
la forma de datos del cliente) y evita descargar el catálogo entero al
navegador. No se añaden dependencias ni se modifica el esquema.

## Riesgos y mitigaciones

- **Semántica total/parcial**: se fija en `contracts/search-semantics.md` y se
  cubre con el contraste R1/R2/R3; la equivalencia es de **conjuntos** (el
  orden de resultados es estable por `updated_at,id`, no el del legado).
- **Cero criterios (A-58)**: cambio amparado y explícito; el test del legado no
  cambia. Se prueba que ambos modos coinciden con 0 criterios.
- **Inyección SQL**: predicados parametrizados y allowlist de campos; `type`,
  `mode`, `page` y `pageSize` validados con `400`.
- **Rendimiento**: a escala demo la exploración secuencial basta; si crece, se
  añadirán índices de expresión sobre `metadata` (fuera de esta fase).
- **PostgreSQL ausente**: los tests de API se saltan con aviso; la UI muestra
  error de índice con `Retry` (el resto de la app sigue operativa).
- **Duplicación accidental**: un solo formulario y una sola query por
  búsqueda/página; test que cuenta lecturas.

## Re-evaluación constitucional post-diseño

- El diseño solo cambia comportamiento en el caso A-58 (0 criterios) y en las
  correcciones A-22/A-26/A-28/A-30; preserva RN-39/40 y el contrato de índice
  público sin autenticación.
- No se modifica ningún test congelado ni fichero del legado; S-02 se consume
  sin reescribir su ingesta.
- No se añaden dependencias; se reutilizan las aprobadas.
- El índice sigue siendo una proyección no autoritativa; la cadena es la fuente
  de verdad.

Resultado: **PASS**.
