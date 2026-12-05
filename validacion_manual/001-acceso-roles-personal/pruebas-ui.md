# Pruebas en la UI — S-01 Acceso y roles

> Spec de dominio: `specs/001-acceso-roles-personal` (inversa) /
> `specs/012-acceso-roles-personal` (destino). Doc operativo de la demo
> de la Fase 1; complementa el acta
> `specs/012-acceso-roles-personal/demo-fase-1.md`. Cada ejecución se
> anota en §7 y en el índice de `validacion_manual/README.md`.

## 1. Entorno

```bash
# 1) Nodo local con RPC para la cartera (o reutilizar uno ya levantado)
cd blockchain && npx hardhat node --port 8545

# 2) Desplegar el contrato en esa red (imprime la dirección)
npx hardhat run scripts/deploy.ts --network localhost

# 3) Cliente nuevo con la dirección desplegada (fichero NO versionado,
#    ignorado por client-v2/.gitignore)
cd ../client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_PASO_2>
VITE_CHAIN_ID=31337
EOF
npm run dev        # http://localhost:5173
```

MetaMask: red personalizada `http://127.0.0.1:8545`, chainId `31337`,
símbolo ETH. Importar las cuentas de la §2 por clave privada.

## 2. Cuentas de la demo

Cuentas del mnemónico público de Hardhat («test test … junk»).
**SOLO para demo local — nunca con fondos reales.**

| # | Dirección | Clave privada | Rol esperado |
|---|---|---|---|
| #0 | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` | propietario + admin (RN-01) |
| #1 | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` | comprador |
| #2 | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x8183a4d70becf3ea3c4b28d8fbe0c9de76ec7784a54b8b4c5a0cdd3c0d5c2de8` | comprador |

## 3. Cambio de cuenta durante la prueba (A-50)

La app ancla la sesión a `accounts[0]` y no escucha `accountsChanged`
(A-50 en `specs/000-reconocimiento/registro-de-anomalias.md`); cuenta y
roles solo se leen al cargar la página. Si la primera conexión del sitio
fue con otra cuenta, **recargar no basta**: MetaMask mantiene el permiso
por sitio+cuenta.

Superable sin tocar código:

1. Abrir MetaMask en la pestaña de `localhost:5173`.
2. Indicador de sitio conectado (punto/píldora, arriba a la izquierda del
   popup) o menú ⋮ → «Sitios conectados».
3. Seleccionar `localhost:5173` y desconectar el sitio, o desmarcar las
   cuentas no deseadas dejando solo la que se quiere usar.
4. Recargar la página y conectar con la cuenta activa deseada.

Para volver a la cuenta anterior: repetir el ajuste de permisos y recargar.

## 4. Casos de prueba

> Orden recomendado: T1-T3 (estados de conexión), T4-T9 sobre el mismo
> contrato. T7 necesita que T5 haya aprobado a la cuenta #1 como
> vendedora; T9 cierra dejando el estado limpio.

- [ ] **T1 — A-18.1: permiso rechazado.** Con la app abierta, recargar y
      rechazar el permiso en MetaMask → banner con mensaje claro de
      conexión rechazada; la app navegable en modo lectura.
- [ ] **T2 — A-18.2: sin cartera.** Sin cartera (u otra red sin
      `window.ethereum`) → banner con instrucción de instalación y botón
      `Retry`.
- [ ] **T3 — A-18.3: red incorrecta.** Conectar MetaMask a una red
      distinta (p. ej. Sepolia) → banner de red incorrecta y escritura
      bloqueada; volver a 31337 → banner desaparece.
- [ ] **T4 — FR-010: vista de administración.** Conectar la cuenta #0
      (`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`) → Profile muestra la
      vista de administración (rol deducido en una única lectura).
- [ ] **T5 — US3/P13: flujo comprador→vendedor.**
  1. Conectar la cuenta #1 (`0x70997970C51812dc3A010C7d01b50e0d17dc79C8`)
     (aplicar §3 si procede).
  2. `Request vendor status` → confirmar en MetaMask → solicitud queda
     pendiente.
  3. Repetir → error explícito de solicitud duplicada (P13).
  4. Como #0 (admin): la solicitud aparece UNA vez en el panel.
  5. `Approve` sobre `0x70997970…79C8` → la cuenta #1 pasa a vista de
     vendedora; la entrada pendiente desaparece (sin zombis).
- [ ] **T6 — P13: rechazo por dirección.** Con la cuenta #2
      (`0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`): solicitar; como #0,
      `Reject` → la cuenta #2 vuelve a compradora y la lista queda limpia.
- [ ] **T7 — P24: doble rol prohibido.** Como #0: `Grant admin` sobre la
      cuenta de una vendedora (p. ej. `0x70997970…79C8` tras T5) → la
      operación revierte con error visible. El admin no puede solicitar
      ser vendedor (no hay botón y on-chain revierte).
- [ ] **T8 — RN-02/RN-03: altas y bajas de admin.** `Grant admin` sobre
      `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` → consulta admin
      correcta; alta duplicada → revierte; `Revoke admin` desde un admin
      NO propietario → revierte.
- [ ] **T9 — RN-05: baja sin inventario.** Como #0: `Remove vendor
      status` de `0x70997970…79C8` (vendedora sin inventario) → prospera
      (la operativa de catálogo llega en la Fase 3, S-02).

Criterio de cierre: todos los cuadros marcados y la batería de
caracterización 235/235 (`npm test` en la raíz).

## 5. Validación on-chain automatizada

El guion `onchain-validation.cjs` (esta carpeta) despliega un contrato
FRESCO en el nodo indicado —no toca el de la demo— y ejecuta los 9
chequeos del dominio:

```bash
node validacion_manual/001-acceso-roles-personal/onchain-validation.cjs
# o contra otro nodo:
node validacion_manual/001-acceso-roles-personal/onchain-validation.cjs http://127.0.0.1:8546
```

Chequeos: RN-01 (desplegador nace admin y propietario), FR-005
(solicitud pendiente), P13 ×4 (duplicada revierte; lista sin duplicados;
aprobación y rechazo POR DIRECCIÓN), P24 ×2 (doble rol prohibido),
RN-05 (baja con inventario vacío).

Nota de entorno: ethers v6 lee el nonce con el tag `pending`, que
Hardhat (automine) puede servir obsoleto justo tras minar un bloque
(`NONCE_EXPIRED`, «nonce has already been used»). El guion lo esquiva
llevando el nonce localmente; no afecta a la UI (MetaMask gestiona sus
nonces).

## 6. Referencias

- Especificación de destino: `specs/012-acceso-roles-personal/spec.md`
  (FR-001..FR-013, P13/P24/A-18).
- Acta de la demo de Fase 1:
  `specs/012-acceso-roles-personal/demo-fase-1.md`.
- Anomalía A-50 (cambio de cuenta):
  `specs/000-reconocimiento/registro-de-anomalias.md`.

## 7. Registro de validaciones

| Fecha | Quién | Casos | Resultado | Notas |
|---|---|---|---|---|
| 2026-12-03 | titular | On-chain: 9 chequeos (guion, contratos frescos `0x2279B7…2eBe6` y `0xB7f8BC3…84F5e`) | 9/9 ok | 1.ª ejecución destapó el problema de nonce (§5); corregido con nonce local |
| 2026-12-03 | titular | T5 (pasos 1-2: conexión con #1 y solicitud de vendedora) | ok | Conexión con #1 exigió el ajuste de permisos del sitio (A-50, §3) |
