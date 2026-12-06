# Validación manual — S-03 Compra, custodia y pago

> Spec de dominio: `specs/003-compra-custodia-pago` (inversa) /
> `specs/015-compra-custodia-pago` (destino). Complementa
> `specs/015-compra-custodia-pago/quickstart.md`. Cada ejecución se anota en
> `pruebas-ui.md` y en el índice de `validacion_manual/README.md`.

## Contenido

| Fichero | Qué valida |
|---|---|
| `onchain-validation.cjs` | Contrato: A-04 (propietario verificado), A-33 (fronteras de dinero, custodia = precio, acceso, reloj, unicidad) y A-02/RN-21 (clave pública). |
| `api-validation.cjs` | HTTP + PostgreSQL: el detalle por id devuelve `owner`, `priceWei` entero y `active`, que es lo que la compra contrasta antes de firmar (A-04). |
| `pruebas-ui.md` | UI nueva: T1-T7 con cuentas de demo. |

## Prerrequisitos

```bash
# Árbitro en verde antes de empezar
npm test                      # 235/235 (A-04 citada en c03 y master)

# Contrato compilado (artefacto que usan los scripts)
cd blockchain && npm run compile

# Índice PostgreSQL (solo api-validation.cjs)
cd .. && docker compose up -d postgres

# Dependencias del servicio de índice
cd catalog-api && npm install
```

`onchain-validation.cjs` despliega un contrato FRESCO y no toca el de la
demo. Usa un nodo aparte (por ejemplo 8546) porque controla el reloj de
bloque.

## Ejecución

```bash
# 1) Contrato (Hardhat Network local, chain 31337)
cd blockchain && npx hardhat node --port 8546
# en otra terminal:
node validacion_manual/015-compra-custodia-pago/onchain-validation.cjs \
  http://127.0.0.1:8546

# 2) API + índice (PostgreSQL)
DATABASE_URL=postgres://demo:demo@127.0.0.1:5432/indice \
  node validacion_manual/015-compra-custodia-pago/api-validation.cjs
```

Para la UI, sigue `pruebas-ui.md` §1 (nodo, despliegue, `.env.local`, API
migrada y `npm run dev`).

## Resultado esperado

- `onchain-validation.cjs`: todas las comprobaciones `ok`, sin `FAIL`.
- `api-validation.cjs`: todas `ok`, sin `FAIL` (crea y elimina su propio
  esquema `purchase_validation_*`).
- UI: T1-T7 según `pruebas-ui.md`.

## Resultados registrados

| Fecha | Ejecutor | Validación | Resultado |
|---|---|---|---|
| 2026-12-05 | agente (opencode) | `onchain-validation.cjs` contra nodo Hardhat temporal 8547 | 13/13 ok |
| 2026-12-05 | agente (opencode) | `api-validation.cjs` contra PostgreSQL 16 (stack Compose) | 5/5 ok |
| 2026-12-06 | agente (opencode) | T2 `onchain-validation.cjs` (RN-14/RN-17) contra nodo temporal 8547 | ok: 13/13 (menor revierte, exacto prospera, mayor devuelve sobrante, custodia = precio) |
| 2026-12-06 | usuario | UI T1 (compra activa) | ok |
| 2026-12-06 | usuario | UI T3-T5 (propietario erróneo / retirado / índice desincronizado) | ok; evidencia en `pruebas-ui.md` §7 |
| 2026-12-06 | usuario + agente | UI T6-T7 (clave en ambos caminos / unicidad) | ok; verificado on-chain (A con clave, B sin clave, #3 recompra revertida) |

## Notas

- Sin fondos reales: claves del mnemónico público de Hardhat.
- Si PostgreSQL no está arriba, `api-validation.cjs` falla al conectar; no
  hay datos que limpiar porque el esquema no llega a crearse.
- Los scripts no tocan `secret.js`, el contrato de la demo ni el cliente
  legado.
