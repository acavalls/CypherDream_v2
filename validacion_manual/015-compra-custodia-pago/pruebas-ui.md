# Pruebas en la UI — S-03 Compra, custodia y pago

> Spec de dominio: `specs/003-compra-custodia-pago` (inversa) /
> `specs/015-compra-custodia-pago` (destino). Doc operativo de la validación
> de la Fase 4; complementa `specs/015-compra-custodia-pago/quickstart.md`.
> Cada ejecución se anota en §7 y en el índice de `validacion_manual/README.md`.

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

> Si el índice no está arriba, la compra se bloquea con «This dataset is not
> indexed yet» (A-04); la cadena es la fuente de verdad, pero la compra
> exige coherencia índice↔cadena.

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
2. En el panel de administración, otorgar estado de vendedor a #1 y #2.
3. Conectar #1 y publicar un dataset (ver pruebas de S-02) con precio
   `0.01` ETH; anotar su identificador y comprobar que el índice lo muestra
   (`Active`/`Synced`).
4. Conectar #3 (comprador) para los casos de compra.

Identificador de prueba adicional (32 bytes, no todo ceros):

```text
0x2222222222222222222222222222222222222222222222222222222222222222
```

## 4. Casos

### T1 — Comprar un dataset activo (A-33)

1. Conectar #3 y abrir `/marketplace`, pegar el identificador del dataset de
   §3 y pulsar *Open dataset*.
2. Comprobar en el detalle: metadatos estándar, propietario (#1) y precio.
3. Pulsar *Buy for 0.01 ETH*, confirmar en la cartera y, si aparece, firmar
   el registro de la clave pública.

Esperado: «Purchase confirmed»; en **Profile → Buyer view** el dataset
aparece como *Pending delivery* con la cuenta atrás de recuperación arrancada
en el pago. No hay error ni operación fantasma.

### T2 — Fronteras de importe (RN-14/RN-17)

1. Con un dataset a `0.01` ETH, comprar enviando menos (no es posible desde
   la UI, que fija el precio del índice; se comprueba con
   `onchain-validation.cjs`).
2. Comprobar la custodia on-chain con `getTransactionBalance`: registra el
   PRECIO, no el importe pagado.

Esperado: menor revierte; exacto prospera; mayor devuelve sobrante; custodia
= precio (cubierto por el script on-chain).

### T3 — Propietario erróneo bloqueado (A-04)

1. Abrir el detalle de un dataset y verificar que la UI no permite cambiar el
   propietario: la compra siempre usa el `owner` del índice contrastado con
   la cadena.
2. Provocar una divergencia (p. ej. editar a mano la respuesta del índice o
   usar un dataset recién publicado cuyo índice aún no ha sincronizado).

Esperado: si índice y cadena no coinciden en owner/active/precio, el botón
no está disponible y se muestra el motivo; si se fuerza on-chain, el contrato
revierte (A-04).

### T4 — Dataset retirado (P6/A-03)

1. Con #1, retirar un dataset sin compras en curso.
2. Con #3, abrir su detalle.

Esperado: estado *Retired*, sin botón de compra, mensaje «This dataset is no
longer available». El contrato también revierte.

### T5 — Índice desincronizado (A-04/A-06)

1. Parar la API o dejar un dataset sin indexar.
2. Con #3, abrir el detalle.

Esperado: la compra se bloquea con un aviso claro (no indexado o índice y
cadena discrepan); no se envía ninguna transacción.

### T6 — Clave pública en ambos caminos (A-02/P4)

1. Con #3, comprar un dataset GENOMICS y comprobar `getPublicKey(#3)` no
   vacía.
2. Repetir con una cuenta que aún no tenga clave y un dataset DICOM (misma
   pantalla de compra: en S-03 no hay caminos separados).

Esperado: tras la compra, la clave pública queda registrada una sola vez;
un segundo intento revierte (no rotable). Rechazar la segunda firma deja la
compra válida con aviso de que no habrá entrega hasta recuperar (S-05).

### T7 — Unicidad y recompra (RN-16)

1. Con #3, intentar comprar de nuevo el mismo dataset al mismo vendedor.

Esperado: la compra revierte; la UI muestra el error sin dejar una compra
pendiente. La recompra real tras recuperación se prueba en S-05.

## 5. Estados de la compra

| Estado | Significado |
|---|---|
| Botón disponible | Índice y cadena coinciden; dataset activo; no eres el propietario. |
| «Reading…» | Leyendo índice o cadena. |
| «This dataset is no longer available» | Retirado en la cadena (P6/A-03). |
| «The index and the chain disagree…» | Divergencia owner/active/precio (A-04). |
| «You already own this dataset» | La cuenta conectada es el propietario. |
| «Purchase confirmed» | Compra minada; el dataset aparece en Buyer view. |
| Aviso de clave pública | Compra válida pero sin clave registrada (A-02). |

## 6. Limitaciones conocidas

- Sin buscador (S-06): se llega al detalle por identificador.
- Sin retiro/comisiones (S-04) ni entrega/rechazo/recuperación (S-05).
- La sesión ancla `accounts[0]` y no escucha `accountsChanged` (A-50); para
  cambiar de cuenta, ajustar los permisos del sitio en la cartera y recargar.

## 7. Registro de ejecuciones

| Fecha | Ejecutor | Casos | Resultado |
|---|---|---|---|
| 2026-12-06 | usuario | T1 | ok (compra activa) |
| 2026-12-06 | agente (opencode) | T2 | ok vía `onchain-validation.cjs` (13/13: RN-14 menor/exacto/mayor y RN-17 custodia = precio) |
| 2026-12-06 | usuario | T3 | ok (A-04: compra bloqueada; on-chain revierte sin custodia por script) |
| 2026-12-06 | usuario | T4 | ok (`0x3333…`: `active=false` en cadena e índice; «no longer available», sin botón) |
| 2026-12-06 | usuario | T5 | ok (API parada: compra bloqueada «not indexed», sin tx; API rearrancada) |
| 2026-12-06 | usuario + agente | T6 | ok: cuenta A compró y `getPublicKey(A)`=set; cuenta B compró y rechazó la 2.ª firma (`getPublicKey(B)`="") |
| 2026-12-06 | usuario + agente | T7 | ok: recompra de #3 revirtió; `getBuyerDatasetsCount(#3)=1`, `openPurchases(0x1111)=3` |
