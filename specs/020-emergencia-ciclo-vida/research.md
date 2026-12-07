# Research — S-09 Emergencia y ciclo de vida

**Fecha**: 2026-12-07 · **Plan**: [plan.md](./plan.md) · **Spec**: [spec.md](./spec.md)

Resuelve las decisiones técnicas del módulo. No hay `NEEDS CLARIFICATION`
pendientes en el Technical Context.

## R1 — Retirar la destrucción del contrato portado (P12)

- **Decisión**: en `blockchain/contracts/Marketplace.sol`, cambiar
  `contract Marketplace is Ownable, Destructible, Pausable` por
  `contract Marketplace is Ownable, Pausable`, eliminar el `import
  "./Destructible.sol"` y retirar `blockchain/contracts/Destructible.sol`
  (queda sin usos). Se conservan `pause()`, `unpause()` y `paused()`
  (OpenZeppelin 5 `Pausable`, `Marketplace.sol:767-773`).
- **Rationale**: P12 (acta 2026-11-18; A-34 CERRADA) ordena retirar
  `destroy`/`destroyAndSend`. Sin la herencia no existe el código que drena el
  balance vía `selfdestruct` ni el estado post-destrucción (A-47).
- **Alternativas**:
  - Mantener `Destructible` pero hacer que `destroy`/`destroyAndSend` reviertan:
    seguiría **exponiéndose** la operación y el ABI, contra FR-006; rechazada.
  - Dejar `Destructible.sol` sin heredar: fichero muerto y confuso; se retira.

## R2 — ABI del cliente y compilación

- **Decisión**: regenerar el artefacto (`npm run compile` en `blockchain/`) y
  actualizar `client-v2/src/lib/marketplace-abi.json` quitando `destroy` y
  `destroyAndSend`. `pause`, `unpause` y `paused` **ya existen** en el ABI
  versionado (88 entradas).
- **Rationale**: el cliente debe hablar el ABI real; FR-006 exige que la
  destrucción no se exponga. Regenerar el artefacto es requisito para que el
  árbitro (que despliega `blockchain/artifacts/...`) vea el contrato nuevo.
- **Alternativas**:
  - Añadir un script de sincronización de ABI: fuera de alcance; el proyecto ya
    mantiene el ABI a mano en fases previas (specs 014/016).

## R3 — Golden master on-chain y tests congelados

- **Decisión**:
  - `c07-emergencia.test.js`: sustituir los 3 casos de destrucción
    (`destroyAndSend` desde no-propietario, drenaje total y no-ops
    post-destrucción) por **pruebas de retirada**: las funciones ya no existen
    (llamarlas revierte) y el balance/custodia permanecen. `c07` sigue con **8**
    casos (5 de pausa intactos).
  - **Regenerar** `master-contrato/master-contrato.json` con
    `node test/caracterizacion/contrato/master-contrato/generar.js`, citando P12.
    Actualizar la fecha de congelación a `2026-12-07` en `escenario.js` y la
    aserción de `master-contrato.test.js`.
  - Documentar la regeneración en `test/caracterizacion/contrato/LEEME.md`.
- **Rationale**: quitar `Destructible` cambia el bytecode: cambia el **gas de
  despliegue** (el master lo congela en `pasos[0].gasUsed`) y puede cambiar el
  despacho de selectores (gas de llamadas). El golden master compara byte a byte
  y solo se regenera con decisión de negocio documentada (LEEME); P12 lo
  autoriza. El escenario no invoca `destroy`, por lo que el **comportamiento**
  del flujo no cambia, solo el gas.
- **Alternativas**:
  - No regenerar y «ajustar» el master a mano: prohibido por el LEEME.
  - Dejar los 3 casos de destrucción: ya no describen el contrato; se sustituyen.

## R4 — Proveedor de solo lectura para `paused()`

- **Decisión**: añadir `client-v2/src/lib/read-provider.ts` con
  `new JsonRpcProvider(import.meta.env.VITE_RPC_URL ?? "http://127.0.0.1:8545")` y
  una función `createReadOnlyContract()`; documentar `VITE_RPC_URL` en
  `.env.local` y en `quickstart.md`.
- **Rationale**: el aviso de pausa debe verse sin wallet (decisión de
  clarificación 2026-12-07); `session.provider` solo existe con wallet conectada.
  `ethers.JsonRpcProvider` ya está disponible: sin dependencias nuevas.
- **Alternativas**:
  - Usar `window.ethereum` sin conectar: no existe en modo sin wallet; rechazada.
  - Omitir el aviso en solo lectura: contradice la clarificación; rechazada.

## R5 — Estado de pausa en el cliente (TanStack Query)

- **Decisión**: `usePaused()` con `queryKey: ["paused"]`, `queryFn` que lee
  `paused()` con el proveedor de solo lectura, `staleTime` corto y
  `refetchInterval` ligero (p. ej. 15 s) más `refetchOnWindowFocus`. Tras
  `pause`/`unpause` se invalida `["paused"]`.
- **Rationale**: una única fuente de verdad del estado, compartida por el aviso
  global y los controles; coherente con el patrón del cliente (TanStack Query).
- **Alternativas**:
  - Guardar el estado en un Context actualizado por eventos: más complejo y sin
    ventaja para una lectura barata; rechazada.

## R6 — Bloqueo global de mutaciones

- **Decisión**: un `PausedBanner` montado en `App.tsx` (junto al
  `SessionBanner`) y consumo de `usePaused()` en las superficies de mutación para
  **deshabilitar** sus disparadores (con texto `Market paused`) y, como defensa
  en profundidad, que los hooks de mutación rechacen si el estado es `paused`.
  Superficies identificadas: publicar (`PublishDataset`/`useCatalogMutations`),
  comprar (`PurchasePanel`/`usePurchaseDataset`), entregar claves
  (`DeliverKeysDialog`/`useDeliverKeys`), autorizar y recuperar
  (`BuyerDatasetList`/`useAllowWithdrawal`/`useRecovery`), retirar y cobrar
  (`SellerSalesList`/`useWithdrawSale`), comisiones (`OwnerFeesPanel`/
  `useOwnerFees`), administración y solicitud de vendedor (`AdminPanel`/`Profile`/
  `usePermissions`), y editar/eliminar dataset (`PriceEditor`/`RemoveDatasetDialog`/
  `useCatalogMutations`).
- **Rationale**: FR-008 exige bloqueo **global**; un aviso parcial dejaría que el
  usuario chocara con reversiones que parecen éxito (A-47).
- **Alternativas**:
  - Solo banner informativo sin deshabilitar: rechazada en clarificación (Q1).

## R7 — Tarjeta "Emergency" del propietario

- **Decisión**: `EmergencyPanel` en `/profile`, renderizado si `roles.owner`
  (identidad `owner()`, no rol admin), con estado actual y botones
  `Pause`/`Unpause` que llaman a las mutaciones del contrato firmado; se
  garantiza su visibilidad aunque el propietario no sea admin.
- **Rationale**: FR-009 y clarificación Q2/Q4; solo `onlyOwner` puede mutar.
- **Alternativas**:
  - Ligarlo al bloque admin: ocultaría el control a un propietario no-admin;
    rechazada.

## R8 — Test de contrato del módulo (Hardhat)

- **Decisión**: añadir `blockchain/test/emergencia.test.ts` con: pausa
  (`owner` pausa; mutaciones revierten; lecturas vivas; custodia intacta;
  `unpause` repara), solo `owner` pausa/reanuda, y retirada (`destroy`/
  `destroyAndSend` no existen; el balance no se puede drenar).
- **Rationale**: prueba moderna del comportamiento destino, complementaria al
  árbitro (que custodia el comportamiento congelado).
- **Alternativas**:
  - Confiar solo en el árbitro: no cubre el contrato nuevo como comportamiento
    destino; rechazada.

## Sin dependencias nuevas

Se reutilizan `ethers` (incluido `JsonRpcProvider`), TanStack Query, Vitest,
Hardhat y OpenZeppelin 5. No se tocan `package.json` ni locks.
