# Implementation Plan: Cobro, comisiones y cierre (modernizado)

**Branch**: `016-cobro-comisiones-cierre` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-cobro-comisiones-cierre/spec.md`

## Summary

Modernizar S-04 Cobro, comisiones y cierre en el contrato y el cliente
nuevo. El contrato aplica **A-10** (reparto 95/5 con un solo truncado: el
vendedor recibe `⌊saldo·95/100⌋`, la comisión `saldo − vendedor`; 0 wei
huérfanos), expone **A-44** (getter público `getFees()`; `getBalance()`
sigue devolviendo el total) y corrige **A-45** (el retiro del vendedor ya no
escribe la marca de autorización del comprador). Se preserva todo lo demás:
dos puertas de cobro con frontera inclusiva (S-08), cierre irreversible
(RN-32), idempotencia de la autorización (A-46), recuperación al 100 % sin
comisión (RN-31) y **A-23** (el cliente moderno ya convierte ETH↔wei de
forma exacta por string). El legado `client/` y su red no se tocan salvo los
tests congelados que las decisiones mandan cambiar.

## Technical Context

**Language/Version**: Solidity 0.8.24 (Hardhat 2.22.19); TypeScript 5.5 +
React 19 + Vite 5; Node.js 20 para el índice.

**Primary Dependencies**: OpenZeppelin Contracts 5, ethers 6, TanStack
Query 5, React Router 6, Tailwind 3, Vitest 2; PostgreSQL 16 y `pg`/`ethers`
en `catalog-api` (existentes). **No se añaden dependencias nuevas.**

**Storage**: sin tablas nuevas. El índice derivado (S-02) no interviene en el
cobro; la cadena es la fuente de verdad de custodia, fees y estado del deal.
`getFees()` es la lectura pública de comisiones; `getBalance()` sigue siendo
el balance total (custodias incluidas).

**Testing**: corredor nativo `npm test` (árbitro, 235 base); Hardhat tests
para el contrato; Vitest para el cliente; `node --test` del índice sin
cambios; kit manual `validacion_manual/016-cobro-comisiones-cierre/`.

**Target Platform**: Linux/WSL; Hardhat Network 31337; Vite 5173; API 3002;
PostgreSQL 5432 en Docker.

**Project Type**: web application + smart contract (el índice no se
modifica).

**Performance Goals**: cobrar fees y retirar el vendedor percibidos como
completados < 15 s tras confirmar; lectura de fees/estado p95 < 200 ms en
local; sin degradación del árbitro.

**Constraints**: sin dependencias nuevas; sin cambios en el legado; sin
entrega/rechazo/recuperación como flujo (S-05); sin búsqueda (S-06); el cobro
del vendedor depende de una entrega (S-05) o del plazo, así que su prueba
end-to-end en UI se completará con S-05 usando datos sembrados en S-04.

**Scale/Scope**: demo local; decenas de deals; sin multi-tenant.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principio I (comportamiento sagrado)**: los cambios están amparados por
  **A-10** (reparto con un solo truncado, sin huérfanos; dirección decidida
  2026-12-06: la comisión absorbe el redondeo), **A-23** (conversión exacta),
  **A-44** (getter de fees) y **A-45** (flag cruzado del retiro). Lo no
  citado se preserva: dos puertas, cierre irreversible, idempotencia,
  recuperación al 100 % y frontera inclusiva de S-08.
- **Principio II (tests árbitro)**: cambian exactamente `06-reparto` (9
  tests, A-10), los tests RN-30/RN-33 de `c05-retiro` (A-10) y el master
  on-chain regenerado (gas; A-10/A-44/A-45). `01-conversion` y el resto se
  preservan (el legado no se toca).
- **Principio III (estrangulamiento)**: solo S-04; el cliente legado, su
  servidor y sus tests no se tocan.
- **Principio IV (dependencias)**: no se añade ninguna.
- **Principio V (idiomas)**: código e interfaz en inglés; documentos, specs y
  commits en español de España.
- **Evidencia**: cada requisito y test cita fichero:línea o decisión.
- **Secretos**: no se lee, imprime ni versiona `secret.js`; demo con el
  mnemónico público de Hardhat.

Resultado: **PASS**. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/016-cobro-comisiones-cierre/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── marketplace-settlement.md
│   └── client-settlement.md
├── checklists/
│   └── requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
blockchain/
├── contracts/Marketplace.sol          # A-10/A-44/A-45
└── test/cobro.test.ts                 # tests Hardhat nuevos

client-v2/
├── src/lib/
│   ├── marketplace-abi.json           # + getFees()
│   ├── settlement.ts                  # helpers de cobro/fees (+test)
│   └── price.ts                       # conversión exacta (A-23, ya existe)
├── src/hooks/
│   ├── useSellerSales.ts              # ventas del vendedor y sus puertas
│   ├── useWithdrawSale.ts             # withdrawTransactionBalance
│   └── useOwnerFees.ts                # getFees + ownerWithdrawal
├── src/components/catalog/
│   ├── SellerSalesList.tsx            # deals cobrables + estado
│   └── OwnerFeesPanel.tsx             # fees y retirada (owner/admin)
└── src/pages/Profile.tsx              # Seller view + Owner fees

test/caracterizacion/
├── 06-reparto-95-5.test.js            # valores A-10
├── utilidades.js                      # reparto95y5 con un solo truncado
└── contrato/
    ├── c05-retiro.test.js             # RN-30/RN-33 A-10; A-45 si aplica
    └── master-contrato/               # regeneración (gas) A-10/A-44/A-45

validacion_manual/016-cobro-comisiones-cierre/
├── README.md
├── onchain-validation.cjs
└── pruebas-ui.md
```

**Structure Decision**: se mantiene la estructura de la modernización:
contrato en `blockchain/`, cliente nuevo en `client-v2/`, índice intacto y
legado intacto. El getter `getFees()` añade una función al ABI, así que
`marketplace-abi.json` se actualiza con esa única firma.

## Diseño técnico

### 1. Contrato (`blockchain/contracts/Marketplace.sol`)

**A-10 — reparto sin huérfanos** en `withdrawTransactionBalance`
(`Marketplace.sol:369-390`):

- Sustituir
  ```
  uint256 rest = balances * 95 / 100;
  uint256 feeValue = balances * 5 / 100; // 5% txFee
  fees += feeValue;
  ```
  por
  ```
  uint256 rest = balances * 95 / 100;        // mismo pago al vendedor que hoy
  uint256 feeValue = balances - rest;        // A-10: la comisión absorbe el redondeo
  fees += feeValue;
  ```
- Invariante: `rest + feeValue == balances` para todo `balances`; 0 wei
  huérfanos. Ejemplos: 99→(94,5), 19→(18,1), 21→(19,2), 20→(19,1).

**A-44 — getter de fees**:

- Añadir `function getFees() public view returns (uint256) { return fees; }`
  (junto a `getBalance`, `Marketplace.sol:736`). `fees` sigue privado
  (`:77`); `getBalance()` no cambia (total, custodias incluidas).

**A-45 — sin escritura cruzada**:

- Eliminar la línea `allowWithdrawalbyDataPurchaser[buyer][id] = true;` de
  `withdrawTransactionBalance` (`Marketplace.sol:386`). La marca solo la
  escribe `allowWithdrawal` del comprador (`Marketplace.sol:298`).

**Sin otros cambios**: se preservan las dos puertas con `>=`
(`:373-377`), el cierre (`transactionBalanceWithdraw`/`balance = 0`), la
devolución del 100 % en la recuperación (S-05/c06) y la idempotencia de
`allowWithdrawal` (A-46).

**ABI**: añadir `getFees()` a `client-v2/src/lib/marketplace-abi.json`
(función de solo lectura; sin cambios en firmas existentes).

### 2. Cliente nuevo (`client-v2/`)

- **`settlement.ts`**: helpers puros (con test) para (a) decidir si una venta
  es cobrable por cada puerta leyendo `getWithdrawalStatus`, el checkpoint de
  entrega y `getTime`/plazo, y (b) formatear fees con `price.ts`. La regla
  temporal reutiliza el `>=` inclusivo de S-08 (no se redefine).
- **`useSellerSales`**: lista los datasets del vendedor
  (`getOwnerDatasetsList`) y, por cada deal, el estado de entrega/retirada y
  si es cobrable (puerta 1 por autorización o puerta 2 por plazo inclusivo).
  En S-04 el camino end-to-end se cubre con tests de contrato y datos
  sembrados; la entrega real llega en S-05.
- **`useWithdrawSale`**: mutación que llama `withdrawTransactionBalance` y
  refresca la lista y las fees. Errores explícitos, sin estado falso.
- **`useOwnerFees`** + **`OwnerFeesPanel`**: lee `getFees()` y
  `getBalance()`, muestra ambos (fees vs total) y permite `ownerWithdrawal()`
  solo al owner/admin; repetir transfiere 0 sin revertir.
- **`SellerSalesList`** y **`Profile.tsx`**: nueva *Seller view* (ventas y
  cobro) y panel de fees del owner; la *Buyer view* de S-03 añade los estados
  *Closed*/*Rejected* leyendo el contrato.
- **A-23**: se reutiliza `price.ts` (parseUnits/formatUnits). No se introduce
  coma flotante en ninguna ruta.

### 3. Índice (`catalog-api/`)

Sin cambios de esquema ni de código. El cobro no escribe en el índice; la
proyección de deals cerrados es S-05/S-06 si aplica. Se documenta en
`contracts/client-settlement.md`.

### 4. Tests y árbitro

- **Contrato (Hardhat)** — `blockchain/test/cobro.test.ts`:
  - A-10: 99/19/20/21 wei → vendedor/comisión exactos, 0 huérfanos;
    múltiplos de 20 sin cambio.
  - A-44: `getFees()` devuelve el acumulador; `getBalance()` = total con
    custodias; `getBalance() > getFees()`.
  - A-45: tras retirar por la puerta 2 sin autorización,
    `getWithdrawalStatus` sigue `false`; con autorización previa (puerta 1)
    sigue `true`.
  - Preservados: dos puertas con frontera inclusiva, cierre irreversible,
    repetir ownerWithdrawal transfiere 0, recuperación 100 % sin fees.
- **Caracterización**:
  - `06-reparto-95-5.test.js` y `utilidades.js` (`reparto95y5`): nueva
    fórmula de un solo truncado; valores 19/20/21/99/1/101; `bloqueado`
    siempre `0`. Cita **A-10**.
  - `c05-retiro.test.js`: RN-30 conserva los pagos al vendedor (94/18/19/19)
    pero los nombres/comentarios de huérfanos cambian; RN-33 actualiza
    `feesEsperadas` (3×0,1 ETH + 9 wei) y el residuo del contrato (2 ETH, 0
    huérfanos). Cita **A-10**.
  - `master-contrato.json`: se regenera (gas de despliegue y retiro); los
    importes económicos no cambian (2 ETH y 1 ETH son múltiplos). Cita
    **A-10/A-44/A-45**.
  - `01-conversion` y el resto: sin cambios (legado intacto).
- **Cliente (Vitest)**: `settlement.test.ts` (puertas y formateo),
  `useOwnerFees` (fees vs balance, retirada), `SellerSalesList`/
  `OwnerFeesPanel` (estados y errores), y se confirma `price.test.ts`
  (conversión exacta A-23).
- **Manual** — `validacion_manual/016-cobro-comisiones-cierre/`:
  `onchain-validation.cjs` (A-10 fronteras, A-44 getter, A-45 flag, cierre,
  fees del owner) y `pruebas-ui.md` (cobro del vendedor con deal sembrada,
  fees del owner, estados cerrados).

### 5. Orden de implementación

1. Contrato: A-10/A-44/A-45 + `npm run compile`; ABI `+getFees()`.
2. Hardhat `cobro.test.ts`.
3. Caracterización: `utilidades.js` + `06-reparto` + `c05-retiro`; regenerar
   master; `npm test` base (con los cambios citados en verde).
4. Cliente: `settlement.ts`, hooks (seller/owner), paneles y Profile; Vitest.
5. Kit manual y quickstart.
6. Verificación completa: árbitro, Hardhat, Vitest, `tsc -b`, API, diff del
   legado vacío, `git diff --check`.

## Complexity Tracking

No hay violaciones que justificar. La dependencia de S-05 para la entrega
hace que el cobro del vendedor se pruebe end-to-end con contrato y datos
sembrados en S-04; el flujo UI completo se cierra al llegar S-05.

## Riesgos y mitigaciones

- **Master y gas**: A-10/A-44/A-45 cambian bytecode y gas de despliegue y de
  retiro; se regenera el master una vez citando las decisiones. Si no, el
  test del master fallaría por gas.
- **Redondeo**: la dirección (comisión absorbe) se fijó el 2026-12-06; los
  valores 19/20/21/99 quedan deterministas y cubiertos por tests.
- **A-45 sin test directo**: ningún test congelado lee el flag tras el retiro
  por puerta 2; se añade cobertura explícita en Hardhat y se verifica que el
  resto sigue verde.
- **Cobro del vendedor antes de S-05**: la UI se implementa y se prueba con
  contrato/datos sembrados; su ejercicio real depende de la entrega (S-05).
- **ABI**: solo se añade `getFees()`; se actualiza el JSON del cliente y se
  confirma que el resto de firmas no cambia.

## Re-evaluación constitucional post-diseño

- El diseño solo cambia comportamiento en lo amparado por A-10/A-23/A-44/
  A-45; preserva dos puertas, cierre, idempotencia, recuperación y S-08.
- El ABI solo crece con `getFees()`; no se rompen firmas.
- El legado y los tests ajenos a S-04 quedan intactos.
- No se añaden dependencias no aprobadas.

Resultado: **PASS**.
