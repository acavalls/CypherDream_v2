# Pruebas en la UI — S-02 Catálogo: publicación, precio y baja

> Spec de dominio: `specs/002-catalogo` (inversa) /
> `specs/014-catalogo-publicacion-precio` (destino). Doc operativo de la
> validación de la Fase 3; complementa
> `specs/014-catalogo-publicacion-precio/quickstart.md`. Cada ejecución se
> anota en §7 y en el índice de `validacion_manual/README.md`.

## 1. Entorno

```bash
# 1) PostgreSQL del índice
docker compose up -d postgres

# 2) Nodo Hardhat con RPC (8546 para no chocar con otras demos)
cd blockchain && npx hardhat node --port 8546

# 3) Desplegar el contrato (otra terminal)
cd blockchain && npx hardhat run scripts/deploy.ts --network localhost

# 4) Migrar el índice y arrancar la API
cd ../catalog-api && npm install && npm run migrate
DATABASE_URL=postgres://demo:demo@127.0.0.1:5432/indice \
RPC_URL=http://127.0.0.1:8546 \
MARKETPLACE_ADDRESS=0x<DIRECCIÓN_DEL_PASO_3> \
npm start

# 5) Cliente nuevo
cd ../client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_PASO_3>
VITE_CHAIN_ID=31337
EOF
npm run dev        # http://localhost:5173
```

MetaMask: red personalizada chainId `31337`, RPC `http://localhost:8546`
(en WSL, `localhost`; no `127.0.0.1`). Importar las cuentas de §2 por clave
privada.

> Si el índice no está arriba, la UI sigue operando on-chain y muestra
> `Pending index`; la cadena es la fuente de verdad.

## 2. Cuentas de la demo

Mnemónico público de Hardhat («test test … junk»). **SOLO para demo local —
nunca con fondos reales.**

| # | Dirección | Clave privada | Rol esperado |
|---|---|---|---|
| #0 | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` | propietario + admin |
| #1 | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` | vendedor A |
| #2 | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` | vendedor B |
| #3 | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | `0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6` | comprador |

## 3. Preparación

1. Conectar con #0 y abrir **Profile**.
2. En el panel de administración, solicitar/otorgar estado de vendedor a #1 y
   #2 (ambos deben aparecer como *vendor* al reconectar con su cuenta).

Identificador de prueba (32 bytes, no todo ceros):

```text
0x1111111111111111111111111111111111111111111111111111111111111111
```

Usar otros ids distintos para cada caso.

## 4. Casos

### T1 — Publicar con precio exacto y metadatos estándar

1. Conectar #1 (vendor) y abrir **Publish dataset**.
2. Introducir el identificador de §3, precio `0.07`, tipo *Genomics*, formato
   `VCF`, sexo `Female`.
3. Enviar y confirmar en la cartera; firmar el evento cuando la cartera lo
   pida (segunda firma EIP-191).
4. Ir a **My datasets**.

Esperado: precio `0.07 ETH` (70000000000000000 wei), estado *Active*, badge
`Synced`; el dataset aparece en la lista tras la confirmación.

### T2 — Precio vacío, 19 decimales e id inválido (A-23/A-42)

1. En **Publish dataset**, dejar el precio vacío y enviar.
2. Probar `0.0000000000000000001` (19 decimales).
3. Probar id `0x1234`.

Esperado: no se envía ninguna transacción; mensajes en inglés:
`Price cannot be empty.`, `Price cannot have more than 18 decimals.`,
`Dataset ID must be 0x followed by 64 hex characters.` El precio `0` sí es
válido (P9).

### T3 — Unicidad global (P8): el segundo vendedor no puede

1. Tras T1, conectar #2 (vendor).
2. En **Publish dataset**, usar el MISMO id de T1 y un precio cualquiera.
3. Enviar.

Esperado: la transacción revierte; la UI muestra el error de revert y el
dataset de #1 no cambia. #2 nunca ve el id en **My datasets**.

### T4 — Cambio de precio con custodia (P2/RN-10)

Requiere una compra en curso sobre un dataset de #1. Como la UI de compra
llega en S-03, crear la compra con el guion/con la consola de Hardhat:

```js
// Con #3 como comprador (value = precio)
await marketplace.purchaseDataset(ID, SELLER_A)
```

1. Conectar #1 y abrir **My datasets**.
2. *Edit price* → `0.5` → *Save*; confirmar y firmar.
3. Comprobar `getDatasetOpenPurchases(ID)` en cadena.

Esperado: el precio cambia a `0.5 ETH`; la compra en custodia conserva el
precio de compra (la liquidación exacta se valida en S-03). Badge `Synced`
tras el índice.

### T5 — Baja solo sin compras en curso (P10)

1. Con un dataset de #1 **sin** compras abiertas, **My datasets** → *Remove*
   → *Confirm removal*; confirmar y firmar.
2. Repetir con un dataset que tenga una compra abierta.

Esperado: sin compras, la baja prospera y el dataset pasa a *Retired* con
precio `0 ETH`. Con compra abierta, la transacción revierte (error de revert
visible) y el dataset sigue *Active*. Para cerrar una compra antes de S-03,
usar la consola: el comprador `allowWithdrawal` y el vendedor
`withdrawTransactionBalance`, o el comprador `recoverTransactionBalance`
tras 5 días.

### T6 — Comprar un dataset retirado (P6/A-03)

Sin UI de compra hasta S-03; validar on-chain (consola o
`onchain-validation.cjs`):

```js
await marketplace.purchaseDataset(RETIRED_ID, SELLER_A, { value: PRICE })
```

Esperado: revierte; no se crea operación fantasma ni historial de compra.

### T7 — Republicación por el primer vendedor (P8)

1. Con #1, tras T5, en **My datasets** pulsar *Republish* sobre el retirado.
2. Introducir precio y metadatos; *Republish dataset*; confirmar y firmar.
3. Intentar de nuevo con #2 sobre el mismo id.

Esperado: #1 reactiva el dataset (`Active`, badge `Synced`, historial sin
duplicados). #2 sigue revirtiendo.

### T8 — Outbox duradero e índice caído (A-06)

1. Parar la API (`Ctrl+C` en `catalog-api`).
2. Con #1, cambiar el precio de un dataset; confirmar y firmar el evento.
3. Observar **My datasets**: badge `Pending index` (o `Needs signature` si se
   rechazó la firma).
4. Volver a arrancar la API y esperar ≤ 10 s (o recargar).

Esperado: el badge pasa a `Synced` sin duplicar eventos; el índice converge.
Descartar la firma deja el dataset on-chain y pendiente, sin pérdida.

### T9 — Acceso por rol

1. Con #3 (comprador) abrir manualmente `/vendor/publish` y
   `/vendor/datasets`.
2. Con #0 (admin) abrir las mismas rutas.

Esperado: ambos ven «Vendor access only. Ask an administrator to approve your
vendor status.» y no pueden publicar; solo #1/#2 (vendor) ven los formularios.

## 5. Estados del índice

| Badge | Significado |
|---|---|
| `Synced` | Fila on-chain e índice coinciden; outbox vacío. |
| `Pending index` | Evento on-chain confirmado; firma/POST/recibo pendiente. |
| `Needs signature` | Falta la firma EIP-191 del evento. |
| `Failed` | Error definitivo (4xx, revert); se puede reintentar. |
| `Not sent` | Borrador sin `txHash`; se puede descartar. |

## 6. Limitaciones conocidas

- La sesión ancla `accounts[0]` y no escucha `accountsChanged` (A-50); para
  cambiar de cuenta, ajustar los permisos del sitio en la cartera y recargar.
- El outbox vive en `localStorage` (`cypherdream.catalog.outbox.v1`); borrar
  los datos del sitio lo pierde. La cadena sigue siendo la verdad.
- La compra, la entrega y la liquidación de custodias llegan en S-03/S-05;
  T4/T5/T6 usan la consola o los scripts para crear/cerrar compras.

## 7. Registro de ejecuciones

| Fecha | Ejecutor | Alcance | Resultado |
|---|---|---|---|
| 2026-12-05 | acavalls (manual, MetaMask) | T1-T9 | OK; T6 validado on-chain; A-51 (badge `Failed` del outbox) registrado |
