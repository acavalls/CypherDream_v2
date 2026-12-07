# Research: Búsqueda e índice de catálogo (S-06)

**Fecha**: 2026-12-06 · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

Este documento resuelve las decisiones técnicas de la fase 0. No quedan
`NEEDS CLARIFICATION`.

## R1. Dónde se filtra: servidor (SQL) frente a cliente

- **Decisión**: filtrar en el servidor, en `catalog-api/` sobre PostgreSQL,
  mediante un endpoint `GET /catalog-api/datasets`.
- **Razón**: la decisión de stack §4 fija PostgreSQL para el índice y pide «una
  capa de API que devuelva la misma forma de datos que filtraba el cliente»
  (`decisiones-de-diseno-stack.md:98-101`). Con la paginación (A-58) traer todo
  el catálogo al navegador para filtrar no escala y duplicaría la lógica.
- **Alternativas descartadas**: (a) descargar todo el índice y filtrar en el
  cliente como el legado `GenomicsForm.js:98-165` — no pagina y carga todo;
  (b) un motor de búsqueda externo — innecesario para el tamaño del catálogo y
  añadiría dependencia (Principio IV).

## R2. Forma de la consulta

- **Decisión**: parámetros de consulta explícitos y estables: `type`, `mode`,
  `owner`, `format`, `sex`, `age`, `country`, `modality`, `anatomy`, `device`,
  `resolution`, `page`, `pageSize`. `buildSearchQuery()` omite los vacíos.
- **Razón**: legibles, cacheables por TanStack Query y fáciles de validar; los
  nombres de campo proceden de una allowlist fija (seguridad SQL).
- **Alternativas descartadas**: un único JSON en query string — más difícil de
  cachear/validar y de depurar; un `POST` de búsqueda — la lectura es
  idempotente y pública, `GET` encaja mejor con cacheo.

## R3. Semántica total/parcial y criterios vacíos

- **Decisión**:
  - `active = true` siempre; `type` (si viene) es ámbito AND.
  - Criterios = pares campo/valor **no vacíos**.
  - `total`: AND de igualdades; `partial`: OR de igualdades (filas únicas ⇒
    unión deduplicada).
  - **0 criterios**: sin predicado ⇒ catálogo activo del tipo (A-58).
  - Sin normalizar valores de metadatos (SQL `=` sensible a mayúsculas).
- **Razón**: reproduce RN-39/RN-40 (`02-busqueda`): igualdad exacta, vacío no
  filtra, convergencia ≤1 / divergencia ≥2. El caso 0 criterios es el cambio
  amparado por A-58 y coinciden ambos modos (AND/OR sobre conjunto vacío se
  sustituyen por «sin filtro»).
- **Alternativas descartadas**: `ILIKE`/normalización — rompería RN-39
  (mayúsculas distinguen); que `partial` con 0 criterios devuelva vacío —
  contradice la decisión de navegación A-58.

## R4. Comparación de la dirección del propietario

- **Decisión**: `owner` se compara sobre la columna `owner` en **minúsculas**
  (la ingesta de S-02 ya normaliza a minúsculas, `server.js:70-77`).
- **Razón**: una dirección Ethereum es el mismo valor con distinto `checksum`;
  normalizar el identificador de cuenta no es normalizar un valor de búsqueda
  (RN-39 se refiere a los valores taxonómicos).
- **Alternativas descartadas**: comparación literal de mayúsculas — fallaría
  con direcciones `checksummed` sin aportar corrección de negocio.

## R5. Paginación

- **Decisión**: `page` (≥1) y `pageSize` (1..100, por defecto 20); orden
  estable `updated_at DESC, id ASC`; `total` del mismo filtro; respuesta
  `{ items, total, page, pageSize }`.
- **Razón**: páginas deterministas, sin duplicados ni huecos; `total` permite
  los controles y el contador; 20 es un tamaño de producto razonable (spec).
- **Alternativas descartadas**: infinite-scroll — más complejo y difícil de
  testear en esta fase (queda para evolución); cursor — innecesario a esta
  escala.

## R6. Solo datasets activos

- **Decisión**: `active = true` en todas las consultas.
- **Razón**: S-02 retira los inactivos de la vista de catálogo (spec `014`
  FR-016); el índice refleja vigencia on-chain.
- **Alternativas descartadas**: mostrar retirados con una marca — cambia el
  alcance y no lo pide el negocio.

## R7. Capa de datos del cliente

- **Decisión**: `useCatalogSearch` con TanStack Query, `queryKey`
  `["catalog-search", params]` y `placeholderData: keepPreviousData`;
  `staleTime` 5 s (coherente con `useDatasetView`).
- **Razón**: decisión de stack §7 (TanStack Query para índice y cadena);
  `keepPreviousData` suaviza la paginación; una sola query por
  búsqueda/página (A-26/A-28).
- **Alternativas descartadas**: `fetch` manual en el componente — sin cacheo ni
  deduplicación y repetiría el patrón de múltiples lecturas del legado.

## R8. Listas cerradas estándar (RN-38 / decisión §5)

- **Decisión**: el formulario de búsqueda importa las listas de
  `client-v2/src/lib/catalog-metadata.ts` (`GENOMICS_FORMATS`, `SEX_CODES`,
  `MODALITY_CODES`, `ANATOMY_CODES`, `DEVICE_MANUFACTURERS`), las mismas que usa
  la publicación de S-02.
- **Razón**: garantiza que lo publicado es buscable con los mismos códigos y
  orden; evita reintroducir las etiquetas propietarias del legado.
- **Alternativas descartadas**: duplicar las listas en el buscador — riesgo de
  divergencia (origen de A-22).

## R9. Unificación del buscador y deuda de UI

- **Decisión**: un único `CatalogSearchForm` con selector de tipo; UI Tailwind
  (sin acordeones Bootstrap); un solo punto de lectura (`CatalogResults`).
- **Razón**: corrige A-22 (copia gemela), A-26/A-28 (cuatro instancias y
  lectura huérfana) y A-30 (JS de acordeón no cargado).
- **Alternativas descartadas**: mantener dos formularios gemelos — reproduce la
  deuda y obliga a corregir por duplicado.

## R10. Tests y dependencia de PostgreSQL

- **Decisión**: `node --test` en `catalog-api/` crea un esquema de test y se
  **salta con aviso** si PostgreSQL no responde (patrón
  `catalog-api/test/catalog-api.test.js:37-88`); Vitest cubre la serialización,
  el hook y la UI con `fetch` simulado.
- **Razón**: mismo patrón que S-02; permite correr la suite sin Docker y valida
  la integración real cuando hay base.
- **Alternativas descartadas**: exigir PostgreSQL siempre — rompe el flujo de
  CI local sin Docker; simular SQL en los tests de API — no probaría la
  consulta real.

## R11. Sin dependencias nuevas

- **Decisión**: no se añade ningún paquete; se reutilizan TanStack Query, `pg`,
  `ethers` y las herramientas de test existentes.
- **Razón**: Principio IV; todo lo necesario ya está aprobado en las decisiones
  de stack §4, §7 y §9.
