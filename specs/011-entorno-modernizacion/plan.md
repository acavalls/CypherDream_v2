# Plan de implementación: Entorno de modernización (Fase 0)

**Branch**: `011-entorno-modernizacion` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Especificación de la feature en `specs/011-entorno-modernizacion/spec.md`

## Summary

Fase 0 del plan de modernización (`specs/000-reconocimiento/plan-de-modernizacion.md`):
dejar operativo el terreno sobre el que se construirán las Fases 1-9, sin tocar
ningún fichero legacy. Tres entregables:

1. **Entorno de demo con un comando**: `docker-compose.yml` en raíz con
   PostgreSQL (índice), Kubo (nodo IPFS, puerto 5001) y peer de IPFS Cluster
   (9094), con volúmenes persistentes.
2. **Contrato portado**: proyecto Hardhat en `blockchain/` con el Marketplace
   portado a Solidity 0.8 + OpenZeppelin moderno, desplegable en la cadena
   local, y la batería de caracterización del contrato (c01-c07) en verde
   contra el bytecode nuevo (regenerando el golden master on-chain en el
   commit que cite la decisión §3 de `decisiones-de-diseno-stack.md`).
3. **Shell del cliente nuevo**: `client-v2/` con Vite + React + TypeScript +
   Vitest + TanStack Query + Tailwind/shadcn y las cuatro rutas equivalentes
   (Home, Tutorial, Marketplace, Profile), sin lógica de negocio.

## Technical Context

**Language/Version**: TypeScript 5.x sobre Node 20 (v20.12.2, verificado);
Solidity 0.8.x (portado desde 0.4.24, Marketplace.sol:1)

**Primary Dependencies**: Hardhat (toolchain de contrato), OpenZeppelin moderno
(sustituye al zeppelin 0.4 de `installed_contracts/`), Vite, React 18/19,
Vitest, TanStack Query, Tailwind CSS, shadcn/ui. Todas aprobadas en bloque
(decisiones-de-diseno-stack.md §9); versiones exactas se fijan al implementar.

**Storage**: PostgreSQL 16 (índice, con JSONB para metadatos conforme a
estándares) + almacenamiento IPFS (Kubo + Cluster). Solo infraestructura: la
Fase 0 no crea esquemas ni datos de negocio.

**Testing**: la batería de caracterización existente corriendo con el corredor
nativo (`node test/caracterizacion/run.js`, 235 tests) — ES el árbitro
(constitución, Principio II). Vitest se instala en `client-v2/` para sus tests
propios (futuros); la batería congelada NO se migra en esta fase.

**Target Platform**: Docker Compose v2.27.0 (verificado) + desarrollo web
local (navegador).

**Project Type**: multi-proyecto en un repositorio (infra + contrato + web).

**Performance Goals**: N/A (entorno de demo; SC-001: operativo en <5 min
excluida la descarga de imágenes).

**Constraints**: cero modificaciones en legacy (FR-009): `client/`,
`contracts/`, `migrations/`, `server.js`, `secret.js`, `truffle.js`,
`installed_contracts/`. Sin credenciales reales (FR-010). Fase (a) «sin
dinero real» (A-35).

**Scale/Scope**: 3 servicios Docker, 1 proyecto de contrato, 1 esqueleto de
cliente con 4 rutas.

## Constitution Check

*GATE: verificado contra la constitución v2.0.0. Re-chequeo tras el diseño.*

| Principio | Cumplimiento |
|---|---|
| I. Comportamiento sagrado por defecto | ✔ La Fase 0 no cambia comportamiento observable del negocio: añade infraestructura nueva. Los únicos toques a comportamiento congelado (regeneración del golden master por gas) están autorizados por la decisión §3 del stack y se citarán en el commit |
| II. Tests de caracterización como árbitro | ✔ c01-c07 y la batería completa (235) son el criterio de salida; el corredor nativo sigue intacto (FR-011) |
| III. Estrangulamiento, un módulo a la vez | ✔ La Fase 0 es el módulo «entorno», único activo; `client-v2/` y `blockchain/` son nuevos, no reescriben nada |
| IV. Dependencias con justificación y aprobación | ✔ Aprobadas en bloque (decisiones §9); este plan justifica la selección concreta en las micro-decisiones de abajo |
| V. Español | ✔ Todo el contenido nuevo de esta fase está en español |

**Re-chequeo post-diseño**: sin violaciones. Las tres nuevas carpetas
(`blockchain/`, `client-v2/`, `docker-compose.yml`) son adiciones; el árbol
legacy queda intacto (SC-005 verificable con `git diff`).

## Micro-decisiones resueltas (sin research.md)

El negocio aprobó que no hay fase de investigación: las decisiones de stack
están registradas. Solo quedaban tres micro-decisiones de implementación,
resueltas aquí:

| Micro-decisión | Resolución | Justificación |
|---|---|---|
| Hardhat vs Foundry | **Hardhat** | Encaja en el ecosistema Node/TS del proyecto (skills de apoyo); Foundry exigiría toolchain Rust ajeno. No se necesita Anvil: Hardhat Network cubre la demo local |
| ethers vs viem | **Aplazado a S-01** | El shell de la Fase 0 no toca la cadena y el proyecto Hardhat no necesita cliente web3 para compilar/desplegar; se decide en la primera tarea de S-01 |
| Versiones exactas (React, Solidity 0.8.x, OZ, imágenes) | **Se fijan al implementar** | Detalle de implementación, no de diseño; se fijan en `tasks.md`/implementación con las skills como guía |

## Project Structure

### Documentation (this feature)

```text
specs/011-entorno-modernizacion/
├── plan.md              # Este fichero
├── quickstart.md        # Guía de validación de salida de fase
├── checklists/
│   └── requirements.md  # Checklist de calidad de la spec
└── tasks.md             # Siguiente paso (/speckit.tasks)
```

Sin `research.md` (justificado: decisiones ya aprobadas, micro-decisiones
resueltas arriba), sin `data-model.md` ni `contracts/` (justificado: la Fase 0
no tiene entidades de negocio ni interfaces públicas; el contrato portado
mantiene la ABI del existente y sus contratos de comportamiento son los tests
congelados).

### Source Code (repository root)

```text
docker-compose.yml            # PostgreSQL 16 + Kubo (5001) + Cluster (9094)
blockchain/                   # Proyecto Hardhat NUEVO (autocontenido)
├── hardhat.config.ts
├── contracts/
│   └── Marketplace.sol       # Portado 0.8 (no toca contracts/ legacy)
├── scripts/
│   └── deploy.ts             # Despliegue en Hardhat Network
├── test/
│   └── portado/              # Evidencia del checklist de portado (§3)
└── package.json

client-v2/                    # Cliente nuevo (Vite + React + TS)
├── index.html
├── vite.config.ts
├── package.json
└── src/
    ├── main.tsx              # Router con las 4 rutas equivalentes
    ├── App.tsx
    ├── pages/                # Home, Tutorial, Marketplace, Profile (shell)
    └── components/ui/        # Componentes shadcn/ui que se vayan necesitando

client/                       # LEGACY: sin tocar (referencia hasta Fase 10)
contracts/                    # LEGACY: sin tocar
migrations/                   # LEGACY: sin tocar
server.js                     # LEGACY: sin tocar (banco de pruebas, A-21)
test/caracterizacion/         # ÁRBITRO: sin tocar; corre con el corredor nativo
```

**Structure Decision**: tres adiciones independientes en raíz, elegidas y
aprobadas en la conversación de la Fase 0 (2026-12-02): `blockchain/` como
proyecto Hardhat autocontenido (lo estándar del ecosistema; no podía ir en
raíz por colisión con `contracts/`/`migrations/` legacy), `client-v2/` como
gemelo de strangler (renombrado a `client/` en el cutover de la Fase 10), y
`docker-compose.yml` en raíz como punto único de levantamiento del entorno.

## Complexity Tracking

> Sin violaciones constitucionales que justificar. La única desviación
> prevista (regeneración del golden master on-chain por gas del compilador
> nuevo) está autorizada por decisión registrada
> (decisiones-de-diseno-stack.md §3) y se citará en el commit que la ejecute.
