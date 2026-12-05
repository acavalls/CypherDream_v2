# Research: Catálogo: publicación, precio y baja (modernizado)

**Feature**: `014-catalogo-publicacion-precio` | **Date**: 2026-12-05

## 1. Propiedad permanente del identificador (P8 + decisión 2026-12-05)

- **Decisión**: `datasetOwner[bytes32]` se fija en el primer registro y no
  se borra en la baja; `datasetActive[bytes32]` marca la vigencia.
- **Rationale**: P8 exige unicidad global; la decisión del negocio
  (2026-12-05) añade que el primer registrante conserva el id para siempre
  y puede republicarlo. Un `delete` del struct no puede conservar el owner;
  por eso el owner vive en un mapping separado y el precio/id en
  `datasetById`, que sí se borra.
- **Alternativas**:
  - Mantener `datasetOwner` dentro del struct y no borrarlo: obliga a
    conservar precio/id obsoletos y complica las lecturas; rechazada.
  - Un registro global separado con `owner` y `active`: equivalente, pero
    más caro de gas y de migrar; se prefiere el mapping.
  - Permitir re-registro por cualquier vendedor tras la baja: contradice
    P8 y la decisión del negocio; rechazada.

## 2. Baja solo sin compras en curso (P10)

- **Decisión**: contador `datasetOpenPurchases[id]` incrementado al comprar
  y decrementado al cerrar (retirada o recuperación) solo si el saldo era
  > 0. La baja exige contador 0.
- **Rationale**: P10 (acta 2026-11-18) dice «retirable solo sin compras en
  curso; compras cerradas o recuperadas no bloquean». La guarda actual
  `transactionsHistory.length == 0` (Marketplace.sol:416-421) bloquea
  también las cerradas, porque la retirada no limpia el historial.
- **Alternativas**:
  - Iterar `transactionsHistory` y comprobar `transactionStatus.balance >
    0`: correcto pero O(n) y con más gas; el contador es O(1).
  - Limpiar el historial al cerrar: cambiaría el contrato de S-03/S-05 y
    las vistas de deals; rechazada.
  - Usar `transactionBalanceWithdraw` como flag de cierre: no cubre la
    recuperación ni el doble toque; el saldo > 0 es la condición real.

## 3. Outbox e idempotencia (A-06)

- **Decisión**: registro local duradero antes de enviar, estados
  `draft → sent → confirmed → synced/failed`, reintentos con backoff, API
  idempotente por `idempotencyKey` y orden on-chain
  `(blockNumber, logIndex)`, donde `logIndex` es el índice global del bloque
  (ethers lo expone como `Log.index`); `transactionIndex` viaja en el evento
  y se comprueba contra el recibo, pero no hace falta para ordenar.
- **Rationale**: A-06 exige atomicidad contrato/índice; la cadena es la
  fuente de verdad y el índice puede retrasarse. El outbox evita pérdidas
  si el índice cae o el usuario cierra la pestaña; la idempotencia evita
  duplicados; el orden evita retrocesos.
- **Alternativas**:
  - Indexer de eventos on-chain: más robusto a largo plazo, pero introduce
    un proceso continuo y no está en S-02; se pospone a S-10.
  - Escritura directa sin outbox: reproduce A-06; rechazada.
  - Cola en el servidor: requiere autenticación de sesión y un servicio
    más; el outbox local + API idempotente es suficiente para la demo.
  - IndexedDB: más capacidad y transacciones, pero requiere más código y
    no hay dependencia aprobada; `localStorage` versionado cubre el caso.

## 4. Autorización de metadatos y verificación on-chain

- **Decisión**: firma EIP-191 del propietario sobre un evento canónico
  (incluye `metadataHash` y la marca de orden); la API verifica la firma y
  el recibo on-chain (`tx.from`, evento, id, owner) antes de aplicar.
- **Rationale**: el contrato no almacena metadatos; sin firma, un tercero
  podría alterar metadatos ajenos o replayar un txHash con otro payload.
  La verificación on-chain impide que el índice acepte estados inventados.
- **Alternativas**:
  - Confiar en el cliente: riesgo de metadatos falsos; rechazada.
  - Autenticación por sesión/JWT: añade infraestructura y no ata los
    metadatos a la dirección on-chain; rechazada para S-02.
  - Firmar el JSON completo en vez del hash: más coste y tamaño; el hash
    es suficiente y permite enviar metadatos por separado.

## 5. Conversión exacta de precio (A-23/A-42)

- **Decisión**: `parseUnits(texto, 18)` de ethers sobre una cadena
  prevalidada (sin comas, exponentes ni signos; máximo 18 decimales;
  no vacía); `formatUnits` para mostrar.
- **Rationale**: A-23 exige conversión exacta por string; `parseUnits` no
  usa coma flotante y ya está en el stack aprobado (ethers). A-42 exige
  rechazar el precio vacío en el cliente nuevo (el legado lo publicaba
  como 0).
- **Alternativas**:
  - `Number`/`Math.pow`: reproduce A-23; rechazada.
  - `BigNumber` del legado: es el que causaba la desviación; rechazada.
  - Parser manual con `BigInt`: válido, pero duplica una utilidad ya
    probada; se prefiere `parseUnits` con validación previa.

## 6. Metadatos estándar (decisión 5)

- **Decisión**: genómica con `format` GA4GH (BAM/CRAM/VCF) y `sex` FHIR
  AdministrativeGender; imagen con `modality` DICOM (XR/PET), `anatomy`
  SNOMED CT y `device` FHIR Device. Los campos no mapeados (edad, país,
  resolución) son opcionales.
- **Rationale**: la decisión 5 mapea las taxonomías cerradas del legado a
  estándares del sector; el índice guarda códigos + sistema, no etiquetas
  propietarias. La licencia SNOMED CT está verificada para España
  (decisión 5).
- **Códigos propuestos**:
  - `format`: `BAM`, `CRAM`, `VCF` (genómica), `DICOM` (imagen).
  - `sex`: `male`, `female`, `other`, `unknown` (FHIR).
  - `modality`: `XR`, `PET` (DICOM).
  - `anatomy`: `Leg` → `30021000`, `Pancreas` → `15776009` (SNOMED CT;
    verificar en el navegador oficial antes de cerrar la tarea).
  - `device`: `manufacturer` Shimadzu / LG Biocare con FHIR Device;
    `type` opcional con sistema/código.
- **Alternativas**:
  - Mantener las etiquetas del legado: contradice la decisión 5; además
    el cliente legado queda intacto y conserva sus etiquetas.
  - Guardar solo texto libre: impide la búsqueda por códigos en S-06;
    rechazada.
  - Introducir un servidor de terminología: fuera de alcance; la tabla se
    versiona en el cliente y el API guarda el JSONB.

## 7. Historial del vendedor para «My datasets»

- **Decisión**: añadir `datasetsByOwnerHistory` append-only y
  `datasetKnownByOwner` para listar también los retirados desde la cadena.
- **Rationale**: `getOwnerDatasetsList` es la lista activa y la baja la
  vacía; sin historial, el cliente no puede mostrar los retirados si el
  índice está caído. La lista de historial conserva la propiedad del
  primer registrante y permite republicar.
- **Alternativas**:
  - Listar retirados desde el índice: depende de A-06 y de la
    disponibilidad del índice; rechazada para la vista del vendedor.
  - Guardar los ids retirados en `localStorage`: no es multi-dispositivo;
    rechazada.
  - No mostrar retirados: contradice la spec de «My datasets»; rechazada.

## 8. Pruebas

- **Decisión**: mantener el corredor nativo como árbitro (235 base),
  actualizar solo c02 y el master con citas, añadir Hardhat tests para el
  contrato nuevo, Vitest para el cliente y `node --test` para la API.
- **Rationale**: la constitución exige el árbitro; las pruebas nuevas
  cubren lo modernizado sin tocar los tests legados ajenos. Hardhat ya es
  el toolchain aprobado; `node --test` evita otra dependencia.
- **Alternativas**:
  - Sustituir el corredor por Hardhat: rompe la red congelada y el
    Principio II; rechazada.
  - Un solo marco de tests para todo: obliga a migrar la red congelada;
    rechazada.
  - Tests de API con Vitest: añade configuración y dependencia al paquete
    de API; `node --test` es suficiente.

## 9. Riesgos abiertos

- Verificación de los códigos SNOMED CT exactos (Leg/Pancreas) antes de
  cerrar la implementación.
- El outbox en `localStorage` se pierde si el usuario borra los datos del
  sitio; se documenta y la cadena sigue siendo la verdad.
- La firma de metadatos añade un prompt; se mitiga con estados claros y
  reintento.
- El master on-chain puede requerir regeneración; se decide tras revisar
  `escenario.js`.
- Los tests de API requieren PostgreSQL; se saltan con aviso si no está.
