# Research: Compra, custodia y pago (modernizado)

Fecha: 2026-12-05. Resuelve las incógnitas del `Technical Context` de
`plan.md` antes de fijar el diseño. Cada decisión cita su evidencia o su
decisión de negocio.

## 1. Verificación de propiedad on-chain (A-04)

- **Pregunta**: ¿dónde se verifica que el `owner` indicado en la compra es
  el propietario real del dataset?
- **Opciones**:
  - (a) Solo en el cliente, leyendo `getDatasetOwner` antes de enviar.
  - (b) Solo en el contrato, con un `require`.
  - (c) Ambas (contrato como garantía; cliente como UX temprana).
- **Decisión**: **(c)**. El contrato añade
  `require(dataOwner[owner][id] == true)` en `purchaseDataset`
  (`Marketplace.sol:311-355`); el cliente, además, compara el `owner` del
  índice con `getDatasetOwner(id)` y bloquea si divergen.
- **Evidencia**: `dataOwner` es la fuente de verdad del modificador
  `onlyDataOwner` (`Marketplace.sol:99-102`) y de
  `withdrawTransactionBalance` (`Marketplace.sol:367-390`). Para un dataset
  activo, el propietario registrado es el único con
  `dataOwner[owner][id] == true` (`registerDataset`, `Marketplace.sol:241-267`;
  `removeDataset` lo pone a `false`, `Marketplace.sol:468-470`).
- **Por qué (c)**: el cliente no es una frontera de seguridad; el contrato
  sí. La lectura previa evita un prompt de wallet que revertiría y da un
  mensaje claro.
- **Decisión amparada**: A-04 («en modernización, verificación de propiedad
  on-chain antes de pagar», `registro-de-anomalias.md:110-125`).

## 2. Fuente del importe y exactitud en wei (A-04 + A-33)

- **Pregunta**: ¿de dónde sale el `value` de la compra y cómo se evita el
  error de coma flotante (A-23)?
- **Decisión**: el `value` es el **precio on-chain en wei entero**
  (`getDatasetPrice(id)`), tras comprobar que coincide con el `price_wei`
  entero del índice derivado (`datasets.price_wei NUMERIC(78,0)`,
  `catalog-api/migrations/001_init.sql:1-14`). Si divergen, se bloquea la
  compra y se pide recargar; no se hace aritmética con decimales en la
  ruta de compra.
- **Evidencia**: el índice guarda el precio como entero de 78 dígitos; el
  contrato lo recibe como `uint256` (`getDatasetPrice`,
  `Marketplace.sol:719-724`). El legado multiplicaba en coma flotante
  (`GenomicsForm.js:233`), causa de RN-23/A-23; la compra modernizada no lo
  repite.
- **Frontera**: la conversión ETH↔wei como dominio y el reparto de
  comisiones son S-04 (Fase 5); aquí solo se consume el entero.
- **Decisión amparada**: A-04 (fuente autenticada) y A-33/P7 (reglas de
  dinero preservadas).

## 3. Recuperación de la clave pública del comprador (`ethers` 6)

- **Pregunta**: ¿cómo se deduce la clave pública de la transacción de
  compra en el cliente nuevo, y en qué formato se registra?
- **Decisión**:
  1. Tras confirmar, obtener la transacción con
     `provider.getTransaction(hash)` (devuelve `r/s/v`/`yParity`,
     `nonce`, `gasLimit`, `to`, `value`, `data`, `chainId`).
  2. Reconstruir la transacción firmada con `ethers.Transaction.from({...})`
     y calcular su hash sin firmar (`unsignedHash`).
  3. `ethers.Signature.recoverPublicKey(unsignedHash, signature)` y
     serializar `publicKey` quitando el prefijo `0x` (65 bytes sin
     comprimir, hex), que es el formato que usaba el legado
     (`pubkey.toString('hex')`, `GenomicsForm.js:263`) y que consume la
     entrega ECIES (S-05).
  4. Si `getPublicKey(account) != ""`, omitir el registro (RN-21).
- **Evidencia**: el legado reconstruye la TX y usa
  `getSenderPublicKey()` (`GenomicsForm.js:247-265`); el contrato no
  verifica criptográficamente la cadena, solo exige compra previa y
  registro único (`Marketplace.sol:477-486`). El formato de la cadena no
  está impuesto por el contrato (los tests congelados usan una cadena
  ficticia, `c03-compra.test.js:277`), pero S-05 necesitará el formato
  ECIES.
- **Riesgo/fallback**: si la reconstrucción falla (nodo sin datos de
  firma), la compra sigue siendo válida; la UI avisa que la clave no se
  registró y el comprador podrá recuperar (S-05). Se cubre con test de la
  lib y con la validación manual.
- **Decisión amparada**: A-02/P4 (unificar el registro en ambos caminos).

## 4. ¿Cambia el ABI del contrato?

- **Pregunta**: ¿hay que regenerar `client-v2/src/lib/marketplace-abi.json`?
- **Decisión**: **No**. `purchaseDataset(bytes32,address)` conserva su
  firma; no se añaden funciones ni eventos. La guarda A-04 es interna.
- **Evidencia**: `Marketplace.sol:311-355`; el ABI del cliente ya contiene
  `purchaseDataset`, `registerPublicKey`, `getPublicKey`,
  `getDatasetOwner`, `getDatasetPrice`, `isDatasetActive` y
  `getWithdrawalCheckpointStartBuyer` (`client-v2/src/lib/marketplace-abi.json`).
- Si en implementación se añadiera cualquier getter/evento, se compila
  (`npm run compile`) y se actualiza el JSON como en S-02 (T010 de
  `specs/014-.../tasks.md:82-83`).

## 5. Impacto en el golden master on-chain

- **Pregunta**: ¿hay que regenerar `master-contrato.json`?
- **Decisión**: **Sí**, porque la guarda A-04 añade una lectura de estado y
  cambia el `gasUsed` del paso de compra y, con él, el saldo final de las
  cuentas que pagan ese gas (owner y comprador). Los importes económicos
  (precio, sobrante, custodia, retiro del vendedor) y el resultado de cada
  paso no cambian. Se regenera con `node generar.js` citando A-04.
- **Evidencia**: el master registra `gasUsed` por paso
  (`master-contrato.json:64-71`); el árbitro exige que sus valores
  correspondan a la ejecución real (`harness.js:50-70`).
- **Alternativa descartada**: fijar el gas a mano; el golden master se
  genera, no se edita.

## 6. Cómo probar la compra en el cliente sin buscador (S-06)

- **Pregunta**: si S-06 (búsqueda) aún no existe, ¿cómo llega el comprador
  al dataset?
- **Decisión**: ruta `/marketplace/:id` (detalle por identificador) y una
  entrada por identificador en `Marketplace.tsx`. El buscador de S-06
  enlazará a esta misma ruta.
- **Evidencia**: el índice ya ofrece `GET /catalog-api/datasets/:id`
  (`catalog-api/src/server.js:140-143`); S-02 ya tiene validación de
  identificador (`client-v2/src/lib/identifier.ts`).

## 7. Estados de error y fronteras

- Comprador = propietario: se deshabilita la compra (no tiene sentido
  comprarse a sí mismo) con mensaje claro.
- Dataset inactivo/retirado: se deshabilita (P6/A-03); el contrato revierte
  igualmente.
- Wallet desconectada/red incorrecta: se deshabilita y se remite a la
  conexión (A-18, spec 012).
- Precio 0: la compra con `value = 0` es válida si el contrato acepta
  `msg.value >= 0`; se preserva P9 (precio 0 legítimo).
- Recompra del mismo trío: el contrato revierte (RN-16); la UI muestra el
  error y, si aplica, remite a la recuperación (S-05).

## 8. Riesgos abiertos

- La entrega ECIES y el formato exacto de clave se validan de verdad en
  S-05; aquí se conserva el formato del legado.
- El `gasUsed` del master depende del compilador (Solidity 0.8.24/Hardhat);
  se regenera con el mismo toolchain que el resto.
- `eth_getTransactionByHash` debe devolver `r/s/v`; Hardhat lo hace. En una
  red real, algunos proveedores pueden omitir campos; se documenta el
  fallback.
