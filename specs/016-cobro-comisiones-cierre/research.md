# Research: Cobro, comisiones y cierre (modernizado)

Fecha: 2026-12-06. Resuelve las incógnitas del `Technical Context` de
`plan.md` antes de fijar el diseño. Cada decisión cita su evidencia o su
decisión de negocio. El dominio de origen es la spec inversa
`specs/004-cobro-comisiones-deals/spec.md`.

## 1. Reparto 95/5 sin wei huérfanos (A-10)

- **Pregunta**: ¿cómo se reparte la custodia para que vendedor + comisión
  sumen EXACTAMENTE el saldo, sin residuo bloqueado?
- **Opciones**:
  - (a) Mantener el doble truncado (`balance*95/100` y `balance*5/100`) y
    barajar los wei sobrantes a posteriori.
  - (b) Un solo truncado con el vendedor como base
    (`rest = balance*95/100`, `fee = balance - rest`): la comisión absorbe
    el redondeo.
  - (c) Un solo truncado con la comisión como base
    (`fee = balance*5/100`, `rest = balance - fee`): el vendedor absorbe el
    redondeo.
- **Decisión**: **(b)**. El vendedor recibe `⌊balance·95/100⌋` (idéntico a
  hoy para todo importe) y la comisión recibe `balance − rest`. Decisión de
  negocio registrada el 2026-12-06 (Q1 de `spec.md` / checklist): la
  comisión absorbe el redondeo.
- **Evidencia**: el contrato actual trunca por separado
  (`Marketplace.sol:383-385` antes del cambio) y deja el residuo en el
  contrato; A-10 lo documenta con el testigo 99 wei → 94+4=98
  (`registro-de-anomalias.md:240-257`). La fórmula de destino está en
  `blockchain/contracts/Marketplace.sol:383-385`.
- **Invariante**: `rest + feeValue == balances` para todo `balances`.
  Fronteras verificadas: 1→(0,1), 19→(18,1), 20→(19,1), 21→(19,2),
  99→(94,5), 101→(95,6).
- **Por qué (b) y no (c)**: preserva el pago al vendedor congelado
  (`c05-retiro` RN-30 actual) y solo mueve el wei residual a la comisión;
  (c) cambiaría el pago al vendedor en todas las fronteras.

## 2. Getter público de fees y semántica de `getBalance()` (A-44)

- **Pregunta**: ¿cómo exponer las comisiones sin romper a los lectores de
  `getBalance()`?
- **Opciones**:
  - (a) Renombrar `getBalance()` a `getTotalBalance()` y añadir
    `getBalance()` como fees.
  - (b) Añadir un getter nuevo (`getFees()`) y conservar `getBalance()` como
    balance total.
- **Decisión**: **(b)**. `getFees()` devuelve la variable privada `fees`;
  `getBalance()` sigue devolviendo `address(this).balance` y se documenta
  que NO son las comisiones.
- **Evidencia**: A-44 describe la semántica engañosa y la opacidad de fees
  (`registro-de-anomalias.md:836-864`). `getBalance()`
  (`Marketplace.sol:736-742`) devuelve el balance total; el getter nuevo
  está en `Marketplace.sol:744-750`.
- **Por qué (b)**: no rompe firmas ni lectores existentes; el ABI solo
  crece con una función de solo lectura.

## 3. Sin escritura cruzada de la autorización (A-45)

- **Pregunta**: ¿debe el retiro del vendedor marcar la autorización del
  comprador?
- **Decisión**: **No**. Se elimina
  `allowWithdrawalbyDataPurchaser[buyer][id] = true;` de
  `withdrawTransactionBalance`. La marca solo la escribe `allowWithdrawal`
  del comprador.
- **Evidencia**: A-45 documenta la escritura cruzada
  (`registro-de-anomalias.md:865-889`) y el efecto observable: una deal
  retirada por puerta 2 queda con el flag a `true`. La marca la escribe el
  comprador en `Marketplace.sol:293-300`; el retiro del vendedor está en
  `Marketplace.sol:369-392` y ya no la toca.
- **Efecto colateral legítimo**: tras el retiro por puerta 2, el comprador
  aún puede llamar `allowWithdrawal` (la clave sigue entregada) y el flag
  pasa a `true`; se cubre en `blockchain/test/cobro.test.ts`.

## 4. Conversión exacta ETH↔wei en el cliente moderno (A-23)

- **Pregunta**: ¿dónde y cómo se convierte el importe en el cliente nuevo?
- **Decisión**: se reutiliza `client-v2/src/lib/price.ts`
  (`parseUnits`/`formatUnits` sobre string, sin coma flotante), tanto al
  publicar como al comprar. S-04 no reescribe el camino de compra: lo
  verifica y amplía la cobertura de tests.
- **Evidencia**: `client-v2/src/lib/price.ts:1-36`; el precio de compra sale
  del `price_wei` entero del índice (S-02/S-03,
  `specs/015-compra-custodia-pago/research.md` §2). A-23 es la causa raíz de
  importes «casi exactos» del legado.
- **Cobertura**: `client-v2/src/lib/price.test.ts` fija `8.2`, `0.07`,
  `2.05` y el redondeo mostrado sin pérdida. El legado conserva su
  conversión congelada en `01-conversion` (no se toca).

## 5. ¿Cambia el ABI del contrato?

- **Pregunta**: ¿hay que actualizar
  `client-v2/src/lib/marketplace-abi.json`?
- **Decisión**: **Sí, solo para añadir `getFees()`**. No cambian firmas
  existentes ni eventos.
- **Evidencia**: el getter nuevo está en `Marketplace.sol:744-750`; el ABI
  del cliente ya contenía `getBalance`, `ownerWithdrawal`,
  `withdrawTransactionBalance` y los getters de estado usados por la vista
  del vendedor (`client-v2/src/lib/marketplace-abi.json`).
- **Riesgo**: si se regenera el ABI entero, el difusor debe revisar que no
  entren cambios ajenos; en el cambio presente solo aparece `getFees()`.

## 6. Impacto en el golden master on-chain

- **Pregunta**: ¿hay que regenerar `master-contrato.json`?
- **Decisión**: **Sí**. A-10/A-44/A-45 cambian el bytecode y, con él, el
  `gasUsed` del despliegue y del retiro. Los importes económicos del master
  (2 ETH y 1 ETH son múltiplos de 20 wei) NO cambian. Se regenera con
  `node generar.js` citando A-10/A-44/A-45.
- **Evidencia**: el master registra `gasUsed` por paso
  (`test/caracterizacion/contrato/master-contrato/master-contrato.json`) y
  el árbitro exige que coincida con la ejecución real
  (`master-contrato.test.js`).
- **Alternativa descartada**: editar el gas a mano; el golden master se
  genera, no se edita.

## 7. Cómo enumerar y cobrar las ventas del vendedor sin S-05

- **Pregunta**: en S-04 aún no hay flujo de entrega/rechazo (S-05); ¿cómo
  descubre el vendedor sus deals y decide si son cobrables?
- **Decisión**:
  1. Enumerar con `getOwnerDatasetsHistory(owner)` cruzado con
     `getOwnerTransactionsHistory(id, owner)` (el contrato elimina la deal
     recuperada de ese historial).
  2. Por cada trío leer `getTransactionBalance`, `getTransactionWithdrawStatus`,
     `getPasswordUploadStatus`, `getWithdrawalStatus` y
     `getWithdrawalCheckpointStartOwner`.
  3. Derivar el estado en funciones puras (`settlement.ts`): cerrada,
     rechazada, pendiente de entrega, autorizada, disponible por plazo o en
     espera. El plazo es INCLUSIVO (`>=`), fijado en S-08.
  4. El botón de cobro llama `withdrawTransactionBalance`; el contrato
     re-verifica ambas puertas y la guarda de rechazo.
- **Evidencia**: getters en `Marketplace.sol:573`, `:580`, `:622`, `:643`,
  `:650`, `:671`, `:686`, `:707`; la vista del cliente está en
  `client-v2/src/hooks/useSellerSales.ts` y la decisión pura en
  `client-v2/src/lib/settlement.ts:42-62`.
- **Rechazo**: una deal entregada cuyo flag de entrega se apaga solo puede
  deberse a `rejectPassword` (`Marketplace.sol:281-291`), que además deja el
  checkpoint; por eso `rejected = !delivered && checkpoint > 0`.
- **Límite**: la prueba end-to-end real del cobro depende de la entrega de
  S-05; en S-04 se cubre con tests de contrato y datos sembrados.

## 8. Riesgos abiertos

- **Master y gas**: se regenera una sola vez citando las tres decisiones; si
  no, el test del master falla por `gasUsed`.
- **A-45 sin test congelado directo**: ningún test del árbitro lee el flag
  tras la puerta 2; la cobertura explícita nueva está en
  `blockchain/test/cobro.test.ts` y `settlement.test.ts`.
- **Dependencia de S-05**: el cobro real necesita una entrega; la UI se
  implementa y se prueba con contrato y datos sembrados.
- **ABI**: solo debe crecer con `getFees()`; se revisa el difusor.
