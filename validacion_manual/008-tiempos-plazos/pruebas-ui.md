# Pruebas en la UI — S-08 Tiempos y plazos

> Spec de dominio: `specs/008-tiempos-plazos` (inversa) /
> `specs/013-tiempos-plazos` (destino). Doc operativo de la validación de
> la Fase 2; complementa `specs/013-tiempos-plazos/quickstart.md` y el
> acta `specs/013-tiempos-plazos/revision-cumplimiento-constitucional.md`.
> Cada ejecución se anota en §7 y en el índice de
> `validacion_manual/README.md`.

## 1. Entorno

```bash
# 1) Nodo local con RPC para la cartera. Comando canónico en 8545;
#    si reutilizas el nodo 8546 del kit §5, sáltate este paso.
cd blockchain && npx hardhat node --port 8545

# 2) Desplegar el contrato en esa red (imprime la dirección).
#    Para el nodo 8546 puede reutilizarse el contrato fresco de §5.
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

MetaMask: red personalizada con chainId `31337` y símbolo ETH. RPC
`http://127.0.0.1:8545` para el nodo por defecto; si reutilizas el nodo
8546 de §5, usa `http://localhost:8546` (en WSL, `localhost`; no
`127.0.0.1`). Importar las cuentas de la §2 por clave privada.

> Si MetaMask no conecta con el RPC, la UI muestra `missing revert data`
> al leer roles y MetaMask avisa «No se puede conectar a …». Comprueba
> que el RPC de la red activa apunta al nodo que tiene el contrato.

> La previsualización de la cuenta atrás usa la hora de cadena
> (`getTime()`) leída al cargar. Si el nodo ha avanzado su reloj (por
> ejemplo, tras ejecutar el guion on-chain de §5), la previsualización
> sigue mostrando 5 días porque el punto de anclaje es la propia hora de
> cadena. No hay deals reales todavía: llegan en S-03/S-05.

## 2. Cuentas de la demo

Cuentas del mnemónico público de Hardhat («test test … junk»).
**SOLO para demo local — nunca con fondos reales.**

| # | Dirección | Clave privada | Rol esperado |
|---|---|---|---|
| #0 | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` | propietario + admin (RN-01) |
| #1 | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` | comprador |
| #2 | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x8183a4d70becf3ea3c4b28d8fbe0c9de76ec7784a54b8b4c5a0cdd3c0d5c2de8` | comprador |

Para esta fase basta con conectar una cuenta; el rol no altera la
previsualización (la tarjeta se muestra con cualquier sesión conectada).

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

> Observación, no fallo: A-50 queda fuera del alcance de S-08. Si al
> cambiar de cuenta la tarjeta no se reancla, es el comportamiento
> conocido; se resuelve con el ajuste de permisos de arriba.

## 4. Casos de prueba

> Orden recomendado: T1-T2 con una cuenta conectada; T3 recargando; T4
> cambiando de red; T5 es N/A manual (Vitest); T6 revisando textos.

- [X] **T1 — sesión conectada: aparece la tarjeta.** Con la app abierta y
      MetaMask en `31337` con la cuenta #1
      (`0x70997970C51812dc3A010C7d01b50e0d17dc79C8`) → `Profile` muestra
      «Connected as …» y la tarjeta **Custody countdown** con el texto
      «5-day period (preview; deal views arrive in S-03/S-05).».
- [X] **T2 — A-16: la cuenta atrás está viva.** En la tarjeta, anotar el
      valor inicial (≈ `5d 0h 0m 0s`; puede aparecer `4d 23h 59m 59s` si
      el montaje llega una fracción de segundo tarde). Esperar 10 s: el
      contador debe haber bajado ~10 s (≈ `4d 23h 59m 50s`), sin
      congelarse y **sin mostrar números negativos**.
- [X] **T3 — anclaje a la hora de cadena.** Recargar la página con la
      misma cuenta → la tarjeta vuelve a ≈ `5d 0h 0m 0s`. Es una
      previsualización anclada a `getTime()`, no una custodia real.
- [X] **T4 — red incorrecta: sin cuenta atrás.** Cambiar MetaMask a otra
      red **y recargar** (la sesión lee la red al cargar; no escucha
      `chainChanged`, A-50) → aparece el banner de red incorrecta y la
      tarjeta **no** se muestra; volver a `31337` **y recargar** →
      desaparece el banner y reaparece la tarjeta. En la ejecución del
      2026-12-05 el cambio de red de MetaMask no se reflejó en
      `window.ethereum` (seguía en `0x7a69`); se validó la misma rama con
      el centinela `VITE_CHAIN_ID=999999` (banner «connected to chain
      31337, but … expects 999999», sin tarjeta) y se restauró `31337`.
- [ ] **T5 — N/A en UI: estados vacío y vencido.** La previsualización
      ancla `checkpoint` a la hora de cadena (nunca 0), así que «No
      custody» no es alcanzable; «Withdrawal available» solo llegaría tras
      dejar la pestaña abierta 5 días. Ambos **no se validan a mano en
      esta fase** y quedan cubiertos por Vitest:
      `client-v2/src/hooks/useWithdrawalCountdown.test.tsx` y
      `client-v2/src/components/timing/WithdrawalCountdown.test.tsx`
      (checkpoint 0 → «No custody»; frontera inclusiva → «Withdrawal
      available»).
- [X] **T6 — idioma de la UI.** Los textos nuevos están en inglés:
      «Custody countdown», «5-day period (preview; …)», «Connected as …»,
      «Loading…», «No custody», «Withdrawal available».

Criterio de cierre: T1-T4 y T6 marcados; T5 justificado como N/A manual
con Vitest en verde; batería de caracterización 235/235 (`npm test` en la
raíz) y Vitest 29/29 (`npm test` en `client-v2/`).

## 5. Validación on-chain automatizada

El guion `onchain-validation.cjs` (esta carpeta) despliega un contrato
FRESCO en el nodo indicado —no toca el de la demo— y controla los
timestamps de bloque con `evm_setNextBlockTimestamp` para probar la
frontera en el segundo exacto sin esperar 5 días.

```bash
# 1) Compilar para que el artefacto coincida con el contrato
cd blockchain && npm run compile

# 2) Nodo aparte para no avanzar el reloj del nodo de la UI (terminal 1)
npx hardhat node --port 8546

# 3) En otra terminal, desde la raíz del repositorio:
node validacion_manual/008-tiempos-plazos/onchain-validation.cjs http://127.0.0.1:8546
```

**Esperado**: `S-08 smoke finished: 8 passed, 0 failed.`

Chequeos:

| # | Chequeo | Esperado |
|---|---|---|
| 1 | `getWithdrawalPeriod()` | `432000` (5 días) |
| 2 | Puerta 1: `allowWithdrawal` + retiro inmediato | prospera (RN-29 sin cambio) |
| 3 | Retiro a `T_entrega + 431999` | revierte |
| 4 | Retiro a `T_entrega + 432000` | prospera (inclusivo) |
| 5 | Retiro a `T_entrega + 432001` | prospera |
| 6 | Recuperación a `T_compra + 431999` | revierte |
| 7 | Recuperación a `T_compra + 432000` | prospera (inclusivo) |
| 8 | Recuperación a `T_compra + 432001` | prospera |

Notas de entorno:

- Requiere Hardhat Network (`evm_setNextBlockTimestamp`); no vale un RPC
  genérico.
- Los reverts esperados se envían con `gasLimit` fijo para que se minen
  en el timestamp pedido y consuman nonce de forma determinista.
- El guion adelanta el reloj del nodo ~5 días. Por eso se recomienda un
  nodo/puerto aparte (8546) para no alterar la demo de la UI.
- No comprueba importes (95/5, fees, wei huérfanos): eso lo congela el
  árbitro (`c05-retiro`, `c06-recuperacion`). Aquí solo se valida el
  periodo y la frontera inclusiva.

## 6. Referencias

- Especificación de destino: `specs/013-tiempos-plazos/spec.md`
  (FR de plazo, frontera y cuenta atrás; A-16).
- Quickstart y registro automático:
  `specs/013-tiempos-plazos/quickstart.md` (§5 frontera, §7 validación).
- Acta de cierre de Fase 2:
  `specs/013-tiempos-plazos/revision-cumplimiento-constitucional.md`.
- Decisiones y anomalías: P1/P1b (5 días), P11 (frontera inclusiva) en
  `specs/000-reconocimiento/entrevista-negocio.md`; A-16 y A-50 en
  `specs/000-reconocimiento/registro-de-anomalias.md`.
- Plan por fases (S-08, Fase 2):
  `specs/000-reconocimiento/plan-de-modernizacion.md`.

## 7. Registro de validaciones

| Fecha | Quién | Casos | Resultado | Notas |
|---|---|---|---|---|
| 2026-12-05 | Alejandro | T1, T2, T3, T4, T6; T5 N/A; §5 on-chain | OK | Nodo 8546, contrato `0x5FbDB2…`; #1 vendor, #0 admin; T2 observado por el operador (valores no anotados; lógica cubierta por Vitest); T3 reinicia a 5d; T4 con centinela `999999` (restaurado a `31337`). MetaMask seguía reportando `0x7a69` aunque su UI mostrara Polygon: otra instancia/perfil, no fallo de la app. |
