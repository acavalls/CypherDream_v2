# Quickstart: Catálogo: publicación, precio y baja (modernizado)

**Feature**: `014-catalogo-publicacion-precio` | **Date**: 2026-12-05

Guía de validación end-to-end. No sustituye a los tests: es el recorrido
manual que demuestra el comportamiento de la spec.

## 1. Prerrequisitos

- Node.js 20+ y npm.
- Docker 26+ con Compose v2 (PostgreSQL).
- Dependencias instaladas en la raíz, `client-v2/` y `blockchain/`.
- El nodo Hardhat local en `http://127.0.0.1:8546` (o el que se use) y
  `VITE_CONTRACT_ADDRESS`/`MARKETPLACE_ADDRESS` apuntando al contrato
  desplegado.
- El cliente nuevo en `http://127.0.0.1:5173`.
- La API en `http://127.0.0.1:3002`.

## 2. Arrancar PostgreSQL

```bash
docker compose up -d postgres
docker compose ps
```

Esperado: `cd2-postgres` en `healthy` y el puerto 5432 escuchando.

Si el daemon no está arrancado, iniciar Docker primero. Los tests de API
se saltan con aviso si no hay PostgreSQL.

## 3. Compilar y desplegar el contrato

```bash
cd blockchain
npm run compile
npm run deploy
```

Anotar la dirección impresa. Exportarla en la shell de trabajo:

```bash
export MARKETPLACE_ADDRESS=0x...   # la dirección del deploy
```

El nodo local debe estar en la misma red (chain 31337) que el cliente.

## 4. Aplicar la migración del índice

```bash
cd catalog-api
npm install
npm run migrate
```

Esperado: tablas `datasets` y `catalog_events` creadas.

## 5. Arrancar la API

```bash
cd catalog-api
MARKETPLACE_ADDRESS="$MARKETPLACE_ADDRESS" \
RPC_URL="http://127.0.0.1:8546" \
DATABASE_URL="postgres://demo:demo@127.0.0.1:5432/indice" \
npm start
```

Esperado: `catalog-api listening on 3002`.

Comprobar:

```bash
curl -s http://127.0.0.1:3002/catalog-api/health
# {"ok":true}
```

## 6. Configurar y arrancar el cliente

En `client-v2/.env.local` (no versionado):

```dotenv
VITE_CONTRACT_ADDRESS=0x...   # la misma que MARKETPLACE_ADDRESS
VITE_CHAIN_ID=31337
```

Arrancar:

```bash
cd client-v2
npm run dev
```

Abrir `http://127.0.0.1:5173` y conectar la wallet (MetaMask) a la red
local 31337.

## 7. Preparar roles

Con la cuenta propietaria/admin del deploy:

1. Pedir el rol de vendedor con la cuenta que vaya a publicar
   (`requestDataOwnerStatus`).
2. Aprobar la solicitud desde el panel de admin (por identidad).
3. Comprobar que la cuenta tiene el rol de vendedor en `Profile`.

Para una segunda cuenta, repetir el proceso y aprobarla; se usará para
probar la colisión de identificadores.

## 8. Escenarios manuales

### T1 — Publicar con precio exacto y metadatos estándar

1. Ir a `/vendor/publish`.
2. Introducir un id de 32 bytes (por ejemplo, `0x` + 64 hex de prueba), un
   precio `0.07` y metadatos de genómica o imagen.
3. Enviar, firmar la transacción y, cuando se pida, firmar el evento de
   metadatos.
4. Comprobar:
   - en la cadena, `getDatasetPrice(id)` = `70000000000000000`;
   - en el índice, `GET /catalog-api/datasets/:id` con `active: true` y
     metadatos estándar;
   - en `/vendor/datasets`, el dataset activo y `Synced`.

### T2 — Precio vacío

1. Repetir T1 con el precio vacío.
2. Esperado: error de validación, sin transacción ni entrada en el índice
   (A-42). El precio `0` explícito sí debe publicar (P9).

### T3 — Colisión global

1. Con el vendedor A, publicar un id.
2. Con el vendedor B, intentar publicar el mismo id.
3. Esperado: la transacción de B revierte; el precio de A no cambia (P8).

### T4 — Cambio de precio con custodia

1. Comprar el dataset (S-03 aún no tiene UI; usar el script de validación
   o la consola del contrato).
2. Cambiar el precio desde `/vendor/datasets`.
3. Esperado: el cambio prospera; la custodia conserva el precio de compra
   (RN-10). El índice converge al nuevo precio.

### T5 — Baja sin compras en curso

1. Con un dataset sin compras en curso, pulsar `Remove`.
2. Esperado: la baja prospera; el dataset desaparece de `/vendor/datasets`
   como activo y aparece como `Retired`; en el índice `active: false`.
3. Con una compra en curso, la baja revierte (P10).

### T6 — Compra de un dataset retirado

1. Tras T5, intentar comprar el id retirado (script o consola).
2. Esperado: la compra revierte; no se crea operación fantasma; el
   comprador conserva su saldo salvo el gas (P6/A-03).

### T7 — Republicación

1. Con el vendedor A, pulsar `Republish` sobre el id retirado, fijar nuevo
   precio y metadatos.
2. Esperado: el dataset vuelve a estar activo y visible (decisión
   2026-12-05).
3. Con el vendedor B, intentar registrar el mismo id: revierte (P8).

### T8 — Índice caído y outbox

1. Parar la API (`Ctrl+C`).
2. Publicar o cambiar un precio.
3. Esperado: la cadena queda actualizada; `/vendor/datasets` muestra
   `Pending index`; no se pierde el evento.
4. Volver a arrancar la API.
5. Esperado: el outbox sincroniza automáticamente una sola vez;
   `Synced`; `catalog_events` no duplica la clave de idempotencia.

### T9 — Role gating

1. Con una cuenta sin rol de vendedor, abrir `/vendor/publish` y
   `/vendor/datasets`.
2. Esperado: no se ofrece el formulario/lista; la cadena revierte cualquier
   intento directo.

## 9. Tests automáticos

```bash
# Árbitro congelado (raíz)
npm test

# Contrato nuevo (Hardhat)
cd blockchain && npm test

# Cliente nuevo (Vitest)
cd client-v2 && npm test

# API (node --test; requiere PostgreSQL)
cd catalog-api && npm test

# Tipos del cliente
cd client-v2 && npx tsc -b
```

Esperado: la batería base sigue en verde con las modificaciones autorizadas
de `c02`/master; los tests nuevos de contrato, cliente y API pasan; el
legado no cambia.

## 10. Parar el entorno

```bash
docker compose stop postgres
```

Parar también la API, el nodo Hardhat y Vite si se arrancaron en primer
plano. No borrar volúmenes salvo que se quiera reiniciar el índice.

## 11. Limitaciones conocidas

- El outbox vive en `localStorage`: si se borran los datos del sitio, se
  pierden los pendientes. La cadena sigue siendo la verdad; el vendedor
  puede republicar o actualizar para regenerar el evento.
- La firma de metadatos añade un segundo prompt de wallet.
- Los tests de API se saltan si PostgreSQL no está disponible.
- La compra/custodia completas son S-03; para T4/T6 se usa el script de
  validación o la consola del contrato.
