# Quickstart: Búsqueda e índice de catálogo (S-06)

**Fecha**: 2026-12-06 · **Spec**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md)

Guía de validación de extremo a extremo. Los detalles de contrato y de datos
están en [contracts/catalog-search.openapi.yaml](./contracts/catalog-search.openapi.yaml),
[contracts/search-semantics.md](./contracts/search-semantics.md) y
[data-model.md](./data-model.md); aquí solo se describe cómo ejecutar y qué
esperar.

## 1. Prerrequisitos

- Node.js 20+ y npm.
- Docker (solo para PostgreSQL del índice).
- Dependencias instaladas: `npm install` en la raíz, en `catalog-api/` y en
  `client-v2/` (si no lo están ya).

## 2. Levantar el índice

```bash
# PostgreSQL 16 (ya definido en docker-compose.yml)
docker compose up -d postgres

# Migración del esquema del índice (S-02)
cd catalog-api && npm run migrate

# API del índice en 127.0.0.1:3002
npm start
```

Comprobación rápida:

```bash
curl -s http://127.0.0.1:3002/catalog-api/health   # {"ok":true}
```

> Si PostgreSQL no está disponible, los tests de la API se **saltan** con
> aviso; el resto de la suite sigue siendo válida.

## 3. Sembrar datos de prueba (opcional pero recomendado)

Publica datasets activos con S-02 (kit
`validacion_manual/014-catalogo-publicacion-precio/`) o usa el script/seed del
kit de validación de S-06 para insertar eventos verificados. Necesitas al menos
tres datasets genómicos (contraste R1/R2/R3 de
`contracts/search-semantics.md` §3) y uno de imagen.

> Alternativa sin cadena: el test de API siembra su propio esquema de test; para
> la UI manual conviene tener datasets reales indexados.

## 4. Arrancar el cliente

```bash
cd client-v2 && npm run dev
```

Abre `http://localhost:5173/marketplace`. El proxy `/catalog-api` → `3002` ya
está configurado en `client-v2/vite.config.ts`.

## 5. Escenarios de validación manual

| # | Acción | Resultado esperado |
|---|---|---|
| T1 | Abrir `/marketplace` con el formulario vacío | Primera página del catálogo **activo** del tipo elegido, con total y paginación (A-58) |
| T2 | Buscar 3 criterios en modo **total** (sin casilla) | Solo datasets que cumplen TODOS (puede ser ninguno, RN-40) |
| T3 | Misma entrada en modo **parcial** (casilla) | Unión deduplicada; difiere del total (RN-40) |
| T4 | Buscar 1 criterio en ambos modos | Mismo conjunto (convergencia, RN-40) |
| T5 | Dejar un criterio vacío | No filtra (RN-39) |
| T6 | `country=España` con un registro `SPAIN` | `SPAIN` no casa: igualdad exacta (RN-39) |
| T7 | Avanzar/retroceder páginas | Sin duplicados ni huecos; el total se mantiene |
| T8 | Retirar un dataset (S-02) y volver a buscar | El retirado no aparece |
| T9 | Abrir un resultado | Navega a `/marketplace/:id` (detalle de S-03) |
| T10 | Comprobar la pestaña Red | Una sola petición a `/catalog-api/datasets` por búsqueda/página (A-26/A-28) |
| T11 | Comprobar la UI | Un solo formulario, sin acordeones ni JS no cargado (A-22/A-30) |

## 6. Tests automatizados

```bash
# Árbitro (raíz): debe seguir 235/235
npm test

# API del índice (se salta los de PostgreSQL si no hay base)
cd catalog-api && npm test

# Cliente nuevo (Vitest)
cd client-v2 && npm test

# Typecheck/build del cliente
cd client-v2 && npm run build
```

Resultado esperado:

- Árbitro **235/235** sin cambios en tests congelados ni en el legado.
- API: contraste R1/R2/R3 (total vs parcial), convergencia ≤1, A-58 con 0
  criterios, igualdad sensible a mayúsculas, solo activos, paginación y
  validación `400`.
- Cliente: serialización de la consulta (omite vacíos), formulario único con
  selector de tipo, casilla parcial, resultados/paginación y estados de
  error/vacío.

## 7. Verificación de no regresión del legado

```bash
git diff --stat -- client/ contracts/ installed_contracts/ migrations/ build/ server.js secret.js
git diff --check
```

Esperado: sin cambios en el legado y sin errores de whitespace.

## 8. Criterios de cierre

- `npm test` (raíz) **235/235**.
- `catalog-api` `node --test` en verde (o saltos justificados sin PostgreSQL).
- `client-v2` Vitest en verde y `npm run build` (tsc + vite) limpio.
- Escenarios T1–T11 verificados y anotados en
  `validacion_manual/019-busqueda-indice-catalogo/`.
