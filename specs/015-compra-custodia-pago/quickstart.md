# Quickstart: Compra, custodia y pago (modernizado)

**Feature**: `015-compra-custodia-pago` | **Date**: 2026-12-05

Guía de validación end-to-end. No sustituye a los tests: es el recorrido
manual que demuestra el comportamiento de la spec.

## 1. Prerrequisitos

- Node.js 20+ y npm.
- Docker 26+ con Compose v2 (PostgreSQL).
- Dependencias instaladas en la raíz, `client-v2/`, `blockchain/` y
  `catalog-api/`.
- Nodo Hardhat local en `http://127.0.0.1:8546`, contrato S-03 desplegado y
  `VITE_CONTRACT_ADDRESS` / `MARKETPLACE_ADDRESS` apuntando a él.
- Cliente nuevo en `http://127.0.0.1:5173` y API en
  `http://127.0.0.1:3002`.
- S-02 operativo para poder publicar el dataset que se va a comprar.

## 2. Arrancar el entorno

```bash
docker compose up -d postgres
npm run compile   # dentro de blockchain/
npm run deploy    # dentro de blockchain/; anotar la dirección
```

Aplicar la migración y arrancar la API (ver quickstart de S-02):

```bash
cd catalog-api
npm run migrate
MARKETPLACE_ADDRESS="$VITE_CONTRACT_ADDRESS" \
RPC_URL="http://127.0.0.1:8546" \
DATABASE_URL="postgres://demo:demo@127.0.0.1:5432/indice" \
npm start
```

Comprobar `GET http://127.0.0.1:3002/catalog-api/health` → `{ "ok": true }`.

## 3. Preparar un dataset para comprar

Con cuentas de Hardhat (mnemónico público de desarrollo):

1. Cuenta #0: admin/owner.
2. Cuenta #1: aprobar como vendedor y solicitar rol.
3. Cuenta #1: publicar un dataset desde `/vendor/publish` con un precio,
   p. ej. `0.01` ETH, y anotar su identificador.
4. Verificar en `GET /catalog-api/datasets/<id>` que `active` es `true` y
   `price_wei` es `10000000000000000`.

## 4. Comprar desde el cliente nuevo

1. Conectar la wallet con la cuenta compradora (p. ej. #3).
2. Ir a `/marketplace/<id>` (o usar la entrada por identificador del
   Marketplace): se muestran metadatos, propietario y precio.
3. Pulsar *Buy*. MetaMask pide firmar la compra; si la cuenta no tiene clave
   pública registrada, pedirá una segunda firma para registrarla.
4. Esperado:
   - la compra aparece como confirmada;
   - en *Profile → Buyer view* el dataset figura como comprado (pendiente
     de entrega) con su cuenta atrás de recuperación desde el pago;
   - en la cadena, `getDatasetOwner(id)` es el vendedor y la custodia
     registra el precio;
   - `getPublicKey(comprador)` ya no está vacía.

## 5. Comprobar las fronteras de dinero (on-chain)

Ejecutar el kit manual:

```bash
node validacion_manual/015-compra-custodia-pago/onchain-validation.cjs
```

Cubre: importe menor (revierte), exacto (prospera), mayor (devuelve
sobrante), custodia = precio, compra a propietario erróneo (revierte,
A-04), dataset retirado (revierte), acceso y checkpoint, clave pública.

## 6. Comprobar el índice antes de comprar

```bash
node validacion_manual/015-compra-custodia-pago/api-validation.cjs
```

Compara `owner`, `price_wei` y `active` del índice con la cadena; si
divergen, el cliente debe bloquear la compra con «índice desincronizado».

## 7. Pruebas automatizadas

```bash
npm test                              # raíz: árbitro (235 base; cambios A-04 citados)
cd blockchain && npm test             # Hardhat: incluye compra.test.ts
cd client-v2 && npm test              # Vitest: purchase/DatasetDetail/BuyerView
cd catalog-api && npm test            # node --test (sin cambios)
cd client-v2 && npx tsc -b            # tipos
```

## 8. Casos que deben fallar de forma controlada

- Comprar indicando un propietario distinto del registrado → revierte (A-04).
- Comprar un dataset retirado → revierte y la UI no ofrece el botón (P6).
- Índice desincronizado (owner/active/precio) → UI bloquea y avisa.
- Comprador = propietario → botón deshabilitado.
- Wallet desconectada o red incorrecta → modo lectura (A-18).
- Rechazar la segunda firma (clave pública) → la compra es válida; se avisa
  que no habrá entrega hasta recuperar (S-05).

## 9. Límites de esta fase

- No hay búsqueda (S-06); se llega al detalle por identificador.
- No hay retiro/comisiones (S-04) ni entrega/rechazo/recuperación (S-05).
- El índice no se escribe con compras.
