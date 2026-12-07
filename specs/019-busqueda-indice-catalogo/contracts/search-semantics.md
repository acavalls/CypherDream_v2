# Contrato de semántica de búsqueda (S-06)

**Fecha**: 2026-12-06 · **Spec**: [spec.md](../spec.md) · **Plan**: [plan.md](../plan.md)

Este contrato fija la equivalencia entre la semántica congelada del legado
(RN-39/RN-40, `test/caracterizacion/02-busqueda-parcial-total.test.js`) y la
implementación moderna en `catalog-api/`, más el único cambio de negocio (A-58).

## 1. Modos

| Modo | Casilla | Criterios | Semántica |
|---|---|---|---|
| `total` | desmarcada | `≥ 1` | **Intersección**: cumple TODOS (AND), igualdad exacta |
| `partial` | marcada | `≥ 1` | **Unión** deduplicada: cumple AL MENOS UNO (OR) |
| `total` | — | `0` | Catálogo activo del tipo (A-58) |
| `partial` | — | `0` | Catálogo activo del tipo (A-58) |

Con **0 o 1** criterio los dos modos devuelven el mismo conjunto; con **2 o
más** divergen (RN-40). Con 0, el conjunto es el catálogo activo (A-58).

## 2. Igualdad exacta, sin normalización

- Los valores de metadatos se comparan con `=` (sensible a mayúsculas): `España`
  ≠ `SPAIN`, `VCF` ≠ `vcf` (RN-39).
- Los campos vacíos (`""` o ausentes) **no** participan: no filtran (RN-39).
- `owner` es la excepción: es una dirección y se normaliza a minúsculas (no es
  un valor taxonómico).

## 3. Contraste de referencia (R1/R2/R3 → códigos estándar)

Base de ejemplo del documento (RN-40) traducida a metadatos de S-02:

| Reg. | `age` | `country` | `format` | `sex` |
|---|---|---|---|---|
| R1 | 30 | España | VCF | female |
| R2 | 40 | Francia | VCF | female |
| R3 | 30 | SPAIN | BAM | female |

Consulta `{ age: 30, country: "Francia", format: "VCF" }` (3 criterios):

- **`partial`** → unión: `{R1, R3, R2}` (R1/R3 por `age`, R2 por `country`;
  `format` aporta R1/R2 pero ya están) ⇒ 3 resultados.
- **`total`** → intersección: ninguno (R1 falla `country`, R2 falla `age`,
  R3 falla `country` y `format`) ⇒ 0 resultados.
- ⇒ **divergen** con 3 criterios (RN-40).

Consulta `{ format: "VCF" }` (1 criterio):

- `partial` y `total` → `{R1, R2}` ⇒ **coinciden** (RN-40).

Consulta `{ country: "España" }` (1 criterio):

- Ambos modos → `{R1}`; `R3` (`SPAIN`) **no** casa ⇒ igualdad exacta (RN-39).

Consulta con **0 criterios**:

- Ambos modos → todos los activos del tipo, **paginados** (A-58).

La equivalencia es de **conjuntos**; el orden moderno es estable
(`updated_at DESC, id ASC`) y no se exige el orden de inserción del legado.

## 4. Ámbito y visibilidad

- `type` (si se envía) restringe a `genomics` o `imaging` (AND).
- Solo datasets `active = true` (S-02, spec `014` FR-016): los retirados nunca
  aparecen.
- Lectura **pública y sin autenticación** (contrato de reemplazo de la spec
  inversa `006`, FR-007/FR-008).

## 5. Paginación

- `page` ≥ 1 (por defecto 1); `pageSize` 1..100 (por defecto 20).
- Orden estable; `total` del mismo filtro; sin duplicados ni huecos entre
  páginas.

## 6. Casos de validación (API)

| Caso | Resultado |
|---|---|
| `type` fuera de `genomics|imaging` | `400` |
| `mode` fuera de `total|partial` | `400` |
| `page < 1` o no entero | `400` |
| `pageSize` fuera de `1..100` | `400` |
| 0 criterios | catálogo activo paginado (A-58) |
| Dataset retirado | no aparece |
| `country=España` frente a `SPAIN` | no casa (RN-39) |
| `total` con 3 criterios sin intersección | 0 resultados (RN-40) |
| `partial` con 3 criterios | unión deduplicada (RN-40) |

## 7. Árbitro

Los tests congelados NO cambian: `02-busqueda-parcial-total` (17) y
`09-formularios-taxonomias` congelan el cliente LEGADO. La equivalencia se
demuestra con tests nuevos en `catalog-api/test/search.test.js` (contraste
R1/R2/R3) y `client-v2` (serialización y UI). Batería base **235/235**.
