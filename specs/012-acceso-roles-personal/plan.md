# Plan técnico: Acceso, roles y personal (modernizado) — Fase 1 (S-01)

**Feature**: specs/012-acceso-roles-personal/spec.md
**Consumes**: decisiones-de-diseno-stack.md (§2, §3, §7, §9); spec inversa
specs/001; registro-de-anomalias.md A-11, A-18, A-41, A-43; constitución
v2.0.0.

## Summary

Modernizar el dominio de acceso, roles y personal en dos frentes
strangler: (a) el contrato portado `blockchain/contracts/Marketplace.sol`
recibe la concesión de vendedor POR IDENTIDAD (P13) y la prohibición
on-chain de doble rol admin/vendedor (P24), con guards explícitos;
(b) el cliente nuevo `client-v2/` recibe la conexión de cartera con
gestión de fallos y validación de red (A-18), la deducción de roles en
una lectura y el panel de administración con la operativa de personal.
El legado (`client/`, `contracts/`, `server.js`) NO se toca.

## Technical Context

**Language/Version**: Solidity 0.8.24 (portado, decisión §3); TypeScript
5.x sobre Node 20; React 19 + Vite (decisión §7).

**Primary Dependencies**: ya aprobadas y presentes (decisión §9): ethers
v6, TanStack Query, Tailwind + shadcn/ui, Vitest. SIN dependencias
nuevas en esta fase.

**Web3 del cliente: ethers v6 (DECISIÓN de esta fase)** — sustituye a
`truffle-contract` + web3 beta (App.js:4-6, getWeb3.js:1) conforme a la
decisión §7 («se fija en el /speckit.plan de S-01»,
decisiones-de-diseno-stack.md:164-165) y al bloque aprobado §9
(«ethers o viem»). Elección: **ethers** (no viem). Justificación:
(1) ya está en el stack y en uso en `blockchain/` (blockchain/package.json:15),
una sola librería web3 en el monorepo; (2) sus primitivas mapean 1:1 a la
semántica congelada (`parseEther`/`formatEther` para ETH↔wei de la batería
01, `Contract` para el ABI); (3) añadir viem además duplicaría
funcionalidad sin valor (Principio IV).

**Storage**: sin cambios (Fase 0). El dominio no toca índice ni IPFS.

**Testing**: árbitro `node test/caracterizacion/run.js` (235 tests);
Vitest en client-v2 para el comportamiento nuevo del cliente.

**Target Platform**: Hardhat Network local (demo) y navegador.

## Decisiones de diseño de la fase

1. **Revert explícito, no no-op silencioso** (constitución, espíritu
   RN-02/RN-03): la solicitud duplicada, la solicitud de un admin, la
   aprobación de un admin y la concesión cruzada admin↔vendedor REVIERTEN
   con require. Los no-ops silenciosos ya son un hallazgo congelado
   (A-47) y se evita introducir otros nuevos.
2. **La concesión exige solicitud previa**: `addDataOwnerStatus` revierte
   si la cuenta no está pendiente. Así la lista y el estado nunca
   divergen (fin de la desincronización de A-11).
3. **Lista de pendientes: array + mapping de bandera**. Se conserva el
   array `requestedDataOwnerStatus` con los getters existentes
   (getDataOwnerRequestStatusArray/Length/Status — Marketplace.sol:444-463)
   para que la UI siga leyendo la lista; se añade un mapping privado
   `pendingRequest` para los guards por identidad. La eliminación de la
   entrada hace swap-delete interno (el índice lo calcula el CONTRATO al
   buscar la dirección, nunca el navegador: fin de A-11/A-43).
4. **Guards P24 en ambas concesiones**: `addAdmin` revierte si el destino
   es vendedor; `addDataOwnerStatus` revierte si el destino es admin;
   `requestDataOwnerStatus` revierte si el solicitante es admin.
5. **ABI cambia en el dominio de permisos** (firmas nuevas:
   `addDataOwnerStatus(address)`, `removeDataOwnerStatusRequest(address)`).
   Consecuencia aceptada (spec, Suposiciones): el cliente legado queda
   contra el artefacto histórico; el despliegue nuevo es para client-v2.
6. **Eventos**: nombres de evento se conservan; `DataOwnerStatusRequestRemoved`
   pasa a llevar la dirección resuelta (más útil para la UI; ningún test
   congelado decodifica eventos — CHECKLIST-PORTADO, nota Pausable).
7. **Fees fuera de alcance**: el modal «Withdraw contract fees» del Admin
   legado (Admin.js:206-215, ownerWithdrawal) pertenece a S-04 (Fase 5);
   no se porta en esta fase.
8. **Redes para FR-013**: la red esperada se configura por entorno
   (`VITE_CHAIN_ID`; por defecto 31337, Hardhat local; Sepolia 11155111
   cuando toque, decisión §2). La validación compara chainId y bloquea
   escritura con aviso si difiere.

## Impacto preciso en el árbitro

| Fichero congelado | Efecto | Autorización |
|---|---|---|
| c01-roles.test.js (12) | SIN CAMBIO (ningún test nombra admin a un vendedor) | — |
| c02-catalogo.test.js: RN-04 (3 tests, :177-210) | SE REESCRIBEN: segunda solicitud revierte; aprobar por identidad vacía la entrada; no existen zombis | P13 |
| c02-catalogo.test.js: RN-13 solicitudes (2 tests, :212-243) | SE REESCRIBEN: la lista no admite admins (P24) y la aprobación es por identidad | P13/P24 |
| c02-catalogo.test.js: RN-05 completada (:340-347) | AJUSTE mecánico: re-aprobación con la API nueva (semántica igual) | P13 |
| 07-mutacion (7), 08-roles-cliente (8) | SIN CAMBIO (congelan el cliente legado, que no se toca) | — |
| master-contrato | SE REGENERA (el flujo incluye concesión de vendedor con la API nueva); gas puede variar | P13/P24 |
| harness.js | TOOLING: helpers de setup usan la API nueva | — |

## Project Structure

```
blockchain/
  contracts/Marketplace.sol      # dominio de permisos reescrito (P13/P24)
test/caracterizacion/
  contrato/c02-catalogo.test.js  # tests de solicitudes reescritos (citados)
  contrato/master-contrato/      # master regenerado (citado)
  contrato/harness.js            # setup con la API nueva (tooling)
client-v2/src/
  lib/web3.ts                    # conexión cartera: errores A-18 + validación red
  lib/contrato.ts                # instancia ethers Contract + ABI
  lib/marketplace-abi.json       # ABI del artefacto nuevo (fichero versionado)
  hooks/useRoles.ts              # lectura única de roles (React Query)
  hooks/useSolicitudes.ts        # lista de pendientes + mutaciones (admin)
  pages/Profile.tsx              # vista única por rol (P24)
  components/admin/              # alta/baja admin, solicitudes por identidad,
                                 # baja vendedor (shadcn/ui)
  pages/*.test.tsx               # Vitest: deducción de roles + fallos de cartera
```

## Implementation Phases (borrador para /speckit.tasks)

1. **Contrato**: guards y API por identidad en Marketplace.sol; compile +
   deploy local (SC-003).
2. **Árbitro**: reescritura de los tests citados (P13/P24 en el commit),
   harness tooling, regeneración del master; batería 235/235 (SC-001).
3. **Cliente — capa web3**: web3.ts con los tres fallos gestionados +
   validación de red; contrato.ts + ABI versionado.
4. **Cliente — roles y Admin**: useRoles, Profile con vista única,
   panel Admin (alta/baja admin, solicitudes por identidad, baja
   vendedor) con shadcn/ui y toasts.
5. **Tests Vitest**: espejo de 08-roles para la deducción, tres fallos de
   cartera, lista sin duplicados (SC-005/SC-006).
6. **Verificación**: árbitro 235/235, Vitest en verde, `git diff
   main...HEAD` sobre rutas del legado vacío (SC-002), revisión de
   cumplimiento constitucional.

## Risks / Trade-offs

- **ABI nueva rompe el cliente legado contra el despliegue nuevo**:
  aceptado (dos mundos hasta el corte de la Fase 10; el legado sigue
  contra su artefacto histórico con ARTEFACTO_011).
- **Gas del master cambiará**: regeneración autorizada y citada.
- **c01 podría quedar afectado si algún test nombra admin a un vendedor**:
  verificado por títulos que no; la implementación re-ejecutará el árbitro
  completo de inmediato para confirmarlo (si apareciera, se ajusta con la
  misma citación P24).
- **El swap-delete interno del contrato mantiene el orden de la lista**
  (mover-último-al-hueco), igual que hoy: la UI ya no depende de ese orden.
