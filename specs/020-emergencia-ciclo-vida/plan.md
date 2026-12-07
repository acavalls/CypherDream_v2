# Implementation Plan: Emergencia y ciclo de vida (modernizado)

**Branch**: `020-emergencia-ciclo-vida` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/020-emergencia-ciclo-vida/spec.md`

## Summary

S-09 aterriza dos decisiones de negocio ratificadas (acta 2026-11-18):
**P11** conserva el interruptor de emergencia (pausa total de mutaciones con
lecturas vivas, reversible) y **P12** retira la capacidad irreversible de
destruir el contrato (`destroy`/`destroyAndSend`). En el contrato portado
`blockchain/contracts/Marketplace.sol` se elimina la herencia `Destructible` y
sus funciones; `pause`/`unpause`/`paused` (OpenZeppelin 5) se conservan. En el
cliente nuevo `client-v2/` se añade un aviso global de pausa (también en solo
lectura, leyendo `paused()` con proveedor público), se deshabilitan/advierten
las acciones de mutación mientras dure y se ofrece al propietario una tarjeta
"Emergency" en `/profile` (visibilidad por identidad `owner()`, no por rol
admin). La retirada cambia el bytecode del contrato: se actualizan los 3 casos
de destrucción de `c07-emergencia` (sustituidos por pruebas de retirada, c07
sigue con 8) y se **regenera el golden master on-chain** con P12 citada. Sin
dependencias nuevas.

## Technical Context

**Language/Version**: Solidity `^0.8.24` (Hardhat 2.22.19, `evmVersion`
`constantinople`); TypeScript 5.5 + React 19 + Vite 5 en `client-v2/`; Node.js 20.

**Primary Dependencies**: OpenZeppelin Contracts 5 (`Ownable`, `Pausable`),
`ethers` 6, TanStack Query 5, `react-router-dom` 6, Vitest 2. **Sin dependencias
nuevas** (Principio IV): se reutiliza todo lo aprobado.

**Storage**: No aplica almacenamiento nuevo. El estado de pausa y el propietario
viven en el contrato; el catálogo/índice (`catalog-api/`) no se toca.

**Testing**:
- Árbitro inmutable: `node test/caracterizacion/run.js` (raíz), **235 tests**.
  El harness despliega el artefacto portado
  (`blockchain/artifacts/.../Marketplace.json`), por lo que hay que recompilar
  antes de correrlo.
- Contrato: `npm test` en `blockchain/` (Hardhat, TS). Se añade
  `blockchain/test/emergencia.test.ts`.
- Cliente: `npm test` en `client-v2/` (Vitest) y `npm run build` (tsc + Vite).

**Target Platform**: Hardhat Network local (chainId 31337) y navegador moderno
(lectura vía RPC local por defecto).

**Project Type**: Monorepo web + contrato inteligente (strangler; varios
subproyectos).

**Performance Goals**: El aviso de pausa añade una lectura de estado por carga y
una relectura periódica ligera; no afecta a las lecturas del catálogo.

**Constraints**: Solo el propietario pausa/reanuda (`onlyOwner`); en pausa toda
mutación revierte y la custodia no se mueve (RN-50); sin `destroy` ni drenaje
(P12); el legado (`contracts/`, `client/`, `server.js`, etc.) no se toca salvo
los tests de `c07` y el master on-chain que P12 autoriza.

**Scale/Scope**: Un contrato, una nueva tarjeta de administración y un aviso
global; ~8 superficies de mutación del cliente nuevo.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumplimiento |
|---|---|
| I. Comportamiento sagrado | Los dos cambios observables (retirar destrucción; mostrar pausa y deshabilitar mutaciones) están amparados por **P11/P12** (acta 2026-11-18, A-34) y por el tratamiento de A-47 + Fase 9 del plan. El resto se preserva (RN-50). |
| II. Tests de caracterización | `c07-emergencia` se actualiza **solo** en los 3 casos de destrucción (sustituidos por pruebas de retirada, sigue en 8) y se **regenera el master on-chain** citando P12 en el commit; ningún otro test congelado cambia. Total del árbitro **235**. |
| III. Estrangulamiento | Solo S-09: contrato portado (`blockchain/`), cliente nuevo (`client-v2/`) y sus tests. Legado intocable. |
| IV. Dependencias | **Ninguna nueva**. Proveedor de lectura con `ethers.JsonRpcProvider` ya disponible. |
| V. Idiomas | Código y textos de UI en inglés (`Pause`, `Unpause`, `Market paused`, `Emergency`); documentación y commits en español. |

**Resultado del gate**: PASS. No hay violaciones que justificar en Complexity
Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/020-emergencia-ciclo-vida/
├── plan.md                       # este fichero
├── research.md                   # Fase 0
├── data-model.md                 # Fase 1
├── quickstart.md                 # Fase 1
├── contracts/
│   └── emergency-interface.md    # contrato del dominio (ABI/invariantes)
├── checklists/requirements.md
├── spec.md
└── tasks.md                      # lo crea /speckit.tasks
```

### Source Code (repository root)

```text
blockchain/
├── contracts/
│   ├── Marketplace.sol           # quitar herencia Destructible; conservar pause/unpause/paused
│   └── Destructible.sol          # se retira (sin usos tras el cambio)
├── test/
│   └── emergencia.test.ts        # NUEVO: pausa (RN-50) y retirada de destroy (P12)
└── artifacts/                    # se regenera con `npm run compile`

client-v2/src/
├── lib/
│   ├── contract.ts               # + proveedor de solo lectura
│   ├── read-provider.ts          # NUEVO: JsonRpcProvider(VITE_RPC_URL ?? local)
│   └── marketplace-abi.json      # quitar destroy/destroyAndSend
├── hooks/
│   ├── usePaused.tsx             # NUEVO: lee paused() (TanStack Query) + PauseProvider
│   ├── useEmergency.ts           # NUEVO: pause/unpause (mutaciones del propietario)
│   └── (mutaciones existentes)   # bloqueo/advertencia si paused
├── components/
│   ├── emergency/
│   │   ├── PausedBanner.tsx      # NUEVO: aviso global
│   │   └── EmergencyPanel.tsx    # NUEVO: tarjeta en /profile (solo owner)
│   └── catalog/...               # deshabilitar/advertir acciones de mutación
├── pages/Profile.tsx             # render de EmergencyPanel por roles.owner
└── App.tsx                       # monta PausedBanner (global)

test/caracterizacion/contrato/
├── c07-emergencia.test.js        # 3 casos de destrucción → pruebas de retirada (c07 = 8)
└── master-contrato/
    ├── escenario.js              # fecha de congelación → 2026-12-07
    ├── master-contrato.json      # REGENERADO con P12
    └── master-contrato.test.js   # fecha esperada actualizada
```

**Structure Decision**: el módulo reutiliza la estructura existente
(contrato portado en `blockchain/`, cliente en `client-v2/`, árbitro en
`test/caracterizacion/`). Se añaden dos componentes de emergencia, tres hooks y
el proveedor de lectura; no se crean subproyectos ni dependencias nuevas.

## Complexity Tracking

> Sin violaciones del Constitution Check; no se requiere justificación.
