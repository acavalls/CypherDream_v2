# Implementation Plan: Compra, custodia y pago (modernizado)

**Branch**: `015-compra-custodia-pago` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/015-compra-custodia-pago/spec.md`

## Summary

Modernizar S-03 Compra, custodia y pago en un solo módulo: contrato y
cliente nuevo. El contrato añade la **verificación de propiedad on-chain
antes de pagar** (A-04): `purchaseDataset` exige que el `owner` indicado
sea el propietario registrado y activo del dataset, de modo que una compra
a un propietario erróneo revierte en lugar de congelar el dinero. Las
reglas de dinero y custodia confirmadas (A-33: `>=` con devolución, custodia
= precio, acceso inmediato, reloj desde el pago, unicidad por trío) se
preservan intactas. El cliente nuevo compra desde un detalle de dataset
alimentado por el índice derivado autenticado (precio entero en wei, A-04)
y **registra la clave pública en ambos caminos** tras la compra (A-02/P4),
reutilizando la firma de la transacción de compra. El legado `client/`,
`server.js` y la red congelada no se tocan salvo los tests que la decisión
A-04 manda cambiar.

## Technical Context

**Language/Version**: Solidity 0.8.24 (Hardhat 2.22.19); TypeScript 5.5 +
React 19 + Vite 5; Node.js 20 para el índice.

**Primary Dependencies**: OpenZeppelin Contracts 5, ethers 6, TanStack
Query 5, React Router 6, Tailwind 3, Vitest 2; PostgreSQL 16 y `pg`/`ethers`
en `catalog-api` (ya existentes). **No se añaden dependencias nuevas.**

**Storage**: sin tablas nuevas; la compra CONSUME el índice derivado
(`datasets.owner`, `datasets.price_wei`, `datasets.active`) y la cadena
local Hardhat como fuente de verdad. `localStorage` no interviene en la
compra (no hay outbox para compras; el recibo on-chain es la verdad).

**Testing**: corredor nativo `npm test` (árbitro, 235 base); Hardhat tests
para el contrato; Vitest para el cliente; `node --test` del índice sin
cambios; kit manual `validacion_manual/015-compra-custodia-pago/`.

**Target Platform**: Linux/WSL para desarrollo; Hardhat Network 31337;
Vite 5173; API 3002; PostgreSQL 5432 en Docker.

**Project Type**: web application + smart contract (el índice se consume,
no se modifica).

**Performance Goals**: compra percibida como completada < 15 s tras la
confirmación (incluye la firma del registro de clave pública); lectura del
detalle de dataset p95 < 200 ms en local; sin degradación del árbitro.

**Constraints**: sin dependencias nuevas; sin cambios en el legado;
sin búsqueda (S-06), sin comisiones/retiro (S-04), sin entrega/rechazo/
recuperación (S-05); precio en wei entero; contrato como fuente de verdad
de propietario y precio; una sola instancia de API; datos de demo.

**Scale/Scope**: demo local; decenas de datasets; un comprador por prueba;
sin multi-tenant ni alta disponibilidad.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principio I (comportamiento sagrado)**: los cambios están amparados por
  **A-04** (verificación de propiedad on-chain antes de pagar), **A-02/P4**
  (registro de clave pública en DICOM) y **A-33/P7** (reglas de dinero
  confirmadas, que se PRESERVAN); la guarda de dataset retirado ya se
  aterrizó en S-02 con **A-03/P6**. No hay cambio de comportamiento sin
  decisión citada.
- **Principio II (tests árbitro)**: la batería base sigue siendo la
  autoridad; cambian exactamente los 3 tests de RN-15
  (`c03-compra.test.js:190/212/224`) citando A-04 y se regenera el golden
  master on-chain de compras citando A-04 (gas). El resto permanece
  intacto.
- **Principio III (estrangulamiento)**: solo S-03; el cliente legado, su
  servidor y sus tests no se tocan.
- **Principio IV (dependencias)**: no se añade ninguna; se reutilizan
  `ethers`, TanStack Query y `pg` ya aprobados (stack 4 y 9).
- **Principio V (idiomas)**: código e interfaz en inglés; documentación,
  specs y commits en español de España.
- **Evidencia**: cada requisito y test cita fichero:línea o decisión; lo no
  verificable se marca como suposición.
- **Secretos**: no se lee, imprime ni versiona `secret.js`; la demo usa el
  mnemónico público de Hardhat y variables de entorno.

Resultado: **PASS**. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/015-compra-custodia-pago/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── marketplace-purchase.md
│   └── catalog-api-purchase.md
├── checklists/
│   └── requirements.md
└── tasks.md              # /speckit.tasks
```

### Source Code (repository root)

```text
blockchain/
├── contracts/Marketplace.sol          # A-04 en purchaseDataset
└── test/compra.test.ts                # tests Hardhat nuevos

client-v2/
├── src/App.tsx                        # ruta /marketplace/:id
├── src/pages/
│   ├── Marketplace.tsx                # enlace/entrada al detalle por id
│   ├── DatasetDetail.tsx              # detalle + compra
│   └── Profile.tsx                    # BuyerView con compras reales
├── src/components/catalog/
│   ├── PurchasePanel.tsx              # botón, precio, estados
│   └── BuyerDatasetList.tsx           # compras del comprador + estado
├── src/hooks/
│   ├── useDatasetView.ts              # índice + verdad on-chain
│   ├── usePurchaseDataset.ts          # mutación de compra + clave pública
│   └── useBuyerDatasets.ts            # lista del comprador
└── src/lib/
    ├── catalog-api.ts                 # + fetchDataset(id)
    ├── purchase.ts                    # value en wei, recuperación de clave
    └── purchase.test.ts

test/caracterizacion/contrato/
├── c03-compra.test.js                 # 3 tests RN-15 cambian con A-04
└── master-contrato/                   # regeneración (gas) con A-04

validacion_manual/015-compra-custodia-pago/
├── README.md
├── onchain-validation.cjs
├── api-validation.cjs
└── pruebas-ui.md
```

**Structure Decision**: se mantiene la estructura de la modernización:
contrato en `blockchain/`, cliente nuevo en `client-v2/`, índice ya
existente en `catalog-api/` (se consume por `GET /datasets/:id`, sin
endpoint nuevo) y el legado intacto. No se modifica el esquema del índice.

## Diseño técnico

### 1. Contrato (`blockchain/contracts/Marketplace.sol`)

Cambio mínimo autorizado por **A-04** en `purchaseDataset(bytes32 id,
address owner)` (`Marketplace.sol:311-355`):

- Se conserva al principio `require(datasetActive[id] == true)` (S-02,
  P6/A-03).
- Se AÑADE `require(dataOwner[owner][id] == true)` (A-04). Es la misma
  condición que usa `onlyDataOwner` (`Marketplace.sol:99-102`) y por tanto
  la misma fuente de verdad que exige el retiro
  (`withdrawTransactionBalance`, `Marketplace.sol:367-390`). Para un dataset
  activo, `dataOwner[datasetOwner[id]][id] == true`; un `owner` distinto (o
  degradado/retirado) hace revertir la compra.
- Se conserva TODO el resto del cuerpo sin cambios: `>=` del precio,
  devolución del sobrante, custodia = precio, alta del trío, acceso
  inmediato, punto de control del comprador y `datasetOpenPurchases += 1`
  (A-33/P7).
- `registerPublicKey` no cambia: sigue exigiendo compra previa
  (`transactionStatus[owner][id][msg.sender].purchased == true`) y registro
  único (`publicKeyStatus == false`), `Marketplace.sol:477-486`.
- **Sin cambios de ABI**: la firma de `purchaseDataset` sigue siendo
  `(bytes32,address)`; no hay funciones ni eventos nuevos. Por tanto
  `client-v2/src/lib/marketplace-abi.json` no cambia.

**Invariante nuevo**: `purchaseDataset(id, owner)` prospera ⇒
`datasetActive[id] == true` ∧ `dataOwner[owner][id] == true` ∧
custodia ligada a `owner`. No existe camino que deje dinero en custodia de
un `owner` no propietario.

**Coste**: la nueva lectura de `dataOwner[owner][id]` añade gas a la
compra; por eso el golden master on-chain se regenera (ver §4).

### 2. Cliente nuevo (`client-v2/`)

**Lectura del dataset (índice + cadena)**:

- `catalog-api.ts` añade `fetchDataset(id)` sobre el endpoint YA existente
  `GET /catalog-api/datasets/:id` (`catalog-api/src/server.js:140-143`), que
  devuelve `id`, `owner`, `price_wei` (entero, `NUMERIC(78,0)`), `active` y
  `metadata`.
- `useDatasetView(id)` combina:
  - el índice (metadatos y precio en wei para mostrar);
  - la verdad on-chain: `getDatasetOwner(id)`, `getDatasetPrice(id)`,
    `isDatasetActive(id)`.
  - Regla A-04 de defensa en profundidad: si `index.owner !=
    onchain.owner` o `index.active != onchain.active`, el detalle muestra
    «índice desincronizado, recarga» y **deshabilita la compra**; si
    `index.price_wei != onchain.price`, se usa el precio on-chain como
    mínimo y se avisa (el contrato validará igualmente).

**Compra (`usePurchaseDataset`)**:

1. Precondiciones: wallet conectada, dataset activo, `account != owner`,
   índice y cadena coherentes.
2. Importe: `value = onchain.price` (wei entero) tras comprobar que coincide
   con `index.price_wei` (FR-005 + A-04); nunca se multiplica en coma
   flotante.
3. `purchaseDataset(id, owner, { value })` con `createSignedContract`.
4. Al confirmar, `receipt`/`tx` del comprador:
   - Si `getPublicKey(account)` devuelve `""`, deducir la clave pública de la
     firma de la transacción de compra y llamar a
     `registerPublicKey(owner, id, pubkey)`.
   - La deducción reutiliza el patrón del legado
     (`GenomicsForm.js:247-265`): reconstruir la transacción firmada
     (`nonce`, `gas`, `to`, `value`, `data`, `chainId`, `r/s/v`), calcular el
     hash sin firmar y recuperar la clave pública; se serializa como hex
     SIN prefijo `0x` (formato compatible con ECIES del legado), decisión
     que se documenta en `research.md`.
   - Si el usuario ya tenía clave, se OMITE el segundo prompt (RN-21).
   - Si el usuario rechaza el registro, la compra ya está hecha: la UI lo
     advierte (sin clave no habrá entrega; podrá recuperar en S-05), tal
     como el legado.
5. Invalidar `useDatasetView`, `useBuyerDatasets` y el estado de sesión.

**UI**:

- `DatasetDetail` (`/marketplace/:id`): metadatos estándar, propietario,
  precio formateado desde wei (`price.ts`), estado activo/retirado y
  `PurchasePanel` (botón deshabilitado con motivo si no procede). Es la
  pantalla que S-06 enlazará desde el buscador; en S-03 se llega por id.
- `Marketplace.tsx`: mantiene el shell de búsqueda de S-06 pero añade una
  entrada por identificador (input + navegación a `/marketplace/:id`) para
  poder comprar sin buscador.
- `Profile.tsx` → `BuyerView`: lista las compras del comprador
  (`getBuyerDatasetsList`) con precio, estado (pendiente de entrega) y la
  cuenta atrás de recuperación a partir del checkpoint del comprador
  (`getWithdrawalCheckpointStartBuyer`, reutilizando `WithdrawalCountdown`
  de S-08). Las acciones de entrega/rechazo/recuperación son S-05.
- Errores: todo fallo (propietario no verificado, importe insuficiente,
  retirado, índice desincronizado, rechazo de wallet) se muestra en inglés
  con `role="alert"`; no se deja estado de éxito falso.

### 3. Índice (`catalog-api/`)

Sin cambios de esquema ni de código. La compra solo LEE:
`GET /catalog-api/datasets/:id`. El importe en wei sale de `price_wei`
entero. Se documenta en `contracts/catalog-api-purchase.md` que la compra
no escribe en el índice (la proyección de compras es S-05/S-06 si aplica).

### 4. Tests y árbitro

- **Contrato (Hardhat)** — `blockchain/test/compra.test.ts`:
  - compra con propietario correcto prospera; con propietario erróneo
    revierte (A-04) y no queda balance en custodia de ninguno de los dos;
  - dataset retirado revierte (P6/A-03);
  - fronteras de dinero preservadas (menor/exacto/mayor, custodia = precio);
  - acceso y checkpoint del comprador; unicidad por trío.
- **Caracterización** — `test/caracterizacion/contrato/c03-compra.test.js`:
  - los 3 tests de RN-15 (`:190`, `:212`, `:224`) se reescriben para
    afirmar que la compra a propietario erróneo REVIERTE y que no hay
    custodia congelada; el resto de c03 no se toca;
  - comentario de cabecera actualizado citando **A-04** y la nueva
    evidencia (`Marketplace.sol`, `purchaseDataset`).
- **Master on-chain** — `test/caracterizacion/contrato/master-contrato/`:
  - el escenario no cambia (compras X/Y con propietario correcto, Z
    retirada); se regenera `master-contrato.json` porque el `gasUsed` de la
    compra cambia al añadir la guarda; se cita **A-04** en la regeneración;
  - los importes económicos (precio, sobrante, custodia, retiro) NO cambian;
    solo cambian los saldos de las cuentas que pagan el mayor gas (owner y
    comprador).
- **Cliente (Vitest)**:
  - `purchase.test.ts`: value = wei entero desde índice/cadena; rechazo si
    índice y cadena divergen; serialización de la clave pública (hex sin
    `0x`); omisión del registro si ya existe; error si el registro se
    rechaza tras compra.
  - `DatasetDetail.test.tsx` / `PurchasePanel`: estados activo/retirado,
    wallet desconectada, comprador = propietario, errores on-chain.
  - `BuyerDatasetList`: lista y cuenta atrás.
- **API (`node --test`)**: sin cambios; se ejecuta para confirmar que la
  lectura `GET /datasets/:id` sigue verde.
- **Manual** — `validacion_manual/015-compra-custodia-pago/`:
  - `onchain-validation.cjs`: despliegue, alta de vendedores, publicación,
    compra correcta, compra a propietario erróneo (revierte), dataset
    retirado (revierte), fronteras de dinero, acceso/checkpoint, clave
    pública.
  - `api-validation.cjs`: confirma que el detalle por id del índice
    coincide con la cadena antes de comprar.
  - `pruebas-ui.md`: T1 comprar dataset activo; T2 importe exacto/mayor;
    T3 propietario erróneo bloqueado; T4 dataset retirado deshabilitado;
    T5 índice desincronizado bloquea; T6 clave pública registrada en ambos
    caminos; T7 recompra tras recuperación (preparada para S-05).

### 5. Orden de implementación

1. Contrato: guarda A-04 + `npm run compile`; Hardhat `compra.test.ts`.
2. Caracterización: actualizar los 3 tests RN-15; regenerar master; `npm
   test` base (con la excepción citada en verde).
3. Cliente: `fetchDataset`, `purchase.ts`, hooks y pantallas; Vitest.
4. Ruta `/marketplace/:id`, BuyerView y enlace por identificador.
5. Kit manual y quickstart.
6. Verificación completa: 235 base (con cambios citados), Hardhat,
   Vitest, API, `tsc -b`, diff del legado vacío, `git diff --check`.

## Complexity Tracking

No hay violaciones de la constitución que justificar. La única complejidad
nueva (recuperación de la clave pública desde la transacción y
sincronización índice↔cadena antes de comprar) está exigida por A-02 y
A-04 y reutiliza los patrones ya existentes (S-02 para el índice, S-08 para
la cuenta atrás).

## Riesgos y mitigaciones

- **Formato de clave pública**: el legado guarda hex sin `0x` (ECIES);
  ethers devuelve `0x…`. Se normaliza quitando `0x` y se cubre con test;
  si S-05 exige otro formato, se documenta el cambio allí.
- **Recuperación de la clave de la transacción**: `eth_getRawTransactionByHash`
  no es universal; se usa la reconstrucción desde
  `getTransaction(hash)` (r/s/v) como el legado, con fallback y test en
  Hardhat. Si falla, la UI avisa que la clave no se registró (no bloquea la
  compra) y el comprador puede recuperar (S-05).
- **Gas y master**: la guarda A-04 cambia el gas de compra; se regenera el
  master una vez y se cita la decisión. Si la regeneración no se hiciera,
  el test del master fallaría por gas.
- **Índice desincronizado**: se bloquea la compra si índice y cadena
  divergen (owner/active/precio) y se ofrece recargar; el contrato es la
  última defensa.
- **Doble prompt de wallet**: la compra puede requerir dos firmas (compra +
  registro de clave). Se explica en la UI; si la segunda se rechaza, la
  compra es válida y recuperable.
- **Alcance**: no se implementan retiro/comisiones (S-04) ni
  entrega/rechazo/recuperación (S-05); la UI lo indica.

## Re-evaluación constitucional post-diseño

- El diseño no cambia comportamiento fuera de las decisiones citadas
  (A-04, A-02/P4); preserva A-33 y la guarda A-03/P6.
- El contrato conserva las firmas existentes y no cambia el ABI.
- El índice es derivado y solo se lee; la cadena es la fuente de verdad.
- No se añaden dependencias no aprobadas.
- El legado y los tests congelados ajenos a S-03 quedan intactos.

Resultado: **PASS**.
