# Validación manual — S-04 Cobro, comisiones y cierre

> Spec de dominio: `specs/004-cobro-comisiones-deals` (inversa) /
> `specs/016-cobro-comisiones-cierre` (destino). Complementa
> `specs/016-cobro-comisiones-cierre/quickstart.md`. Cada ejecución se anota
> en `pruebas-ui.md` y en el índice de `validacion_manual/README.md`.

## Contenido

| Fichero | Qué valida |
|---|---|
| `onchain-validation.cjs` | Contrato: A-10 (reparto 99/19/20/21/1/101 wei sin huérfanos), A-44 (`getFees` vs `getBalance`), A-45 (flag del comprador tras puerta 2), dos puertas con frontera inclusiva (S-08), cierre irreversible (RN-32), `ownerWithdrawal` idempotente (RN-33) y recuperación al 100 % sin comisión (RN-31). |
| `seed-ui.cjs` | Siembra sobre un contrato YA desplegado las deals que la UI necesita (autorizada, en espera, rechazada y pendiente), porque la entrega/rechazo como flujo es S-05. `--advance` avanza el reloj 5 días para la puerta 2; `--exact` siembra 8.2 y 2.05 ETH para T6. |
| `pruebas-ui.md` | UI nueva: vista de vendedor (cobro por dos puertas) y panel de comisiones del propietario (T1-T6). |

## Prerrequisitos

```bash
# Árbitro en verde antes de empezar
npm test                      # 235/235 (A-10/A-44/A-45 citadas)

# Contrato compilado (artefacto que usa el script)
cd blockchain && npm run compile

# Dependencias del cliente (para la UI)
cd ../client-v2 && npm install
```

`onchain-validation.cjs` despliega un contrato FRESCO y no toca el de la
demo. Usa un nodo aparte (por ejemplo 8546) porque controla el reloj de
bloque y necesita Hardhat Network.

## Ejecución

```bash
# Contrato (Hardhat Network local, chain 31337)
cd blockchain && npx hardhat node --port 8546
# en otra terminal:
node validacion_manual/016-cobro-comisiones-cierre/onchain-validation.cjs \
  http://127.0.0.1:8546
```

Para la UI, sigue `pruebas-ui.md` §1 (nodo, despliegue, `.env.local`, API
migrada y `npm run dev`).

## Resultado esperado

- `onchain-validation.cjs`: todas las comprobaciones `ok`, sin `FAIL`.
- UI: T1-T6 según `pruebas-ui.md`.

## Resultados registrados

| Fecha | Ejecutor | Validación | Resultado |
|---|---|---|---|
| 2026-12-06 | agente (opencode) | `onchain-validation.cjs` contra nodo Hardhat temporal 8547 | 48/48 ok (A-10/A-44/A-45, dos puertas, cierre, fees, recuperación) |
| 2026-12-06 | usuario + agente | UI T1-T6 (MetaMask, nodo 8545) | ok; estados, cobros, fees e importes verificados on-chain por el agente |

## Notas

- Sin fondos reales: claves del mnemónico público de Hardhat.
- La entrega real de la clave y el flujo de rechazo/recuperación completo
  son S-05; aquí se usan sus efectos y datos sembrados on-chain.
- Los scripts no tocan `secret.js`, el contrato de la demo ni el cliente
  legado.
