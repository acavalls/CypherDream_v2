# Especificación de la feature: Catálogo: publicación, precio y baja

**Feature Branch**: `002-catalogo-publicacion-precio`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-02 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE del «catálogo» (registro on-chain, precio y baja) del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización (P8 unicidad global, P6 dataset retirado fuera del catálogo) se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA del comportamiento descrito. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: registro on-chain de datasets con precio, cambio de precio y baja del dataset, incluida la interacción del navegador con el índice durante la publicación.

**Fuera de alcance**: la receta física y el cifrado del dataset (S-07), el buscador (S-06), la compra y custodia (S-03), el cobro de comisiones (S-04), la entrega (S-05).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Publicar un dataset con precio (Prioridad: P1)

Un vendedor aprobado publica un dataset en el catálogo registrando, para un identificador derivado del directorio de partes cifradas, un precio en la moneda del mercado. La publicación no valida el precio: cualquier entero es aceptado, incluido el cero (producto gratuito). El precio vacío no se rechaza: publica un dataset de precio cero sin ningún aviso.

**Por qué esta prioridad**: sin publicación no hay catálogo ni mercado; es la operación fundacional del dominio.

**Prueba independiente**: publicar un dataset con precio normal, con precio 0 y con precio vacío desde la interfaz, y comprobar en cada caso qué queda registrado y qué muestra el catálogo; verificable con la batería c02-catalogo (20 tests) y el test de conversión del precio vacío (01-conversion).

**Escenarios de aceptación**:

1. **Dado** un vendedor aprobado, **cuando** publica un dataset con un identificador y un precio, **entonces** el registro queda creado con ese precio y el dataset es visible en el catálogo (Marketplace.sol:174-188; test c02-catalogo).
2. **Dado** un vendedor aprobado, **cuando** publica un dataset con precio 0, **entonces** la publicación prospera: el precio 0 es un producto gratuito legítimo (decisión de negocio P9, RC; Marketplace.sol:174-188 sin require de precio).
3. **Dado** un vendedor aprobado, **cuando** publica un dataset con el campo de precio VACÍO, **entonces** la publicación prospera y registra precio 0 sin ningún aviso al usuario (anomalía A-42: la conversión del navegador produce 0, no un valor inválido; congelado en test 01-conversion).

---

### Historia de usuario 2 — Unicidad del registro y precio global por identificador (Prioridad: P2)

El mismo vendedor no puede registrar dos veces el mismo identificador. Pero OTRO vendedor sí puede registrar el mismo identificador, y su registro SOBREESCRIBE el precio global asociado a ese identificador: el precio del dataset pasa a ser el del último registro, afectando también al dataset del primer vendedor.

**Por qué esta prioridad**: define la integridad del catálogo; la colisión de identificadores entre vendedores es uno de los hallazgos con mayor impacto económico congelado.

**Prueba independiente**: dos vendedores registran el mismo identificador con precios distintos y se comprueba qué precio gobierna las compras posteriores; el mismo vendedor reintenta su registro y se comprueba el rechazo.

**Escenarios de aceptación**:

1. **Dado** un vendedor con un dataset publicado, **cuando** intenta registrar de nuevo el mismo identificador, **entonces** la operación se revierte: la unicidad es por pareja (vendedor, identificador) (Marketplace.sol:178; test c02-catalogo, RN-08).
2. **Dado** dos vendedores distintos, **cuando** el segundo registra el mismo identificador que el primero, **entonces** la operación prospera y el precio GLOBAL del identificador queda sobrescrito con el precio del segundo (Marketplace.sol:184-185; anomalía A-09; test c02-catalogo, RN-08).

---

### Historia de usuario 3 — Cambiar el precio con compras en custodia (Prioridad: P2)

El vendedor puede cambiar el precio de su dataset en cualquier momento, incluso cuando existen compras en custodia pendientes de entrega. El cambio no afecta a esas compras: la entrega y el retiro se liquidan con el precio que estaba vigente en el momento de la compra.

**Por qué esta prioridad**: delimita el momento económico de verdad del sistema: el precio que cuenta es el de la compra, no el vigente.

**Prueba independiente**: comprar un dataset, cambiar su precio y comprobar que el retiro del vendedor paga el porcentaje del precio de COMPRA, no del nuevo.

**Escenarios de aceptación**:

1. **Dado** un dataset con una compra en custodia, **cuando** el vendedor cambia el precio, **entonces** el cambio prospera y la custodia existente no se ve afectada (Marketplace.sol:275-282; test c02-catalogo, RN-10).
2. **Dado** una compra realizada a precio X y un precio posteriormente cambiado, **cuando** se liquida la compra (retiro del vendedor), **entonces** se paga el porcentaje de X, el precio de compra, no el vigente (test c02-catalogo y c05-retiro, RN-10).

---

### Historia de usuario 4 — Baja del dataset y vida posterior del identificador (Prioridad: P2)

El vendedor puede dar de baja su dataset solo si no tiene compras pendientes (historial vacío). La baja reordena su catálogo personal moviendo la última entrada al hueco. Tras la baja, el identificador sigue siendo comprable por cualquier cuenta: el registro queda borrado, su precio leído es cero, la compra prospera con devolución íntegra del pago y se crea una operación fantasma sin posibilidad de entrega.

**Por qué esta prioridad**: la «compra de un dataset inexistente» es el hallazgo más contraintuitivo del dominio catálogo y está congelado con tres tests.

**Prueba independiente**: dar de baja un dataset con historial vacío y con historial ocupado; tras la baja, intentar comprar el identificador y comprobar la devolución íntegra y la creación de la operación fantasma.

**Escenarios de aceptación**:

1. **Dado** un vendedor con historial de compras vacío, **cuando** da de baja su dataset, **entonces** la baja prospera y su catálogo personal se reordena moviendo la última entrada al hueco (Marketplace.sol:361; test c02-catalogo, RN-11, reordenación [W3, W1]).
2. **Dado** un vendedor con al menos una compra pendiente de liquidar, **cuando** intenta dar de baja su dataset, **entonces** la operación se revierte: la baja exige historial vacío (Marketplace.sol:361; test c02-catalogo, RN-11).
3. **Dado** un dataset dado de baja, **cuando** una cuenta lo compra, **entonces** la compra PROSPERA: el precio leído es 0, el pago se devuelve íntegro en la misma transacción y se crea una operación fantasma sin posibilidad de entrega ni recuperación (anomalía A-03; test c02-catalogo, RN-12, tres tests congelados).

---

### Historia de usuario 5 — Publicación y índice de búsqueda sin atomicidad (Prioridad: P3)

La publicación del dataset toca dos destinos sin atomicidad: el registro on-chain y el índice de búsqueda. Si el segundo falla, no hay reintento ni deshacer: el dataset queda registrado con precio pero invisible en el buscador. El índice nunca se depura: los datasets dados de baja permanecen en él.

**Por qué esta prioridad**: es la capa de visibilidad del catálogo; su comportamiento sin manejo de fallos está documentado tal cual y el índice actual está extinto, por lo que esta historia sirve de contrato de reemplazo.

**Prueba independiente**: publicar un dataset y comprobar la doble escritura (registro e índice); forzar el fallo del índice y comprobar que el registro on-chain persiste sin aviso; dar de baja un dataset y comprobar que el índice no se depura.

**Escenarios de aceptación**:

1. **Dado** un vendedor publicando un dataset, **cuando** la publicación prospera, **entonces** el sistema escribe en el registro on-chain Y en el índice de búsqueda como dos pasos independientes, sin atomicidad entre ambos (anomalía A-06; client/src/components/Forms.js:182-191).
2. **Dado** un fallo en la escritura del índice durante la publicación, **cuando** el registro on-chain ya se ha confirmado, **entonces** no existe manejo del fallo: el dataset queda publicado y fuera del buscador, sin aviso ni reintento (anomalía A-06; Forms.js:182-191).
3. **Dado** un dataset dado de baja, **cuando** se consulta el índice de búsqueda, **entonces** el índice NO se depura: el dataset retirado permanece listado (client/src/components/Forms.js:185).

---

### Casos límite

- ¿Qué ocurre cuando el precio publicado es 0? → La publicación prospera: es un producto gratuito legítimo (P9).
- ¿Qué ocurre cuando el campo de precio llega VACÍO? → La conversión produce 0 y la publicación registra un dataset gratuito sin aviso (A-42, congelado en 01-conversion).
- ¿Qué ocurre cuando el mismo vendedor registra dos veces el mismo identificador? → La operación se revierte (Marketplace.sol:178).
- ¿Qué ocurre cuando OTRO vendedor registra el mismo identificador? → Prospera y su precio pisa el precio global del identificador (A-09, Marketplace.sol:184-185).
- ¿Qué ocurre cuando se cambia el precio con compras en custodia? → El cambio prospera y las custodias se liquidan con el precio de compra (RN-10).
- ¿Qué ocurre cuando se intenta la baja con historial ocupado? → La operación se revierte (Marketplace.sol:361, RN-11).
- ¿Qué ocurre cuando se compra un dataset dado de baja? → Compra con precio 0, devolución íntegra y operación fantasma sin entrega posible (A-03, RN-12).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE permitir a un vendedor aprobado registrar un dataset identificándolo con el hash del directorio de partes cifradas y fijando un precio, sin validación del valor del precio (Marketplace.sol:174-188; test c02-catalogo).
- **FR-002**: El sistema DEBE aceptar el precio 0 como publicación legítima de un producto gratuito, sin aviso ni restricción (decisión de negocio P9, RC; Marketplace.sol:174-188).
- **FR-003**: El sistema DEBE publicar, ante un campo de precio VACÍO, un dataset de precio 0 sin ningún aviso al usuario (anomalía A-42; test 01-conversion; corrige el dato de A-08: no produce valor inválido, produce 0).
- **FR-004**: El sistema DEBE impedir que el mismo vendedor registre dos veces el mismo identificador, revirtiendo la operación (Marketplace.sol:178; test c02-catalogo, RN-08).
- **FR-005**: El sistema DEBE permitir que OTRO vendedor registre el mismo identificador y DEBE sobrescribir el precio global del identificador con el de ese registro (Marketplace.sol:184-185; anomalía A-09; test c02-catalogo, RN-08).
- **FR-006**: El sistema DEBE permitir cambiar el precio del dataset en cualquier momento, incluso con compras en custodia, sin afectar a las custodias existentes (Marketplace.sol:275-282; test c02-catalogo, RN-10; test c05-retiro: el retiro paga el porcentaje del precio de compra).
- **FR-007**: El sistema DEBE exigir historial de compras vacío para dar de baja un dataset, revirtiendo la operación en caso contrario (Marketplace.sol:361; test c02-catalogo, RN-11).
- **FR-008**: El sistema DEBE reordenar el catálogo personal del vendedor tras la baja moviendo la última entrada al hueco dejado (test c02-catalogo, reordenación [W3, W1]).
- **FR-009**: El sistema DEBE dejar un dataset dado de baja COMPRABLE: el registro borrado se lee con precio 0, la compra prospera con devolución íntegra en la misma transacción y se crea una operación fantasma sin posibilidad de entrega ni recuperación (anomalía A-03; test c02-catalogo, RN-12, tres tests congelados).
- **FR-010**: El sistema DEBE escribir la publicación en el registro on-chain y en el índice de búsqueda como dos pasos independientes, sin atomicidad y sin manejo del fallo del índice (anomalía A-06; client/src/components/Forms.js:182-191).
- **FR-011**: El sistema DEBE mantener el dataset retirado en el índice de búsqueda: el índice nunca se depura (client/src/components/Forms.js:185).
- **FR-012**: El índice de búsqueda del despliegue actual está EXTINTO (acta de cierre 2026-12-01 §2.5): el comportamiento de las dos escrituras (FR-010 y FR-011) se documenta como CONTRATO DE REEMPLAZO para el índice futuro, no como sistema vivo.

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-03, A-06, A-09, A-42 y A-24 (rastro histórico). A-08 está CERRADA (actualización 2026-11-18): el precio 0 es funcionalidad legítima (P9) y el dato del precio vacío quedó corregido por A-42; el resto de su hallazgo (sin validación de precio) vive en FR-001/FR-002. Ninguna anomalía abierta se corrige en esta fase (constitución, Principio III).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. La unicidad de registro debe ser GLOBAL por identificador (un solo propietario por dataset); la actual por pareja (vendedor, identificador) diverge (acta 2026-11-18, P8, RC).
2. Un dataset retirado NO debe estar disponible en el catálogo; hoy el índice nunca se depura (acta 2026-11-18, P6, RG).

### Entidades clave

- **Dataset (registro)**: pareja (vendedor, identificador) con precio; el precio es GLOBAL por identificador y el último registro lo sobrescribe.
- **Identificador**: hash del directorio de partes cifradas del dataset; su receta física es dominio de S-07.
- **Catálogo personal del vendedor**: lista de identificadores del vendedor; las bajas reordenan moviendo la última entrada al hueco.
- **Historial de compras**: compras pendientes de liquidar de un dataset; vacío es condición para la baja.
- **Operación fantasma**: operación creada al comprar un dataset dado de baja: pago devuelto íntegro, sin entrega ni recuperación posibles.
- **Índice de búsqueda**: segunda escritura de la publicación, sin atomicidad con el registro; extinto en el despliegue actual, documentado como contrato de reemplazo.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 20 tests de caracterización de c02-catalogo permanecen en verde sin modificación de código de producción.
- **SC-002**: Los tests de frontera de precio de c03-compra permanecen en verde sin modificación de código de producción.
- **SC-003**: El caso C5 del golden master del cliente se reproduce con sus valores congelados sin modificación de código de producción.
- **SC-004**: Los pasos de publicación y baja del golden master on-chain se reproducen byte a byte (saldos en wei) sin modificación de código de producción.
- **SC-005**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
- Las decisiones P8 y P6 se ejecutarán en la fase de modernización, no en esta: su inclusión aquí es solo de contexto.
- El comportamiento del índice extinto (FR-012) se documenta como contrato de reemplazo: define lo que el reemplazo DEBE observar del comportamiento histórico (doble escritura sin atomicidad, índice sin depurar), no prescribe la tecnología del reemplazo.
