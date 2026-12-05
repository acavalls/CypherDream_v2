# Validación manual — S-02 Catálogo: publicación, precio y baja

> Spec de dominio: `specs/002-catalogo` (inversa) /
> `specs/014-catalogo-publicacion-precio` (destino). Complementa
> `specs/014-catalogo-publicacion-precio/quickstart.md`. Cada ejecución se
> anota en `pruebas-ui.md` §7 y en el índice de `validacion_manual/README.md`.

## Contenido

| Fichero | Qué valida |
|---|---|
| `onchain-validation.cjs` | Contrato: P8 (unicidad/permanencia), P10 (baja con compras), P6/A-03 (retirado no comprable), republicación e historial. |
| `api-validation.cjs` | HTTP + PostgreSQL: health, publicar, leer, idempotencia, orden, índice caído/reintento, firma inválida y 404. |
| `pruebas-ui.md` | UI nueva: T1-T9 con cuentas de demo. |

## Prerrequisitos

```bash
# Árbitro en verde antes de empezar
npm test                      # 235/235

# Contrato compilado (artefacto que usan los scripts)
cd blockchain && npm run compile

# Índice PostgreSQL (solo api-validation.cjs)
cd .. && docker compose up -d postgres

# Dependencias del servicio de índice
cd catalog-api && npm install
```

`onchain-validation.cjs` despliega un contrato FRESCO y no toca el de la
demo. Usa un nodo aparte (por ejemplo 8546) porque salta el reloj 5 días para
la recuperación de una compra.

## Ejecución

```bash
# 1) Contrato (Hardhat Network local, chain 31337)
cd blockchain && npx hardhat node --port 8546
# en otra terminal:
node ../validacion_manual/014-catalogo-publicacion-precio/onchain-validation.cjs \
  http://127.0.0.1:8546

# 2) API + índice (PostgreSQL)
DATABASE_URL=postgres://demo:demo@127.0.0.1:5432/indice \
  node validacion_manual/014-catalogo-publicacion-precio/api-validation.cjs
```

Para la UI, sigue `pruebas-ui.md` §1 (nodo, despliegue, `.env.local`, API
migrada y `npm run dev`).

## Resultado esperado

- `onchain-validation.cjs`: 14/14 `ok`, sin `FAIL`.
- `api-validation.cjs`: 10/10 `ok`, sin `FAIL` (crea y elimina su propio
  esquema `catalog_validation_*`).
- UI: T1-T9 según `pruebas-ui.md`.

## Resultados registrados

| Fecha | Ejecutor | Validación | Resultado |
|---|---|---|---|
| 2026-12-05 | agente (opencode) | `onchain-validation.cjs` contra nodo Hardhat temporal 8547 | 14/14 ok |
| 2026-12-05 | agente (opencode) | `api-validation.cjs` contra PostgreSQL 16 (stack Compose) | 10/10 ok |
| 2026-12-05 | acavalls (manual, MetaMask) | UI T1-T9 (nodo 8546, API 3002) | ok; ver `pruebas-ui.md` §7 y A-51 |

## Notas

- Sin fondos reales: claves del mnemónico público de Hardhat.
- Si PostgreSQL no está arriba, `api-validation.cjs` falla al conectar; no
  hay datos que limpiar porque el esquema no llega a crearse.
- Los scripts no tocan `secret.js`, el contrato de la demo ni el cliente
  legado.
