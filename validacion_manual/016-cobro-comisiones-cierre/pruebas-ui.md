# Pruebas en la UI — S-04 Cobro, comisiones y cierre

> Spec de dominio: `specs/004-cobro-comisiones-deals` (inversa) /
> `specs/016-cobro-comisiones-cierre` (destino). Doc operativo de la validación
> de la Fase 5; complementa `specs/016-cobro-comisiones-cierre/quickstart.md`.
> Cada ejecución se anota en §7 y en el índice de `validacion_manual/README.md`.

## 1. Entorno

```bash
# 1) PostgreSQL del índice (solo para publicar comprar con coherencia)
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

# 5) Sembrar las deals de S-04 (contrato ya desplegado)
cd .. && node validacion_manual/016-cobro-comisiones-cierre/seed-ui.cjs \
  http://127.0.0.1:8546 0x<DIRECCIÓN_DEL_PASO_3>

# 6) Cliente nuevo
cd client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_PASO_3>
VITE_CHAIN_ID=31337
EOF
npm run dev        # http://localhost:5173
```

MetaMask: red personalizada chainId `31337`, RPC `http://localhost:8546`
(en WSL, `localhost`; no `127.0.0.1`). Importar las cuentas de §2 por clave
privada.

> La entrega de la clave (`passwordUpload`) y el rechazo (`rejectPassword`)
> pertenecen a S-05: en S-04 se siembran por contrato (o con el guion
> `onchain-validation.cjs` sobre un nodo aparte) para poder ejercitar el
> cobro en la UI.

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

Ejecutar `seed-ui.cjs` (§1 paso 5) con las cuentas del mnemónico público.
Otorga el rol de vendedor a #1 si hace falta y siembra cuatro deals a `0.02`
ETH, imprimiendo sus identificadores:

- **A** entregada y autorizada por #3 → puerta 1 (T1).
- **B** entregada y sin autorizar → puerta 2 en espera (T2).
- **C** entregada y rechazada por #3 → no cobrable (T5).
- **D** comprada y sin entregar → estado *Awaiting delivery*.

Para la puerta 2 "disponible", ejecutar de nuevo con `--advance` (no vuelve
a sembrar): avanza el reloj 5 días y mina un bloque; recargar la UI.

Para T6, ejecutar con `--exact`: siembra dos deals entregadas y autorizadas a
`8.2` y `2.05` ETH para comprobar la conversión/visualización exacta (A-23)
sin depender del flujo de publicación de S-02.

Identificador de prueba adicional (32 bytes, no todo ceros):

```text
0x4444444444444444444444444444444444444444444444444444444444444444
```

## 4. Casos

### T1 — Cobro por la puerta 1 (autorización del comprador, RN-29)

1. Conectar #1 y abrir **Profile → Vendor view**.
2. Localizar la deal **A** sembrada (autorizada) en **Sales**: estado
   *Authorized by buyer*, importe `0.02 ETH`, «You receive 0.019 ETH ·
   commission 0.001 ETH» (A-10).
3. Pulsar *Collect 0.019 ETH* y confirmar en la cartera.

Esperado: la venta pasa a *Closed*; no queda botón; el saldo del vendedor
sube 0.019 ETH (menos gas) y la comisión acumulada sube 0.001 ETH.

### T2 — Cobro por la puerta 2 y frontera inclusiva (RN-29/RN-47)

1. Repetir la preparación sin autorizar la deal.
2. Antes del plazo, **Sales** muestra *Waiting for the period* con cuenta
   atrás; el botón no aparece.
3. Avanzar el reloj del nodo (o esperar en una red de prueba) hasta el
   segundo exacto del plazo.

Esperado: en el segundo exacto el estado pasa a *Withdrawal available* y el
botón aparece (frontera INCLUSIVA); un segundo antes el botón no aparece y,
forzado on-chain, revierte (lo cubre `onchain-validation.cjs`).

### T3 — Comisiones del propietario (A-44/RN-33)

1. Conectar #0 y abrir **Profile → Admin**.
2. En **Marketplace commissions** comprobar:
   - *Accumulated commissions* = `getFees()` (solo fees);
   - *Contract balance* = `getBalance()` (custodias abiertas + fees).
3. Con al menos una custodia abierta, verificar que el balance es mayor que
   las comisiones.
4. Pulsar *Withdraw commissions* y confirmar.

Esperado: el acumulador pasa a 0; la custodia abierta sigue intacta; una
segunda retirada transfiere 0 sin revertir.

### T4 — Cierre irreversible (RN-32)

1. Tras T1, intentar cobrar de nuevo la misma venta (forzando on-chain si la
   UI ya no ofrece botón).

Esperado: la UI no ofrece el botón porque la venta está *Closed*; el
contrato revierte cualquier reintento y la custodia sigue a 0.

### T5 — Deal rechazada no cobrable (RN-31/S-05)

1. Sembrar una deal entregada y rechazada por #3 (`rejectPassword(id)`).
2. Abrir **Profile → Vendor view**.

Esperado: la venta figura como *Rejected*, sin botón de cobro; el vendedor
no cobra y el comprador recupera el 100 % tras el plazo (RN-31). El flujo
completo de rechazo/recuperación es S-05; aquí se valida su efecto en el
cobro.

### T6 — Importe exacto (A-23)

1. Publicar con precio `8.2` y `2.05` ETH (S-02) y comprobar on-chain el
   `price_wei` exacto (`8200000000000000000` y
   `2050000000000000000`).
2. Cobrar una deal y comprobar la vista previa 95/5 y los importes mostrados
   sin desviación de coma flotante.

Esperado: los importes son exactos en publicación, compra y cobro; el legado
conserva su conversión congelada (no se toca).

## 5. Estados de la venta

| Estado | Significado |
|---|---|
| «Awaiting delivery» | Compra sin entrega; no cobrable aún (S-05). |
| «Authorized by buyer» | Puerta 1 disponible: cobro inmediato. |
| «Waiting for the period» | Esperando el plazo de 5 días; cuenta atrás viva. |
| «Withdrawal available» | Plazo cumplido (frontera inclusiva); cobro disponible. |
| «Closed» | Deal cobrada; cierre irreversible. |
| «Rejected» | Deal rechazada; no cobrable. |
| Error de lectura | `role="alert"` con el motivo; sin estado inventado. |
| Error de cobro | `role="alert"` con el error del recibo; refresca la lista. |

## 6. Limitaciones conocidas

- La entrega, el rechazo y la recuperación como flujo completo son S-05; en
  S-04 se siembran on-chain.
- Sin buscador (S-06).
- La sesión ancla `accounts[0]` y no escucha `accountsChanged` (A-50); para
  cambiar de cuenta, ajustar los permisos del sitio en la cartera y recargar.
- El índice no se escribe con el cobro.

## 7. Registro de ejecuciones

| Fecha | Ejecutor | Casos | Resultado |
|---|---|---|---|
| 2026-12-06 | agente (opencode) | T1-T6 (parte on-chain) | ok vía `onchain-validation.cjs` 48/48: A-10 fronteras, A-44 getter, A-45 flag, dos puertas, cierre, fees idempotentes, recuperación 100 % |
| 2026-12-06 | agente (opencode) | Sembrado UI T1-T6 | ok: `seed-ui.cjs` (deals autorizada, en espera, rechazada, pendiente y `--exact` 8.2/2.05); `--advance` para la puerta 2 |
| 2026-12-06 | usuario | T1 cobro puerta 1 | ok: `Authorized by buyer` → `Collect 0.019`; on-chain T1 `withdrawn=true`, custodia 0, fees 0.001 |
| 2026-12-06 | usuario | T2 cobro puerta 2 | ok tras `--advance`: `Withdrawal available` → `Collect 0.019`; T2 `withdrawn=true`, fees 0.002 |
| 2026-12-06 | usuario | T3 comisiones del owner | ok: `0.002 ETH` fees / `0.122 ETH` balance → `Withdraw` → fees 0, balance 0.12 |
| 2026-12-06 | usuario | T4 cierre irreversible | ok: T1 y T2 en `Closed`, sin botón; reintento cubierto on-chain |
| 2026-12-06 | usuario | T5 deal rechazada | ok: `Rejected` y `Awaiting delivery`, sin botón |
| 2026-12-06 | usuario + agente | T6 importe exacto | ok: `8.2 ETH → 7.79 / 0.41`; `2.05 ETH → 1.9475 / 0.1025`; `price_wei` exacto verificado on-chain |
