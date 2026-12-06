# Quickstart: Cobro, comisiones y cierre (modernizado)

**Feature**: `016-cobro-comisiones-cierre` | **Date**: 2026-12-06

Guía de validación end-to-end. No sustituye a los tests: es el recorrido
manual que demuestra el comportamiento de la spec.

## 1. Prerrequisitos

- Node.js 20+ y npm.
- Docker 26+ con Compose v2 (PostgreSQL).
- Dependencias instaladas en la raíz, `client-v2/`, `blockchain/` y
  `catalog-api/`.
- Nodo Hardhat local en `http://127.0.0.1:8546`, contrato S-04 desplegado y
  `VITE_CONTRACT_ADDRESS` / `MARKETPLACE_ADDRESS` apuntando a él.
- Cliente nuevo en `http://127.0.0.1:5173`.
- S-02/S-03 operativos para publicar y comprar; la entrega real de la clave
  llega en S-05, así que en S-04 las deals se preparan con datos sembrados
  (el kit `onchain-validation.cjs` lo hace).

## 2. Arrancar el entorno

```bash
docker compose up -d postgres
cd blockchain && npm run compile && npm run deploy   # anotar la dirección
cd ../catalog-api && npm run migrate
DATABASE_URL=postgres://demo:demo@127.0.0.1:5432/indice \
RPC_URL=http://127.0.0.1:8546 \
MARKETPLACE_ADDRESS="$VITE_CONTRACT_ADDRESS" \
npm start
```

Cliente:

```bash
cd client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_DESPLIEGUE>
VITE_CHAIN_ID=31337
EOF
npm run dev
```

## 3. Preparar una deal cobrable

Con las cuentas del mnemónico público de Hardhat (solo demo):

1. Cuenta #0: propietario/admin.
2. Cuenta #1: aprobar como vendedor y publicar un dataset a `0.02` ETH.
3. Cuenta #3: comprar el dataset (S-03).
4. Cuenta #1: entregar la clave (`passwordUpload`) — es el checkpoint del
   plazo de 5 días (S-05 adelanta el flujo, aquí se hace on-chain).

Alternativa reproducible: `onchain-validation.cjs` despliega un contrato
fresco y siembra las deals por las dos puertas.

## 4. Cobrar desde el cliente nuevo (vendedor)

1. Conectar #1 y abrir **Profile → Vendor view**.
2. En **Sales** aparece la deal con su estado:
   - *Awaiting delivery* si aún no hay entrega;
   - *Authorized by buyer* si #3 autorizó (puerta 1);
   - *Withdrawal available* si se cumplió el plazo (puerta 2);
   - *Waiting for the period* con cuenta atrás antes del plazo.
3. Comprobar la vista previa del reparto: «You receive 0.019 ETH ·
   commission 0.001 ETH» (A-10).
4. Pulsar *Collect 0.019 ETH* y confirmar en la cartera.

Esperado: la deal pasa a *Closed*, la custodia queda a 0 y el cobro no se
puede repetir (RN-32).

## 5. Consultar y retirar comisiones (propietario)

1. Conectar #0 y abrir **Profile → Admin**.
2. En **Marketplace commissions** comprobar:
   - *Accumulated commissions* = `getFees()` (solo fees);
   - *Contract balance* = `getBalance()` (custodias abiertas + fees, A-44).
3. Pulsar *Withdraw commissions*.

Esperado: el acumulador pasa a 0; una segunda retirada transfiere 0 sin
revertir (RN-33). Un admin que no sea el propietario no ve el botón.

## 6. Comprobar las fronteras de dinero (on-chain)

```bash
node validacion_manual/016-cobro-comisiones-cierre/onchain-validation.cjs \
  http://127.0.0.1:8546
```

Cubre: reparto 99/19/20/21/1/101 wei sin huérfanos (A-10); `getFees()` vs
`getBalance()` (A-44); flag del comprador tras puerta 2 (A-45); cierre
irreversible; dos puertas con frontera inclusiva; `ownerWithdrawal`
idempotente; recuperación al 100 % sin fees.

## 7. Pruebas automatizadas

```bash
npm test                              # raíz: árbitro 235/235 (cambios A-10 citados)
cd blockchain && npm test             # Hardhat: incluye cobro.test.ts (9 tests S-04)
cd client-v2 && npm test              # Vitest: settlement/hooks/paneles + price
cd catalog-api && npm test            # node --test (sin cambios)
cd client-v2 && npx tsc -b            # tipos
```

## 8. Casos que deben fallar de forma controlada

- Retirar un segundo antes del plazo sin autorización → revierte.
- Repetir el retiro de una deal cerrada → revierte (RN-32).
- Cobrar una deal rechazada → revierte.
- Retirar fees desde una cuenta que no es el propietario → revierte
  (`onlyOwner`).
- Cobrar sin sesión de escritura → la UI no invita a firmar y muestra error.

## 9. Límites de esta fase

- La entrega, el rechazo y la recuperación como flujo completo son S-05; en
  S-04 se usan sus efectos y datos sembrados.
- No hay búsqueda (S-06).
- El índice no se escribe con el cobro.
- El legado `client/` no se toca.
