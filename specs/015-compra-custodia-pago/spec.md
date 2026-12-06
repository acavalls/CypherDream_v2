# Especificación de la feature: Compra, custodia y pago (modernizado)

**Feature Branch**: `015-compra-custodia-pago`

**Created**: 2026-12-05

**Status**: Draft

**Input**: Fase 4 del plan de modernización
(`plan-de-modernizacion.md:65`): S-03 Compra, custodia y pago, aterrizando
las decisiones **A-02/P4** (la compra por DICOM debe registrar la clave
pública: vía comercial viva), **A-04** (verificación de propiedad on-chain
antes de pagar y fuente de pago autenticada) y **A-33** (reglas de dinero y
custodia confirmadas tal cual), y apoyándose en **A-03/P6** (un dataset
retirado no se puede comprar), ya aterrizada en el contrato durante S-02.
El dominio lo delimita la spec inversa
`specs/003-compra-custodia-pago/spec.md`, que es su contrato de origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el
comportamiento MODERNIZADO de la compra. Cada cambio respecto de lo
congelado cita la decisión de negocio que lo autoriza (constitución,
Principio I). El comportamiento que no cambia se preserva tal cual y sigue
congelado por el árbitro.

**Alcance**: la compra de un dataset desde el catálogo moderno: importe en
wei exacto tomado del índice derivado (no del extinto Firebase), custodia,
concesión de acceso, arranque del reloj de recuperación, verificación de
propiedad on-chain antes de pagar, registro único de la clave pública del
comprador en ambos caminos de compra, unicidad por trío y recompra tras
recuperación.

**Fuera de alcance**: el cobro del vendedor y las comisiones (S-04), la
entrega de IV/clave y la recuperación (S-05), el buscador que produce el
resultado de búsqueda (S-06), la receta física e IPFS/cifrado (S-07), la
lógica de plazos como dominio (S-08; aquí solo se FIJA el punto de
control), la infraestructura (S-10) y el cliente legado `client/`, que no
se toca (estrangulamiento; su red congelada permanece intacta).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Pagar un dataset con el importe correcto y una custodia fiel al precio (Prioridad: P1)

Un comprador, desde el catálogo moderno, paga un dataset enviando un
importe en wei que como mínimo alcanza el precio registrado. El importe
ofrecido se toma del índice derivado en wei (valor entero exacto, sin
pasar por coma flotante). Si envía menos, la compra revierte sin mover
dinero. Si envía el precio exacto, no se le devuelve nada. Si envía más, el
sobrante se le devuelve en la misma transacción. La custodia registra el
PRECIO del dataset, no lo pagado.

**Por qué esta prioridad**: es la transacción económica central del
mercado; sus tres fronteras (menor, exacto, mayor), la custodia y la
devolución del sobrante están congeladas wei a wei y son el corazón de
S-03.

**Prueba independiente**: comprar desde el cliente nuevo un dataset del
catálogo enviando menos, exacto y más que el precio, y comprobar en cada
caso el saldo del comprador, la custodia y la prosperidad o rechazo de la
transacción; más los tests congelados c03-compra (16) y el master
on-chain de compras.

**Escenarios de aceptación**:

1. **Dado** un dataset activo con precio `2 ETH`, **cuando** el comprador
   envía `1.999999999999999999 ETH`, **entonces** la compra revierte sin
   mover dinero y solo se pierde el gas (SIN CAMBIO; RN-14;
   `c03-compra.test.js:49`).
2. **Dado** un dataset activo con precio `2 ETH`, **cuando** el comprador
   envía exactamente `2 ETH`, **entonces** la compra prospera sin
   devolución (SIN CAMBIO; RN-14; `c03-compra.test.js:66`).
3. **Dado** un dataset activo con precio `2 ETH`, **cuando** el comprador
   envía `2.05 ETH` (el importe ofrecido por el índice), **entonces** la
   compra prospera y el sobrante de `0.05 ETH` se devuelve en la misma
   transacción (SIN CAMBIO; RN-14; `c03-compra.test.js:111`).
4. **Dado** una compra que paga `2.5 ETH` por un dataset de precio `2 ETH`,
   **cuando** se consulta la custodia creada, **entonces** la custodia
   registra `2 ETH`: el PRECIO, no lo pagado (SIN CAMBIO; RN-17;
   `c03-compra.test.js:132`).
5. **Dado** un dataset del catálogo, **cuando** el cliente prepara la
   compra, **entonces** el importe ofrecido sale del `price_wei` entero del
   índice derivado (`catalog-api`, `price_wei NUMERIC(78,0)`), no del
   índice Firebase extinguido ni de una multiplicación en coma flotante
   (CAMBIO; A-04 y acta de cierre 2026-12-01 §2.5).

---

### Historia de usuario 2 — El pago confiere acceso inmediato y arranca el reloj de recuperación (Prioridad: P1)

Al pagar, el comprador obtiene acceso inmediato al dataset: su marca de
comprador se activa y el identificador entra en su lista personal en el
mismo bloque. El reloj que habilita su recuperación futura arranca en el
momento del bloque del pago.

**Por qué esta prioridad**: define el efecto contractual inmediato del pago
y el origen del segundo reloj del sistema; ambos son condiciones previas de
todo el dominio de entrega (S-05).

**Prueba independiente**: comprar un dataset, comprobar en el mismo bloque
que el comprador ya es comprador y está en su lista personal, y que su
punto de control de recuperación coincide con el `block.timestamp` del
pago; más los tests congelados c03 (RN-18/RN-19).

**Escenarios de aceptación**:

1. **Dado** un pago que prospera, **cuando** se consulta la marca de
   comprador del dataset en el mismo bloque, **entonces** ya está activa y
   el identificador ya está en la lista personal del comprador (SIN CAMBIO;
   RN-18; `c03-compra.test.js:145`).
2. **Dado** un pago confirmado en el bloque con `timestamp = 3200`,
   **cuando** se consulta el punto de control de recuperación del
   comprador, **entonces** vale 3200: el reloj arranca EN EL PAGO (SIN
   CAMBIO; RN-19; `c03-compra.test.js:177`).
3. **Dado** un pago prosperado y sin entrega todavía, **cuando** se
   consulta el estado de contraseña, **entonces** sigue sin enviar: pago y
   entrega son pasos separados (SIN CAMBIO; RN-18;
   `c03-compra.test.js:164`).

---

### Historia de usuario 3 — Verificación de propiedad on-chain antes de pagar (Prioridad: P1)

El pago liga la custodia al propietario REAL del dataset, no al que diga un
índice no autenticado. Comprar indicando un propietario que no es el
propietario registrado del dataset se revierte: no se mueve dinero ni queda
dinero congelado. La fuente de datos (identificador, propietario y precio)
es el índice derivado autenticado de S-02, no el Firebase extinguido.

**Por qué esta prioridad**: es el hallazgo económico más severo del dominio
de compra (dinero irrecuperable) y la razón de la decisión A-04; el
comportamiento actual (comprar a un propietario erróneo congela el dinero)
está congelado con tres tests que CAMBIAN con esta decisión.

**Prueba independiente**: intentar comprar un dataset activo indicando como
propietario a una cuenta distinta de la registrada y comprobar que la
transacción revierte y que nadie queda como comprador ni hay custodia;
repetir la compra con el propietario correcto y comprobar que prospera.

**Escenarios de aceptación**:

1. **Dado** un dataset activo cuyo propietario registrado es `R`,
   **cuando** un comprador paga indicando como propietario a `E` (distinto
   de `R`), **entonces** la compra revierte y no se mueve dinero (CAMBIO;
   A-04; hoy prospera y congela el dinero, RN-15,
   `c03-compra.test.js:190`).
2. **Dado** el intento anterior revertido, **cuando** se consulta la
   custodia ligada a `E` o a `R`, **entonces** está vacía: no hay dinero
   congelado (CAMBIO; A-04; hoy el retiro de `E` revierte y el de `R` paga
   0, `c03-compra.test.js:212` y `:224`).
3. **Dado** un dataset activo cuyo propietario registrado es `R`,
   **cuando** el comprador paga indicando a `R` con un importe suficiente,
   **entonces** la compra prospera y la custodia queda ligada a `R`
   (SIN CAMBIO; RN-14/RN-17).
4. **Dado** un índice desincronizado que ofrece un propietario o precio
   erróneos, **cuando** el comprador intenta pagar con ellos, **entonces**
   la operación se rechaza de forma explícita (propietario no verificado o
   importe por debajo del precio registrado) y el cliente muestra un error
   claro, sin dejar una operación fantasma (CAMBIO; A-04).

---

### Historia de usuario 4 — Registro de la clave pública en ambos caminos de compra (Prioridad: P2)

Tras comprar, el comprador registra ON-CHAIN su clave pública deducida de la
firma de su transacción de compra, una sola vez en la vida de la cuenta: no
es rotable y exige haber comprado. El registro se realiza en AMBOS caminos
de compra (GENOMICS y DICOM): el comportamiento divergente del legado, en
el que solo GENOMICS registraba, desaparece.

**Por qué esta prioridad**: la clave pública es el ancla criptográfica de
la entrega de claves (S-05); sin ella, un deal DICOM no tiene entrega
posible. Es la decisión A-02/P4 (DICOM es vía comercial viva).

**Prueba independiente**: comprar desde cada camino y comprobar que la
clave pública deducida queda registrada; sin compra previa, el registro
revierte; si ya existe, no se rota; y un comprador con clave registrada
devuelve su clave.

**Escenarios de aceptación**:

1. **Dado** un comprador que acaba de comprar por CUALQUIERA de los dos
   caminos, **cuando** el flujo de compra concluye, **entonces** su clave
   pública queda registrada y coincide con la deducida de la firma de su
   transacción de compra (CAMBIO en DICOM; A-02/P4; RN-21;
   `c03-compra.test.js:277`).
2. **Dado** una cuenta sin ninguna compra previa, **cuando** intenta
   registrar su clave pública, **entonces** la operación revierte:
   el registro exige haber comprado (SIN CAMBIO; RN-21;
   `c03-compra.test.js:266`).
3. **Dado** una cuenta con clave pública ya registrada, **cuando** intenta
   registrar otra, **entonces** no puede rotarla: la clave queda fijada de
   por vida (SIN CAMBIO; RN-21; `c03-compra.test.js:291`).
4. **Dado** una cuenta con clave pública registrada, **cuando** se consulta
   su clave, **entonces** se devuelve la cadena registrada; sin registro,
   se devuelve vacío (SIN CAMBIO; RN-22; `c03-compra.test.js:305`).

---

### Historia de usuario 5 — Compra única por trío y recompra tras recuperación (Prioridad: P2)

El mismo comprador no paga dos veces por el mismo dataset del mismo
vendedor mientras la compra exista; tras una recuperación, la recompra
vuelve a ser posible.

**Por qué esta prioridad**: evita el doble pago y coordina la compra con la
recuperación (S-05); está congelado y no cambia.

**Prueba independiente**: comprar dos veces el mismo trío y comprobar que
la segunda revierte; recuperar y comprobar que la recompra prospera (la
recuperación se valida en S-05, aquí solo se preserva la guarda de
unicidad).

**Escenarios de aceptación**:

1. **Dado** un comprador que ya compró el dataset `X` al vendedor `R`,
   **cuando** intenta comprarlo otra vez, **entonces** la segunda compra
   revierte (SIN CAMBIO; RN-16; `c03-compra.test.js:251`).
2. **Dado** el estado tras una recuperación que deshace la compra,
   **cuando** el comprador vuelve a comprar el mismo dataset al mismo
   vendedor, **entonces** la compra prospera (SIN CAMBIO; RN-16,
   verificado en c06-recuperacion).

---

### Historia de usuario 6 — Comprar solo datasets activos y estados de error claros (Prioridad: P3)

La compra solo procede sobre datasets activos del catálogo. Un dataset
retirado no se puede comprar: el contrato revierte. El cliente nuevo no
ofrece comprar datasets inactivos y, ante un rechazo (retirado,
desincronizado, importe insuficiente), muestra un error explícito sin
dejar la interfaz en un estado engañoso.

**Por qué esta prioridad**: cierra el «deal fantasma» de A-03/P6 (ya
aterrizado en el contrato en S-02, `Marketplace.sol:315`) desde la interfaz
de compra y evita operaciones a medias.

**Prueba independiente**: retirar un dataset y comprobar que la compra
revierte; forzar un estado desincronizado y comprobar que el cliente
informa del rechazo sin registrar una compra fantasma.

**Escenarios de aceptación**:

1. **Dado** un dataset retirado, **cuando** se intenta comprar por
   contrato, **entonces** la compra revierte (SIN CAMBIO desde S-02; P6/
   A-03; `Marketplace.sol:315`; master on-chain, paso «compra Z retirado»).
2. **Dado** un dataset que el índice muestra inactivo, **cuando** el
   comprador abre su detalle, **entonces** la interfaz no ofrece comprar y
   explica que ya no está disponible (CAMBIO de cliente; P6/A-03).
3. **Dado** un rechazo de compra por cualquier causa anterior, **cuando**
   el cliente recibe el fallo, **entonces** muestra el motivo y no deja una
   compra pendiente ni un estado de sincronización engañoso (CAMBIO de
   cliente; A-04/A-06).

---

### Casos límite

- ¿Qué ocurre cuando el pago es menor que el precio? → Revierte sin mover
  dinero; solo se pierde gas (RN-14).
- ¿Qué ocurre cuando el pago es exacto? → Prospera sin devolución; saldo =
  previo − precio − gas (RN-14).
- ¿Qué ocurre cuando el pago es mayor? → Prospera con devolución del
  sobrante en la misma transacción; la custodia registra el precio
  (RN-14/RN-17).
- ¿Qué ocurre cuando se compra indicando un propietario que no es el real?
  → Revierte; no hay dinero congelado (CAMBIO; A-04).
- ¿Qué ocurre cuando el índice está desincronizado (propietario o precio
  erróneos)? → La compra se rechaza de forma explícita; el cliente informa
  (CAMBIO; A-04).
- ¿Qué ocurre cuando la misma cuenta ya compró el mismo dataset al mismo
  vendedor? → Revierte; tras recuperación vuelve a ser posible (RN-16).
- ¿Qué ocurre cuando una cuenta sin compras intenta registrar clave
  pública? → Revierte (RN-21).
- ¿Qué ocurre cuando una cuenta con clave registrada intenta rotarla? →
  No puede: la clave no es rotable (RN-21).
- ¿Qué ocurre cuando se compra por el camino DICOM? → La clave pública SÍ
  se registra al comprar (CAMBIO; A-02/P4).
- ¿Qué ocurre cuando se compra un dataset retirado? → Revierte (P6/A-03).

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: El sistema DEBE exigir que el importe pagado alcance el
  precio registrado del dataset; con un importe menor, la compra DEBE
  revertirse sin mover dinero (SIN CAMBIO; RN-14;
  `c03-compra.test.js:49`).
- **FR-002**: El sistema DEBE aceptar el pago exacto sin devolución alguna
  (SIN CAMBIO; RN-14; `c03-compra.test.js:66`).
- **FR-003**: El sistema DEBE devolver el sobrante en la misma transacción
  cuando el importe supera el precio (SIN CAMBIO; RN-14;
  `c03-compra.test.js:111`).
- **FR-004**: El sistema DEBE registrar en la custodia el PRECIO del
  dataset, no el importe pagado (SIN CAMBIO; RN-17;
  `c03-compra.test.js:132`).
- **FR-005**: El cliente DEBE tomar el importe ofrecido del `price_wei`
  entero del índice derivado autenticado, sin usar el extinto Firebase ni
  una multiplicación en coma flotante (CAMBIO; A-04; acta de cierre
  2026-12-01 §2.5; `catalog-api/migrations/001_init.sql`).
- **FR-006**: El sistema DEBE conferir el acceso al dataset en el pago: la
  marca de comprador se activa y el identificador entra en la lista
  personal del comprador en el mismo bloque (SIN CAMBIO; RN-18;
  `c03-compra.test.js:145`).
- **FR-007**: El sistema DEBE fijar el punto de control de recuperación del
  comprador en el `block.timestamp` del pago (SIN CAMBIO; RN-19;
  `c03-compra.test.js:177`).
- **FR-008**: El sistema DEBE verificar on-chain que el propietario
  indicado en la compra es el propietario registrado del dataset; si no lo
  es, la compra DEBE revertirse sin mover ni congelar dinero (CAMBIO;
  A-04).
- **FR-009**: El sistema DEBE registrar la clave pública del comprador
  deducida de la firma de su transacción de compra, UNA sola vez en la vida
  de la cuenta; sin compra previa DEBE revertirse y la clave NO es rotable
  (SIN CAMBIO; RN-21; `c03-compra.test.js:266`, `:291`).
- **FR-010**: El flujo de compra DEBE registrar la clave pública en AMBOS
  caminos (GENOMICS y DICOM); el camino DICOM DEBE dejar de omitirla
  (CAMBIO; A-02/P4).
- **FR-011**: El sistema DEBE impedir la segunda compra del mismo trío
  (vendedor, dataset, comprador) mientras exista; tras una recuperación, la
  recompra DEBE volver a ser posible (SIN CAMBIO; RN-16;
  `c03-compra.test.js:251`).
- **FR-012**: El sistema NO DEBE permitir comprar un dataset retirado; la
  compra DEBE revertirse y el cliente NO DEBE ofrecerla (SIN CAMBIO en
  contrato desde S-02; P6/A-03; `Marketplace.sol:315`).
- **FR-013**: Ante un rechazo de compra (propietario no verificado, importe
  insuficiente, dataset retirado o índice desincronizado), el cliente DEBE
  mostrar un error explícito y NO DEBE dejar una compra pendiente ni un
  estado de sincronización engañoso (CAMBIO de cliente; A-04/A-06).

### Impacto en el árbitro (tests congelados)

- **c03-compra (16 tests)**: 13 se preservan sin cambio; los 3 tests de
  RN-15 (`c03-compra.test.js:190`, `:212`, `:224`, «comprar a un
  propietario erróneo») CAMBIAN de comportamiento con la decisión **A-04**:
  la compra deja de prosperar y pasa a revertir, de modo que no hay dinero
  congelado. El cambio de test cita A-04.
- **Master on-chain de compras** (`master-contrato.json`): los pasos de
  compra con propietario correcto (X con 2.05, Y exacta, Z retirada)
  conservan su resultado, pero el `gasUsed` del paso de compra varía al
  añadirse la verificación de propiedad; el golden master se regenera
  citando **A-04**. Los importes económicos (precio, sobrante, custodia y
  retiro del vendedor) NO cambian; los únicos saldos que se mueven son los
  de las cuentas que pagan el mayor gas (owner y comprador).
- **Registro de clave pública**: el master on-chain ya registra la clave
  tras comprar; la unificación A-02 es de cliente, no altera ese paso.
- **Propiedad del resto de la suite**: los 235 tests de caracterización
  deben quedar en verde; cualquier `CONGELA` en rojo fuera de los cambios
  citados obliga a revertir (constitución, Principio II).

### Entidades clave

- **Compra (trío)**: pareja (comprador, dataset) en el catálogo de un
  vendedor; única por trío; se deshace con la recuperación (S-05).
- **Custodia**: dinero retenido por el contrato desde el pago; registra el
  PRECIO del dataset y queda ligada al propietario REAL verificado.
- **Marca de comprador**: condición de acceso al dataset conferida en el
  pago; se desactiva con la recuperación.
- **Punto de control de recuperación**: `block.timestamp` del pago; origen
  del reloj que habilita la recuperación del comprador (S-05/S-08).
- **Clave pública del comprador**: deducida de la firma de la transacción
  de compra; única en la vida, no rotable, registrada en ambos caminos.
- **Importe ofrecido**: valor en wei tomado del `price_wei` entero del
  índice derivado; el contrato solo valida el mínimo.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: La suite de caracterización completa sigue en **235/235 en
  verde**, salvo los 3 tests de RN-15 que cambian con la decisión A-04 y el
  golden master on-chain regenerado con la misma decisión; ningún otro
  `CONGELA` se modifica.
- **SC-002**: Comprar un dataset del catálogo desde el cliente nuevo
  funciona con importe menor (revierte), exacto (prospera) y mayor
  (devuelve sobrante) con saldos en wei verificados contra el master
  on-chain.
- **SC-003**: Ninguna compra con propietario erróneo prospera ni congela
  dinero (3 escenarios A-04 en verde).
- **SC-004**: Tras comprar por GENOMICS o por DICOM, la clave pública del
  comprador queda registrada y coincide con la deducida de su transacción;
  sin compra previa el registro revierte y no es rotable.
- **SC-005**: El importe ofrecido se obtiene del `price_wei` entero del
  índice derivado; no se usa el Firebase extinguido ni coma flotante en la
  ruta de compra.

## Suposiciones

- Esta es una spec de DESTINO: moderniza el dominio descrito por la spec
  inversa 003, cuyo comportamiento congelado sigue siendo el contrato de
  origen.
- El índice derivado de S-02 (`catalog-api`, PostgreSQL, `price_wei`
  `NUMERIC(78,0)`) es la fuente autenticada de identificador, propietario y
  precio para la compra; sustituye al Firebase extinguido (acta de cierre
  2026-12-01 §2.5, P5 obligatoria).
- La verificación de propiedad on-chain (A-04) se realiza contra el
  propietario registrado del dataset; el mecanismo concreto (requisito en
  el contrato y/o comprobación de lectura previa en el cliente) se decide
  en el plan técnico.
- La conversión ETH↔wei exacta y el reparto de comisiones son dominio de
  S-04; aquí solo se consume el `price_wei` entero del índice y se fija el
  importe ofrecido.
- La firma de la transacción de compra permite deducir la clave pública del
  comprador; la técnica concreta de recuperación en el cliente nuevo
  (equivalente a la del legado, `GenomicsForm.js:247-265`) se decide en el
  plan técnico.
- La entrega de IV/clave, el rechazo y la recuperación son dominio de S-05;
  aquí solo se fijan sus condiciones previas (acceso, punto de control,
  clave pública).
- El material sensible del repositorio no se menciona ni se reproduce en
  esta spec ni en sus verificadores (regla de secretos de la constitución y
  AGENTS.md).
