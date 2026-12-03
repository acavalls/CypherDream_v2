# Demo de la Fase 1 (S-01) — validación desde la UI

> Fecha: 2026-12-03. Complemento del quickstart de la Fase 0
> (`specs/011-entorno-modernizacion/quickstart.md`) para el dominio
> S-01: qué puede validarse desde el cliente nuevo y cómo. Cubre los
> criterios SC-003/SC-005 de la spec y la demo de fase del plan
> (plan-de-modernizacion.md §5). Los comportamientos SIN CAMBIO
> (RN-01, RN-02/RN-03, RN-05, FR-010) y los CAMBIOS autorizados
> (P13, P24, A-18) están especificados en
> `specs/012-acceso-roles-personal/spec.md`.

## 1. Entorno de demo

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
símbolo ETH. Cuentas de la red de prueba (mnemónico público de Hardhat,
«test test … junk»; SOLO para demo local, nunca con fondos reales):

| Cuenta | Dirección | Rol esperado |
|---|---|---|
| #0 | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | propietario + admin (RN-01) |
| #1 | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | comprador |
| #2 | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | comprador |

## 2. Lo que es DIFERENTE frente al comportamiento congelado

Tres cambios de comportamiento registrados, visibles desde la UI:

| # | Decisión | Antes (inversa, congelado) | Ahora (destino) | Dónde se ve |
|---|---|---|---|---|
| 1 | **A-18** (FR-012/FR-013) | Sin gestión de fallos ni verificación de red (getWeb3.js:8-33) | Tres estados explícitos, modo lectura y bloqueo de escritura en red incorrecta | Banner superior al arrancar |
| 2 | **P13** (FR-005/FR-006/FR-008) | Solicitudes duplicables, resolución por posición, zombis, A-43 | Solicitud única que revierte; aprobación/rechazo POR DIRECCIÓN; lista siempre limpia | Profile (comprador) y AdminPanel (admin) |
| 3 | **P24** (FR-004/FR-007/FR-011) | Doble rol admin+vendedor posible; solo se veía la faceta vendedora (A-41) | Ambas concesiones revierten on-chain; vista única garantizada | AdminPanel y Profile |

Lo que NO cambió (se valida igual que lo congelado): RN-01
(desplegador nace propietario+admin), RN-02/RN-03 (altas/bajas de
admin), RN-05 (baja con inventario vacío) y la deducción del rol en
una única lectura (FR-010).

Nota: no existe comparación en vivo contra el cliente legado — su ABI
queda incompatible con el despliegue nuevo (acta de la fase,
observación 2). La referencia del «antes» es la spec inversa
(`specs/001-acceso-roles-personal/spec.md`).

## 3. Validación automática on-chain (2026-12-03)

Verificada contra el nodo local (puerto 8545, y repetida en un nodo
aislado del 8546 para descartar interferencias). Resultado: **9/9**.
El guion quedó conservado como
`validacion_manual/001-acceso-roles-personal/onchain-validation.cjs`
(despliegue fresco + los 9 chequeos).

| # | Chequeo | Resultado |
|---|---|---|
| 1 | RN-01: el desplegador nace admin y propietario | ok |
| 2 | FR-005: la solicitud de vendedor queda pendiente | ok |
| 3 | P13: la solicitud duplicada REVIERTE | ok |
| 4 | P13: la lista de pendientes contiene la cuenta UNA sola vez | ok |
| 5 | P13: la aprobación opera POR DIRECCIÓN y la entrada desaparece (sin zombis) | ok |
| 6 | P24: conceder admin a un vendedor REVIERTE | ok |
| 7 | P24: un admin que solicita ser vendedor provoca REVERSIÓN | ok |
| 8 | P13: el rechazo opera POR DIRECCIÓN y la cuenta vuelve a compradora | ok |
| 9 | RN-05: la baja de vendedor con inventario vacío prospera | ok |

Observaciones de entorno registradas (no afectan al contrato ni a la
UI, se documentan para futuras demos):

- En este nodo las transacciones REVERTIDAS no se minan: no consumen
  nonce (comprobado con los nonces de las cuentas tras cada secuencia).
- Los guiones con firmante local (HDNodeWallet) pueden chocar con
  `NONCE_EXPIRED` («nonce has already been used») al enviar dos
  transacciones seguidas: ethers lee el nonce con el tag `pending`, que
  Hardhat (automine) puede servir obsoleto justo tras minar un bloque
  (repro 2026-12-03: 8/9 con el 9.º envío rechazado, nonce esperado 11
  frente a 10 enviado). Se esquiva llevando el nonce localmente, como
  hace el guion conservado. **No afecta a la UI**: el navegador firma
  con la cartera (MetaMask), que gestiona sus nonces.

## 4. Checklist manual con MetaMask (en ejecución desde el 2026-12-03)

Con el entorno del §1 levantado. La versión operativa de este checklist,
con registro de ejecuciones, vive en
`validacion_manual/001-acceso-roles-personal/pruebas-ui.md`.

> **Cambio de cuenta durante la demo (A-50)**: la app ancla la sesión a
> `accounts[0]` y no escucha `accountsChanged`; si la primera conexión
> fue con otra cuenta, recargar no basta. Superable: MetaMask → sitios
> conectados → `localhost:5173` → desconectar el sitio (o dejar marcada
> solo la cuenta deseada) → recargar. Registrado como A-50 en
> `specs/000-reconocimiento/registro-de-anomalias.md`.

- [ ] **A-18.1** Con la app abierta y conectada, rechazar el permiso en
      MetaMask (recargar la página y rechazar) → banner con mensaje
      claro de conexión rechazada; la app navegable en modo lectura.
- [ ] **A-18.2** Sin cartera (u otra red sin `window.ethereum`) → banner
      con instrucción de instalación y botón `Retry`.
- [ ] **A-18.3** Conectar MetaMask a una red distinta (p. ej. la de
      Sepolia) → banner de red incorrecta y escritura bloqueada; volver
      a 31337 → banner desaparece.
- [ ] **FR-010** Conectar la cuenta #0 → Profile muestra la vista de
      administración (rol deducido en una lectura).
- [ ] **US3/P13** Con la cuenta #1: botón `Request vendor status` →
      solicitud enviada; repetir → error explícito de solicitud
      duplicada (P13). Como admin (#0): la solicitud aparece UNA vez;
      `Approve` → la cuenta #1 pasa a vista de vendedor; `Reject`
      sobre otra solicitud → la cuenta vuelve a compradora y la
      entrada desaparece.
- [ ] **P24** Como admin: intentar `Grant admin` sobre la cuenta de un
      vendedor → la operación revierte con error visible. El admin no
      puede solicitar ser vendedor (no hay botón y on-chain revierte).
- [ ] **RN-02/RN-03** `Grant admin` de una cuenta nueva → consulta
      admin correcta; alta duplicada → revierte; `Revoke admin` desde
      un admin NO propietario → revierte.
- [ ] **RN-05** `Revoke vendor status` de un vendedor sin inventario →
      prospera (la operativa de catálogo llega en la Fase 3, S-02).

Registro de ejecución:

- 2026-12-03 (titular): conexión con la cuenta #1 y flujo de solicitud
  de vendedora verificados en la UI; el cambio de cuenta exigió el
  ajuste de permisos del sitio (A-50). Resto de casos: pendiente.

Criterio de cierre de la demo: todos los cuadros marcados y la batería
de caracterización 235/235 (`npm test` en la raíz).
