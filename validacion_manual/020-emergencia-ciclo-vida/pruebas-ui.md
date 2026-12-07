# Pruebas de UI — S-09 Emergencia y ciclo de vida

Referencias: `spec.md`, `quickstart.md` §6 y `contracts/emergency-interface.md`
en `specs/020-emergencia-ciclo-vida/`.

## 1. Entorno

- Cadena Hardhat local (chainId 31337, RPC `http://127.0.0.1:8545`).
- Contrato moderno desplegado (`npm run deploy` en `blockchain/`).
- Cliente `client-v2` en `http://localhost:5173`.
- Cuentas: propietario (deployer, owner) y una cuenta que no es propietario.

## 2. Casos

| # | Acción | Resultado esperado | Cobertura automática |
|---|---|---|---|
| T1 | Con la cuenta propietaria (deployer), abrir `/profile` | Tarjeta "Emergency" visible con estado y botón **Pause** (aunque no sea admin) | `pages/Profile.test.tsx` |
| T2 | Conectar una cuenta que no es propietario y abrir `/profile` | Tarjeta "Emergency" **no** visible | `pages/Profile.test.tsx` |
| T3 | Pulsar **Pause** como propietario | La pausa prospera; aparece el aviso global "Market paused" | `blockchain/test/emergencia.test.ts` + `EmergencyPanel.test.tsx` |
| T4 | Navegar por varias páginas en pausa | El aviso persiste en todas; las lecturas (catálogo, detalle, precios) siguen vivas | `App.test.tsx` + `PausedBanner.test.tsx` |
| T5 | Intentar publicar/comprar/entregar/retirar en pausa | Acciones deshabilitadas o advertidas; ninguna mutación se percibe como éxito | tests de componente + guardas de los hooks |
| T6 | Refrescar sin wallet (solo lectura) en pausa | El aviso global sigue viéndose | `App.test.tsx` (sin wallet) |
| T7 | Pulsar **Unpause** como propietario | El aviso desaparece y las acciones vuelven a estar disponibles | `blockchain/test/emergencia.test.ts` + `EmergencyPanel.test.tsx` |
| T8 | Inspeccionar el ABI del cliente (`marketplace-abi.json`) | `pause`/`paused`/`unpause` presentes; `destroy`/`destroyAndSend` ausentes | `lib/marketplace-abi.test.ts` |
| T9 | Intentar `destroy`/`destroyAndSend` contra el contrato | Revierte: los selectores no existen; el balance permanece | `blockchain/test/emergencia.test.ts` |
| T10 | Si falla la lectura de `paused()` (RPC caído) | Estado "unknown": no se afirma que el mercado esté activo y las mutaciones quedan advertidas | `hooks/usePaused.test.tsx` |

## 7. Registro de ejecuciones

| Fecha | Ejecutor | Casos | Resultado |
|---|---|---|---|
| 2026-12-07 | agente (automático) | Automatizada: árbitro 235/235, Hardhat 39/39 (S-09 14/14), cliente 364/364 (1 skipped), `build` limpio; `git diff --check` ok y legado intacto | ok |
| 2026-12-07 | operador (UI) + agente (RPC) | T1–T10 en navegador con MetaMask contra la cadena local (31337). T9 comprobado por RPC: `destroy`/`destroyAndSend` revierten por selector inexistente y el balance no se mueve. T10 simulado con `VITE_RPC_URL` apuntando a un puerto caído (estado `unknown`) y revertido a 8545 | **10/10 ok** |

> Al ejecutar la validación manual, anotar fecha, ejecutor, servicios levantados
> y resultado por caso, y añadir la fila correspondiente en
> `validacion_manual/README.md`.
