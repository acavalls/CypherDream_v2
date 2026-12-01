# Especificación de la feature: Compra, custodia y pago

**Feature Branch**: `003-compra-custodia-pago`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-03 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «compra, custodia y pago» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización (P4 arreglo del camino DICOM, fuente de pago nueva) se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA del comportamiento descrito. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: el pago de un dataset por un comprador: límite del importe, custodia, acceso concedido, reloj de recuperación arrancado, registro de clave pública y el origen del importe ofrecido.

**Fuera de alcance**: el cobro del dinero por el vendedor y las comisiones (S-04), la entrega de claves y la recuperación (S-05), la búsqueda que produce identificador/propietario/precio (S-06), la frontera temporal como dominio (S-08).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Pagar por un dataset (Prioridad: P1)

Un comprador paga por un dataset enviando un importe que, como mínimo, alcance el precio registrado. Si envía menos, la compra se rechaza sin mover dinero (solo paga el gas). Si envía el precio exacto, no se le devuelve nada. Si envía más, el sobrante se le devuelve en la misma transacción. La custodia que se crea registra el PRECIO del dataset, no lo que el comprador pagó de más.

**Por qué esta prioridad**: es la transacción económica central del mercado; sus tres fronteras (menor, exacto, mayor) están congeladas con datos wei a wei.

**Prueba independiente**: comprar un dataset enviando menos, exacto y más que el precio, y comprobar en cada caso el saldo del comprador, el estado de la custodia y la prosperidad o rechazo de la transacción; verificable con c03-compra (14 tests) y los pasos X/Y/Z del golden master on-chain.

**Escenarios de aceptación**:

1. **Dado** un dataset con precio 2 ETH, **cuando** el comprador envía menos del precio (1.9999 ETH), **entonces** la compra se revierte, no se mueve dinero y el comprador solo pierde el coste de gas (Marketplace.sol:236-243; test c03-compra, RN-14).
2. **Dado** un dataset con precio 2 ETH, **cuando** el comprador envía el precio exacto, **entonces** la compra prospera, no se devuelve nada y el saldo final del comprador es su saldo previo menos 2 ETH menos el gas consumido (test c03-compra, RN-14).
3. **Dado** un dataset con precio 2 ETH, **cuando** el comprador envía 2049999999999999700 wei (el importe que el cliente calcula por «2.05»), **entonces** la compra prospera y el sobrante de 49999999999999700 wei se devuelve al comprador en la misma transacción (test c03-compra, RN-14; conversión documentada en S-04).
4. **Dado** una compra que paga 2.5 ETH por un dataset de precio 2 ETH, **cuando** se consulta la custodia creada, **entonces** la custodia registra 2 ETH: el PRECIO, no lo pagado (test c03-compra, RN-17).

---

### Historia de usuario 2 — El pago confiere acceso inmediato y arranca el reloj de recuperación (Prioridad: P1)

Al pagar, el comprador obtiene acceso inmediato al dataset: su marca de comprador se activa y el identificador entra en su lista personal en el mismo bloque. Además, el reloj que habilita su recuperación futura arranca en el pago: el punto de control es el momento del bloque del pago.

**Por qué esta prioridad**: define el efecto contractual inmediato del pago y el origen del segundo reloj del sistema; ambos son condiciones previas de todo el dominio de entrega (S-05).

**Prueba independiente**: comprar un dataset en un momento conocido y comprobar que el comprador ya puede identificarse como tal en el mismo bloque y que su punto de control de recuperación coincide con el momento del pago.

**Escenarios de aceptación**:

1. **Dado** un pago que prospera, **cuando** se consulta la marca de comprador del dataset en el mismo bloque, **entonces** ya está activa (1) y el identificador ya está en la lista personal del comprador (Marketplace.sol:236-243; test c03-compra, RN-18).
2. **Dado** un pago confirmado en el momento t=3200, **cuando** se consulta el punto de control de recuperación del comprador, **entonces** vale 3200: el reloj arranca EN EL PAGO (test c03-compra, RN-19).

---

### Historia de usuario 3 — Registro de la clave pública del comprador (Prioridad: P2)

La clave pública del comprador se deduce de la firma de su transacción de compra y se registra ON-CHAIN una sola vez en la vida de la cuenta: no es rotable. El registro solo es posible para quien ya ha comprado: sin compra previa, la operación se revierte. Además, solo el camino GENOMICS de la aplicación realiza este registro al comprar; el camino DICOM no lo hace.

**Por qué esta prioridad**: la clave pública es el ancla criptográfica de la entrega de claves (S-05); su registro único, no rotable y condicionado a compra es un comportamiento congelado con impacto directo en la entrega.

**Prueba independiente**: comprar y comprobar que la clave pública deducida queda registrada; intentar registrarla sin compra previa y comprobar el rechazo; intentar rotarla tras una compra y comprobar que no se puede.

**Escenarios de aceptación**:

1. **Dado** una compra que prospera por el camino GENOMICS, **cuando** se consulta la clave pública registrada del comprador, **entonces** coincide con la deducida de la firma de su transacción de compra (test c03-compra, RN-21).
2. **Dado** una cuenta sin ninguna compra previa, **cuando** intenta registrar su clave pública, **entonces** la operación se revierte: el registro exige haber comprado (test c03-compra, RN-21; riesgo R18).
3. **Dado** una cuenta con clave pública ya registrada, **cuando** intenta registrar una clave distinta, **entonces** la operación no puede rotarla: la clave queda fijada de por vida (test c03-compra, RN-21).
4. **Dado** una compra por el camino DICOM, **cuando** se consulta la clave pública registrada del comprador, **entonces** NO se ha registrado: el camino DICOM no registra la clave al comprar (anomalía A-02; contradicción 01).

---

### Historia de usuario 4 — Comprar a un propietario equivocado congela el dinero (Prioridad: P2)

El pago liga la custodia al propietario que diga el índice, SIN verificar que ese propietario sea el real del dataset. Comprar a un propietario erróneo PROSPERA: el retiro de ese erróneo se revierte, el propietario real retira 0, y el dinero queda congelado.

**Por qué esta prioridad**: es el hallazgo económico más severo del dominio de compra (dinero irrecuperable) y está congelado con tres tests.

**Prueba independiente**: comprar un dataset indicando un propietario erróneo y comprobar que la compra prospera, que el retiro del erróneo se revierte y que el retiro del propietario real paga 0.

**Escenarios de aceptación**:

1. **Dado** un dataset con propietario real R, **cuando** un comprador paga indicando como propietario E (distinto de R), **entonces** la compra PROSPERA y la custodia queda ligada a E (Marketplace.sol:236-243; test c03-compra, RN-15; anomalía A-04).
2. **Dado** una custodia ligada al propietario erróneo E, **cuando** E intenta retirar, **entonces** su retiro se revierte: no es el propietario del dataset (test c03-compra, RN-15).
3. **Dado** la misma custodia ligada a E, **cuando** el propietario real R intenta retirar, **entonces** retira 0: el dinero queda congelado sin camino de salida (test c03-compra, RN-15; anomalía A-04, tres tests congelados).

---

### Historia de usuario 5 — El importe ofrecido lo fija el índice, no el contrato (Prioridad: P3)

El importe que el comprador ofrece en el formulario de compra lo determina el índice de búsqueda (el precio que este muestra), no el contrato: el contrato solo valida que el importe alcance su precio registrado. El índice actual está extinto; la fuente de pago futura es una decisión de diseño de la modernización.

**Por qué esta prioridad**: delimita la frontera de responsabilidad entre índice y contrato; hoy es la puerta por donde entra la divergencia del precio global pisado (S-02, A-09).

**Prueba independiente**: consultar el precio mostrado por el índice y el precio registrado on-chain del mismo dataset; comprar con el importe del índice y comprobar que el contrato solo valida el mínimo.

**Escenarios de aceptación**:

1. **Dado** un dataset cuyo precio en el índice difiere del precio registrado, **cuando** el comprador envía el importe que ofrece el índice, **entonces** el contrato solo valida que alcance el precio registrado: si lo alcanza, la compra prospera (Marketplace.sol:236-243; test c03-compra, RN-41; anomalía A-04).
2. **Dado** que el índice está EXTINTO (acta de cierre 2026-12-01 §2.5), **cuando** se diseña el reemplazo, **entonces** el comportamiento documentado (el índice fija el importe ofrecido; el contrato valida el mínimo) es el CONTRATO DE REEMPLAZO que la nueva fuente de pago debe observar.

---

### Casos límite

- ¿Qué ocurre cuando el pago es menor que el precio? → La compra se revierte sin mover dinero; el comprador solo pierde gas (RN-14).
- ¿Qué ocurre cuando el pago es exacto? → Prospera sin devolución; saldo = previo − precio − gas (RN-14).
- ¿Qué ocurre cuando el pago es mayor? → Prospera con devolución del sobrante en la misma transacción; la custodia registra el precio, no lo pagado (RN-14/RN-17).
- ¿Qué ocurre cuando se compra a un propietario erróneo? → La compra prospera; su retiro revierte; el propietario real retira 0: dinero congelado (A-04, RN-15).
- ¿Qué ocurre cuando la misma cuenta ya compró el mismo dataset al mismo vendedor? → La recompra se revierte: la compra es única por trío (vendedor, dataset, comprador); tras una recuperación vuelve a ser posible (RN-16; c03 y c06).
- ¿Qué ocurre cuando una cuenta sin compras intenta registrar clave pública? → La operación se revierte (RN-21).
- ¿Qué ocurre cuando una cuenta con clave registrada intenta rotarla? → No puede: la clave no es rotable (RN-21).
- ¿Qué ocurre cuando se compra por el camino DICOM? → La clave pública NO se registra al comprar (A-02).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE exigir que el importe pagado alcance el precio registrado del dataset; con un importe menor, la compra DEBE revertirse sin mover dinero (Marketplace.sol:236-243; test c03-compra, RN-14: pagar 1.9999 ETH revierte y solo cuesta gas).
- **FR-002**: El sistema DEBE aceptar el pago exacto sin devolución alguna; el saldo final del comprador es su saldo previo menos el precio menos el gas consumido (test c03-compra, RN-14).
- **FR-003**: El sistema DEBE devolver el sobrante al comprador en la misma transacción cuando el importe supera el precio; con el importe que el cliente envía por «2.05» (2049999999999999700 wei), el sobrante devuelto es 49999999999999700 wei (test c03-compra, RN-14; la conversión del importe es dominio de S-04).
- **FR-004**: El sistema DEBE registrar en la custodia el PRECIO del dataset, no el importe pagado: pagar 2.5 ETH por un dataset de 2 ETH crea una custodia de 2 ETH (test c03-compra, RN-17).
- **FR-005**: El sistema DEBE ligar la custodia al propietario que indique la operación de compra SIN verificar que sea el propietario real: la compra a un propietario erróneo prospera, su retiro se revierte y el propietario real retira 0, quedando el dinero congelado (Marketplace.sol:236-243; test c03-compra, RN-15, tres tests; anomalía A-04).
- **FR-006**: El sistema DEBE impedir la segunda compra del mismo trío (vendedor, dataset, comprador) mientras exista; tras una recuperación del comprador, la recompra DEBE volver a ser posible (test c03-compra y c06-recuperacion, RN-16).
- **FR-007**: El sistema DEBE conferir el acceso al dataset EN EL PAGO: la marca de comprador del dataset se activa y el identificador entra en la lista personal del comprador en el mismo bloque del pago (test c03-compra, RN-18).
- **FR-008**: El sistema DEBE fijar el punto de control de recuperación del comprador en el momento del bloque del pago: pagar en t=3200 deja el punto de control en 3200 (test c03-compra, RN-19).
- **FR-009**: El sistema DEBE registrar la clave pública del comprador deducida de la firma de su transacción de compra, UNA sola vez en la vida de la cuenta; el registro sin compra previa DEBE revertirse y la clave registrada NO es rotable (test c03-compra, RN-21; riesgo R18).
- **FR-010**: El sistema DEBE tomar el importe ofrecido del índice de búsqueda y NO del contrato; el contrato solo valida que el importe alcance el precio registrado (test c03-compra, RN-41; anomalía A-04).
- **FR-011**: El camino GENOMICS de la aplicación DEBE registrar la clave pública del comprador al comprar; el camino DICOM NO DEBE registrarla (anomalía A-02; contradicción 01).
- **FR-012**: El índice que fija el importe ofrecido está EXTINTO (acta de cierre 2026-12-01 §2.5): el comportamiento de FR-010 se documenta como CONTRATO DE REEMPLAZO para la fuente de pago futura, cuya tecnología es decisión de diseño de la modernización.

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-02, A-04 y A-33 (mitad de dinero: la conversión del importe ofrecido; su otra mitad, la del cobro, vive en S-04). Ninguna se corrige en esta fase (constitución, Principio III).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. El camino DICOM es vía viva y hay que arreglarlo: el registro de clave pública al comprar debe unificarse (acta 2026-11-18, P4, RC).
2. La fuente que fija el importe ofrecido en la compra será rediseñada junto con el reemplazo del índice extinto (acta de cierre 2026-12-01 §2.5).

### Entidades clave

- **Custodia**: dinero retenido por el contrato desde el pago; registra el PRECIO del dataset y queda ligada al propietario que indique la compra, sin verificación.
- **Compra (trío)**: pareja (comprador, dataset) en el catálogo de un vendedor; única por trío; se deshace con la recuperación (S-05).
- **Marca de comprador**: condición de acceso al dataset conferida en el pago; se desactiva con la recuperación.
- **Punto de control de recuperación**: momento del bloque del pago; origen del reloj que habilita la recuperación del comprador (S-05/S-08).
- **Clave pública del comprador**: deducida de la firma de la transacción de compra; única en la vida, no rotable, solo en el camino GENOMICS.
- **Importe ofrecido**: valor enviado en la compra; lo fija el índice (hoy extinto), el contrato solo valida el mínimo.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 14 tests de caracterización de c03-compra permanecen en verde sin modificación de código de producción.
- **SC-002**: Los pasos de compra del golden master on-chain (compra X a 2.05, compra Y exacta, compra Z fantasma) se reproducen byte a byte (saldos en wei) sin modificación de código de producción.
- **SC-003**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- La conversión ETH↔wei del importe ofrecido (por qué «2.05» produce 2049999999999999700) es dominio de S-04: aquí se cita como dato congelado de frontera, no se especifica.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
- Las decisiones P4 y de fuente de pago se ejecutarán en la fase de modernización, no en esta: su inclusión aquí es solo de contexto.
