# Revisión de cumplimiento constitucional — S-06 Búsqueda e índice de catálogo

**Feature**: `019-busqueda-indice-catalogo` · **Fecha**: 2026-12-07 ·
**Resultado**: **PASS** (código, tests, build y validación manual T1-T11). La UI
se validó en navegador con servicios reales (PostgreSQL, `catalog-api` y Vite) el
2026-12-07; registro en
`validacion_manual/019-busqueda-indice-catalogo/pruebas-ui.md` (11/11 ok).

Revisión obligatoria de cierre de módulo (`.specify/memory/constitution.md`,
fase de modernización). El módulo está implementado y verificado con el árbitro,
el runner del `catalog-api`, Vitest, el build de producción y la validación
manual T1-T11; **no se ha creado ningún commit** (T024 solo prepara el mensaje,
pendiente de confirmación explícita del usuario).

## 1. Alcance y decisiones que amparan los cambios

Los cambios se limitan a S-06 en `catalog-api/` (motor y ruta del índice),
`client-v2/` (serialización, hook y UI del buscador), el kit manual y la
documentación de la spec. Cada cambio observable está amparado por una decisión
registrada (Principio I):

| Cambio | Decisión autorizante |
|---|---|
| Con 0 criterios, navegar el catálogo activo paginado (cliente nuevo) | **A-58** (negocio 2026-12-06) |
| Conservar total/parcial, igualdad exacta, vacío no filtra, ≤1 converge / ≥2 diverge | RN-39/RN-40; P15; A-20 cerrada |
| Listas cerradas idénticas al publicar/buscar | stack §5; spec `014` FR-023/FR-024; RN-38 |
| Índice PostgreSQL público sin autenticación | stack §4; spec inversa `006` FR-007/FR-008 |
| Buscador único (consolidación de la deuda de UI) | A-22/A-26/A-28/A-30 (tratamiento «corregir en modernización») |

Lo no citado se preserva: los dos modos de búsqueda y su semántica
(`02-busqueda`, RN-39/RN-40), la igualdad exacta sin normalización de
mayúsculas y el comportamiento del cliente LEGADO (el test congelado del
árbitro **no cambia**). El único cambio observable nuevo es el valor absoluto
del caso «0 criterios» y **solo en el cliente moderno** (A-58).

## 2. Cumplimiento por principio

### Principio I — El comportamiento actual es sagrado por defecto

- El motor reproduce la semántica congelada en `catalog-api/src/search.js`:
  `total` = intersección (AND) y `partial` = unión deduplicada (OR)
  (`search.js:145-161`); criterio vacío no filtra (`parseSearchParams`
  `search.js:101-109`); igualdad exacta sin `LOWER` salvo `owner`
  (`search.js:147-155`); solo `active = true` (`search.js:138`); orden estable
  `updated_at DESC, id ASC` y paginación `LIMIT/OFFSET` (`search.js:171-179`).
- **A-58** (cero criterios ⇒ catálogo activo paginado) está aislado en
  `search.js:158-161`: si no hay predicados no se añade filtro de criterios, de
  modo que la consulta devuelve el catálogo activo; el predicado de tipo
  (`search.js:140-143`) sigue aplicando. El LEGADO (`test/caracterizacion/`) no
  se toca y su test `02-busqueda` sigue congelando «0 criterios ⇒ vacío».
- La serialización de la consulta omite vacíos y campos de otro tipo, y rechaza
  valores fuera de las listas cerradas (RN-38) en
  `client-v2/src/lib/catalog-search.ts:133-152`.
- La UI de S-03 (acceso secundario «Open dataset by identifier») se conserva
  (`client-v2/src/pages/Marketplace.tsx:88-118`).

### Principio II — Los tests de caracterización son el árbitro

- `npm test` en la raíz = **235/235, 0 fallos**, sin modificar ningún test
  congelado ni fichero del legado.
- `git diff -- test/caracterizacion/` **vacío**.
- `git diff -- client/ contracts/ installed_contracts/ migrations/ build/
  server.js secret.js` **vacío**.
- La semántica modernizada se cubre con tests nuevos del módulo (§3).

### Principio III — Estrangulamiento antes que reescritura

- Solo se ha trabajado en S-06. En `catalog-api/` se **añade**
  `src/search.js` y **se amplía** `src/server.js` con la ruta
  `GET /catalog-api/datasets` (`server.js:141-145`) y el mapeo
  `SearchParamError → 400` (`server.js:165-168`); no se reescribe el índice de
  S-02.
- En `client-v2/` se añaden módulos nuevos (serialización, hook y componentes)
  y se **reescribe** `src/pages/Marketplace.tsx`, que era el shell/placeholder
  de S-06 (objetivo declarado del módulo), conservando la utilidad de
  identificador de S-03.
- `client-v2/src/lib/catalog-api.ts` solo se **amplía** exportando `toApiError`
  (ya existente internamente) para reutilizarlo en la búsqueda.
- No se ha tocado `server.js` (raíz), `client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `build/` ni `secret.js`.

### Principio IV — Dependencias con justificación y aprobación

- **Sin dependencias nuevas.** Se reutilizan TanStack Query, `pg`, `ethers` y
  las herramientas de test ya aprobadas. No se tocan `package.json` de la raíz
  ni `client/package.json` ni sus locks.

### Principio V — Idiomas

- Identificadores, tipos, ficheros de código y textos de interfaz en inglés (por
  ejemplo `Search`, `Clear`, `Partial match`, `Previous`, `Next`, `Loading
  datasets…`, `No datasets match your search.`, `Open a dataset by identifier`).
- Documentación, kit manual y este informe en español de España.

### Evidencia y secretos

- Toda afirmación de este informe cita fichero y línea o una ejecución real.
- No se ha leído, impreso ni copiado `secret.js`.
- La búsqueda no maneja claves ni material sensible: el cliente solo envía
  criterios de metadatos al índice público y no persiste credenciales
  (`catalog-search.ts:154-165`); el índice es de solo lectura y no autoritativo
  (la cadena sigue siendo la verdad).

## 3. Verificación ejecutada (T022)

| Comprobación | Comando | Resultado |
|---|---|---|
| Árbitro de caracterización | `npm test` (raíz) | **235/235 OK, 0 fallos** |
| Tests del índice | `npm test` (`catalog-api`) | **23 passed, 0 skipped** |
| Tests del cliente | `npm test` (`client-v2`) | **338 passed, 0 skipped** (55 archivos) |
| Build de producción | `npm run build` (`client-v2`) | **OK** (`tsc -b` + Vite; solo el aviso previo de tamaño de chunk > 500 kB) |
| Whitespace | `git diff --check` | **sin errores** |
| Legado | `git diff -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js` | **vacío** |
| Tests congelados | `git diff -- test/caracterizacion/` | **vacío** |
| Validación manual UI | T1-T11 en navegador (PostgreSQL + `catalog-api` 3002 + Vite 5173) | **11/11 ok** (2026-12-07) |

Tests nuevos del módulo: `catalog-api/test/search.test.js` (R1/R2/R3,
convergencia, A-58, mayúsculas, activos, `owner`, paginación, `400`, ruta HTTP
pública), `client-v2/src/lib/catalog-search.test.ts` (serialización, listas
cerradas), `useCatalogSearch.test.tsx` (una query por acción, estados),
`CatalogSearchForm.test.tsx`, `CatalogResults.test.tsx` y
`Marketplace.test.tsx` (carga inicial, filtrado, cambio de modo, paginación,
apertura por identificador, un solo formulario y una sola lectura).

## 4. Desviaciones y observaciones

1. **A-58 es el único cambio observable** y está limitado al cliente nuevo; el
   árbitro del legado permanece intacto (235/235). Queda registrado en
   `specs/000-reconocimiento/registro-de-anomalias.md` (A-58) con testigos de
   código y de negocio.
2. **`catalog-api.ts` se amplía** exportando `toApiError`; es aditivo y no
   cambia el comportamiento de S-02.
3. **El aviso de tamaño de chunk** del build es previo a S-06 y no es un error;
   se deja para una evolución de code-splitting.
4. **Validación manual T1-T11 ejecutada** (2026-12-07; navegador, PostgreSQL,
   `catalog-api` en 3002 y Vite en 5173): **11/11 ok**. Para T7 se sembraron 25
   filas de imaging adicionales (26 activos ⇒ página 1 = 20, página 2 = 6),
   porque el seed base de `README.md` solo tenía 4 activos. Registro en
   `validacion_manual/019-busqueda-indice-catalogo/pruebas-ui.md` y en el índice
   de `validacion_manual/README.md`.

## 5. Readiness y commits

- Código, tests, tipos, build, integridad de legado, tests congelados y
  validación manual T1-T11 (11/11) en verde; sin dependencias nuevas y sin
  secretos.
- **No se ha creado ningún commit.** El mensaje de T024 está preparado en la
  conversación y queda pendiente de confirmación explícita del usuario.
- Módulo listo para el commit y su integración tras la confirmación.
