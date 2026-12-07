# Data Model: Búsqueda e índice de catálogo (S-06)

**Fecha**: 2026-12-06 · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

S-06 **no crea tablas ni modifica el esquema**: consume la tabla `datasets` de
S-02 (`catalog-api/migrations/001_init.sql:1-13`). Este documento describe los
tipos de la consulta y de la respuesta, y la correspondencia campo↔metadato.

## 1. Entidades persistentes (reutilizadas de S-02)

### Dataset indexado (`datasets`)

| Columna | Tipo | Uso en S-06 |
|---|---|---|
| `id` | `TEXT` (PK, `0x`+64 hex) | filtro/orden y resultado |
| `owner` | `TEXT` (minúsculas) | criterio `owner` y resultado |
| `price_wei` | `NUMERIC(78,0)` | resultado (precio mostrado) |
| `active` | `BOOLEAN` | **siempre** `active = true` |
| `metadata` | `JSONB` | criterios y metadatos del resultado |
| `state_block`, `state_log_index` | `BIGINT`/`INTEGER` | resultado (orden on-chain) |
| `updated_at` | `TIMESTAMPTZ` | orden estable de paginación |

No se añaden columnas ni migraciones en esta fase. Índices de expresión sobre
`metadata` quedan para evolución (escala demo).

## 2. Tipos de la consulta (cliente y API)

### `DatasetType`

`"genomics" | "imaging"` — ámbito de la búsqueda (AND).

### `SearchMode`

`"total" | "partial"` — por defecto `total`.

- `total`: intersección exacta (AND) de los criterios rellenados.
- `partial`: unión deduplicada (OR) de los criterios rellenados.

### `SearchCriteria`

Todos opcionales; un campo vacío/`undefined` **no** participa.

| Campo | Aplica a | Tipo | Regla |
|---|---|---|---|
| `owner` | ambas | string (`0x`+40 hex) | igualdad en minúsculas |
| `format` | genómica | `BAM`\|`CRAM`\|`VCF` | igualdad exacta |
| `sex` | genómica | `male`\|`female`\|`other`\|`unknown` | igualdad de `sex.code` |
| `age` | genómica | entero ≥ 0 | igualdad de `age` (texto JSON) |
| `country` | genómica | string | igualdad exacta |
| `modality` | imagen | `XR`\|`PET` | igualdad de `modality.code` |
| `anatomy` | imagen | `30021000`\|`15776009` | igualdad de `anatomy.code` |
| `device` | imagen | `Shimadzu`\|`LG Biocare` | igualdad de `device.manufacturer` |
| `resolution` | imagen | string | igualdad exacta |

### `SearchParams`

```ts
interface SearchParams {
  type: DatasetType;
  mode: SearchMode;
  criteria: SearchCriteria;
  page: number;      // ≥ 1, por defecto 1
  pageSize: number;  // 1..100, por defecto 20
}
```

### `SearchResultPage`

```ts
interface SearchResultPage {
  items: IndexedDataset[]; // misma forma que GET /datasets/{id}
  total: number;           // total del mismo filtro
  page: number;
  pageSize: number;
}
```

`IndexedDataset` es el tipo ya existente en
`client-v2/src/lib/catalog-api.ts:11-19` (`id`, `owner`, `priceWei`, `active`,
`metadata`, `stateBlock`, `stateLogIndex`).

## 3. Correspondencia campo ↔ `metadata` (JSONB)

Los campos codificados reutilizan los sistemas estándar de S-02
(`client-v2/src/lib/catalog-metadata.ts:33-74`; `catalog-api/src/canonical.js:16-20`):

| Parámetro | Ruta JSONB | Sistema (estándar) |
|---|---|---|
| `format` | `metadata->>'format'` | GA4GH (BAM/CRAM/VCF) |
| `sex` | `metadata->'sex'->>'code'` | FHIR AdministrativeGender |
| `age` | `metadata->>'age'` | — (entero opcional) |
| `country` | `metadata->>'country'` | — (texto opcional) |
| `modality` | `metadata->'modality'->>'code'` | DICOM |
| `anatomy` | `metadata->'anatomy'->>'code'` | SNOMED CT |
| `device` | `metadata->'device'->>'manufacturer'` | FHIR Device |
| `resolution` | `metadata->>'resolution'` | — (texto opcional) |

Tabla de equivalencia legado→estándar: ver spec `014`
(`specs/014-catalogo-publicacion-precio/plan.md:406-420`), ya aplicada por S-02.
S-06 **no** re-decide la tabla; solo la usa como vocabulario cerrado.

## 4. Reglas de filtrado (invariantes)

1. Un dataset aparece si y solo si `active = true`.
2. Si `type` está presente, `metadata->>'type' = type`.
3. Sean `C` los criterios no vacíos y aplicables:
   - `|C| = 0` ⇒ sin predicado de criterio (catálogo activo del tipo) — **A-58**.
   - `mode = total` y `|C| ≥ 1` ⇒ `AND` de las igualdades de `C`.
   - `mode = partial` y `|C| ≥ 1` ⇒ `OR` de las igualdades de `C`.
4. Igualdad **exacta** de valores de metadatos (sin `LOWER`/`ILIKE`): las
   mayúsculas distinguen (RN-39). `owner` se normaliza a minúsculas por ser
   dirección.
5. Convergencia con ≤1 criterio y divergencia con ≥2 (RN-40), salvo que con 0
   ambos modos devuelven el catálogo activo paginado (A-58, mismo conjunto).
6. Orden estable `updated_at DESC, id ASC`; `LIMIT pageSize OFFSET
   (page-1)*pageSize`; `total` = `COUNT(*)` del mismo filtro.
7. Los nombres de campo y los valores de `type`/`mode` se validan contra
   allowlists; el resto va como parámetro SQL (sin interpolación).

## 5. Transiciones de estado

No aplica: S-06 es de solo lectura sobre el índice; las transiciones de estado
del catálogo (publicación, precio, baja, republicación) son de S-02.
