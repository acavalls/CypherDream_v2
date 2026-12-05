# Especificación de la feature: Catálogo: publicación, precio y baja (modernizado)

**Feature Branch**: `014-catalogo-publicacion-precio`

**Created**: 2026-12-05

**Status**: Draft

**Input**: Fase 3 del plan de modernización (`plan-de-modernizacion.md:64`):
S-02 Catálogo, aterrizando las decisiones **P6** (un dataset retirado no
debe estar disponible), **P8** (unicidad global), **P9** (precio 0
legítimo), **P10** (retirable solo sin compras en curso) y **P25** (sin
purga retroactiva), y corrigiendo **A-03** (compra fantasma), **A-09**
(colisión de identificadores), **A-42** (precio vacío) y **A-06**
(atomicidad contrato/índice). El dominio lo delimita la spec inversa
`specs/002-catalogo-publicacion-precio/spec.md`, que es su contrato de
origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el
comportamiento MODERNIZADO del catálogo. Cada cambio respecto de lo
congelado cita la decisión de negocio que lo autoriza (constitución,
Principio I). El comportamiento que no cambia se preserva tal cual y sigue
congelado por el árbitro.

**Alcance**: publicación de datasets por vendedores aprobados con
metadatos estándar y precio exacto; unicidad global del identificador y
vida del identificador tras la baja; cambio de precio; baja con guarda de
compras en curso; baja efectiva en el catálogo; sincronización fiable
entre cadena e índice; catálogo personal del vendedor en el cliente nuevo.

**Fuera de alcance**: el buscador (S-06), la compra y custodia (S-03), el
cobro de comisiones (S-04), la entrega (S-05), la receta física, IPFS y el
cifrado del dataset (S-07), la infraestructura (S-10), la purga
retroactiva de datos (P25) y el cliente legado `client/`, que no se toca
(estrangulamiento; su red congelada permanece intacta).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Publicar con metadatos estándar y precio exacto (Prioridad: P1)

Un vendedor aprobado publica un dataset indicando un identificador de 32
bytes, un precio en ETH y los metadatos taxonómicos del dataset. El precio
se convierte a wei de forma EXACTA a partir del texto introducido, sin
pérdida por coma flotante (A-23). El precio 0 es legítimo (P9); el precio
vacío se rechaza con un aviso (A-42). Los metadatos usan los códigos
estándar de la decisión de stack 5, no las etiquetas propietarias del
legado.

**Por qué esta prioridad**: sin publicación no hay catálogo; y la
publicación es donde se concentran la exactitud del dinero, la validez del
identificador y la calidad del índice.

**Prueba independiente**: publicar un dataset desde el cliente nuevo y
comprobar en la cadena el precio en wei, en el índice los metadatos
estándar y en «My datasets» el dataset activo; repetir con precio 0, precio
vacío, precio con más de 18 decimales e identificador inválido.

**Escenarios de aceptación**:

1. **Dado** un vendedor aprobado, **cuando** publica un dataset con un
   identificador válido, precio `0.07` y metadatos válidos, **entonces**
   la cadena registra `70000000000000000` wei (no `70000000000000010`),
   el índice guarda el dataset como activo con los metadatos estándar y el
   vendedor lo ve en «My datasets» (CAMBIO; A-23, decisión 5).
2. **Dado** un campo de precio vacío o compuesto solo por espacios,
   **cuando** el vendedor intenta publicar, **entonces** el formulario
   muestra un error de validación y NO se envía ninguna transacción
   (CAMBIO; A-42; el legado publicaba un dataset gratuito sin aviso).
3. **Dado** un precio explícito `0`, **cuando** el vendedor publica,
   **entonces** la publicación prospera con precio 0 wei (SIN CAMBIO; P9).
4. **Dado** un precio con más de 18 decimales, con separador de miles, con
   coma decimal, con notación exponencial, negativo o no numérico,
   **cuando** el vendedor intenta publicar, **entonces** el formulario
   muestra un error de validación y no se envía la transacción (CAMBIO;
   A-23/A-42).
5. **Dado** un identificador que no es `0x` seguido de exactamente 64
   dígitos hexadecimales, o que es todo ceros, **cuando** el vendedor
   intenta publicar, **entonces** el formulario muestra un error y no se
   envía la transacción (CAMBIO; validación del cliente nuevo).
6. **Dado** un usuario sin el rol de vendedor aprobado, **cuando** intenta
   acceder a la publicación, **entonces** la interfaz no le ofrece el
   formulario y la cadena revierte cualquier intento de registro (SIN
   CAMBIO; `onlyDataOwnerStatus`).

---

### Historia de usuario 2 — Unicidad global y vida del identificador tras la baja (Prioridad: P1)

Solo el primer vendedor que registra un identificador puede venderlo. Un
segundo vendedor no puede registrarlo nunca (P8). Si el primer vendedor da
de baja el dataset, el identificador queda retirado y no comprable (P6);
el primer vendedor conserva la propiedad del identificador para siempre y
puede republicarlo cuando quiera. Ningún otro vendedor puede reutilizarlo
(P8 + decisión del negocio 2026-12-05).

**Por qué esta prioridad**: cierra la colisión de identificadores (A-09) y
fija el significado de la baja sin ambigüedad económica.

**Prueba independiente**: el vendedor A registra un id; el vendedor B
intenta registrarlo y revierte; A lo da de baja; B vuelve a intentarlo y
revierte; A lo republica y prospera; B sigue sin poder registrarlo.

**Escenarios de aceptación**:

1. **Dado** un identificador ya registrado por el vendedor A, **cuando**
   el vendedor B intenta registrarlo, **entonces** la operación REVIERTE
   (CAMBIO; P8, acta 2026-11-18, RC; sustituye la sobrescritura de precio
   de A-09).
2. **Dado** un identificador retirado por el vendedor A, **cuando** el
   vendedor B intenta registrarlo, **entonces** la operación REVIERTE: la
   propiedad del identificador es permanente para el primer registrante
   (CAMBIO; P8 + decisión del negocio 2026-12-05).
3. **Dado** un identificador retirado por el vendedor A, **cuando** A lo
   registra de nuevo, **entonces** la operación PROSPERA, el dataset vuelve
   a estar activo, se lee su nuevo precio y vuelve a aparecer en el
   catálogo personal de A (CAMBIO; decisión del negocio 2026-12-05).
4. **Dado** un identificador retirado que A no republica, **cuando**
   cualquier cuenta intenta comprarlo, **entonces** la compra REVIERTE y
   no se crea ninguna operación fantasma (CAMBIO; P6 + A-03).
5. **Dado** un identificador activo que A intenta registrar dos veces sin
   darlo de baja, **cuando** envía el segundo registro, **entonces** la
   operación REVIERTE (SIN CAMBIO; unicidad por vendedor, conservada).

---

### Historia de usuario 3 — Cambiar el precio sin afectar a las custodias (Prioridad: P2)

El vendedor puede cambiar el precio de un dataset activo en cualquier
momento, incluso con compras en custodia. Las compras existentes se
liquidan con el precio de compra, no con el nuevo (RN-10, sin cambio).

**Por qué esta prioridad**: protege el momento económico de la compra y
evita que un cambio de precio altere operaciones ya cerradas.

**Prueba independiente**: comprar un dataset, cambiar el precio y
comprobar que la custodia y el retiro se liquidan con el precio de compra.

**Escenarios de aceptación**:

1. **Dado** un dataset activo con una compra en custodia, **cuando** el
   vendedor cambia el precio, **entonces** el cambio PROSPERA y la custodia
   no se altera (SIN CAMBIO; RN-10).
2. **Dado** una compra a precio X y un cambio posterior a Y, **cuando** el
   vendedor liquida la compra, **entonces** cobra el porcentaje de X, no de
   Y (SIN CAMBIO; RN-10 y c05-retiro).
3. **Dado** un usuario que no es el vendedor del dataset, **cuando**
   intenta cambiar el precio, **entonces** la operación REVIERTE (SIN
   CAMBIO; `onlyDataOwner`).
4. **Dado** un dataset retirado, **cuando** el vendedor intenta cambiar el
   precio, **entonces** la operación REVIERTE: primero debe republicarlo
   (CAMBIO; P6).
5. **Dado** un cambio de precio confirmado en la cadena, **cuando** el
   índice se sincroniza, **entonces** el precio del índice converge al
   nuevo precio (CAMBIO; A-06).

---

### Historia de usuario 4 — Dar de baja y bloquear la compra fantasma (Prioridad: P2)

El vendedor puede dar de baja su dataset solo si no hay compras en curso.
Una compra cerrada (el vendedor ya cobró) o recuperada (el comprador ya
recuperó) no bloquea la baja (P10). La baja retira el dataset del catálogo,
del listado global y del catálogo personal, con reordenación por
intercambio con la última entrada. El dataset retirado no se puede comprar:
la compra revierte y no se crea ninguna operación fantasma (P6 + A-03).

**Por qué esta prioridad**: elimina el hallazgo más contraintuitivo del
catálogo (comprar un dataset inexistente) y aplica la regla de negocio de
retirada.

**Prueba independiente**: dar de baja con una compra en curso (revierte) y
sin compras en curso (prospera); tras la baja, intentar comprar y
comprobar que revierte; comprobar la reordenación del catálogo personal.

**Escenarios de aceptación**:

1. **Dado** un vendedor con un dataset activo y sin compras en curso,
   **cuando** lo da de baja, **entonces** la baja PROSPERA: el dataset
   queda inactivo, su precio se lee 0, desaparece del listado global y del
   catálogo personal, y la última entrada del catálogo personal ocupa el
   hueco (SIN CAMBIO en la reordenación; CAMBIO en la guarda, P10).
2. **Dado** un vendedor con una compra en curso (saldo en custodia mayor
   que 0), **cuando** intenta dar de baja el dataset, **entonces** la
   operación REVIERTE (CAMBIO; P10: las compras cerradas o recuperadas ya
   no bloquean; hoy bloquea cualquier historial, `Marketplace.sol:416-421`).
3. **Dado** un vendedor con una compra ya cerrada (cobrada) o recuperada,
   **cuando** da de baja el dataset, **entonces** la baja PROSPERA (CAMBIO;
   P10; la guarda actual por longitud del historial lo impediría).
4. **Dado** un dataset retirado, **cuando** cualquier cuenta intenta
   comprarlo, **entonces** la compra REVIERTE sin mover el pago y sin crear
   operación (CAMBIO; P6 + A-03; sustituye la compra fantasma con
   devolución íntegra).
5. **Dado** un dataset retirado, **cuando** se consulta el catálogo o el
   índice, **entonces** NO aparece como disponible (CAMBIO; P6; sustituye
   el índice que nunca se depuraba, A-03/A-06).
6. **Dado** un dataset retirado que el primer vendedor republica, **cuando**
   se consulta el catálogo, **entonces** vuelve a aparecer como activo con
   su nuevo precio y metadatos (CAMBIO; decisión del negocio 2026-12-05).

---

### Historia de usuario 5 — Índice consistente y publicación sin pérdidas (Prioridad: P2)

La cadena es la fuente de verdad del catálogo. El índice es una proyección
derivada que puede retrasarse, pero no puede perder una publicación ni
quedarse con un estado más nuevo que el de la cadena. Cada operación de
catálogo se registra de forma duradera antes de enviar la transacción y se
sincroniza con el índice mediante reintentos; la API es idempotente y
aplica las operaciones en el orden on-chain. Si el índice cae, el vendedor
ve el estado «pendiente de índice» y el sistema reintenta sin pérdida
(A-06).

**Por qué esta prioridad**: la atomicidad contrato/índice es una decisión
de modernización (A-06); sin ella, un dataset puede quedar publicado pero
invisible, o retirado pero visible.

**Prueba independiente**: publicar con el índice caído y comprobar que la
cadena queda registrada, el estado pendiente es visible y, al volver el
índice, la publicación se sincroniza una sola vez; forzar entregas
duplicadas y fuera de orden y comprobar la convergencia.

**Escenarios de aceptación**:

1. **Dado** un vendedor que publica, **cuando** la transacción se confirma
   pero el índice no está disponible, **entonces** la operación queda en un
   registro duradero de pendientes, el vendedor ve «índice pendiente» y no
   se pierde ningún dato (CAMBIO; A-06).
2. **Dado** un pendiente de índice, **cuando** el índice vuelve, **entonces**
   el sistema lo sincroniza automáticamente y el estado pasa a
   «sincronizado» sin duplicar la fila (CAMBIO; A-06; API idempotente).
3. **Dado** un reintento o una entrega duplicada del mismo evento, **cuando**
   la API lo recibe, **entonces** el resultado es el mismo y no se duplica
   el dataset (CAMBIO; A-06).
4. **Dado** dos eventos del mismo dataset entregados fuera de orden (por
   ejemplo, un cambio de precio y una baja), **cuando** la API los aplica,
   **entonces** el índice converge al estado on-chain más reciente y no
   retrocede a un estado antiguo (CAMBIO; A-06).
5. **Dado** una transacción revertida o rechazada por el usuario, **cuando**
   el flujo termina, **entonces** el pendiente se descarta y no se escribe
   nada en el índice (CAMBIO; A-06).
6. **Dado** un índice retrasado, **cuando** el vendedor consulta su catálogo
   personal, **entonces** la lista se construye desde la cadena y es
   correcta aunque el índice no haya sincronizado (CAMBIO; A-06).

---

### Historia de usuario 6 — Catálogo personal y estados de sincronización (Prioridad: P3)

El vendedor aprobado dispone de una vista «My datasets» con sus datasets
activos y retirados. Para cada uno ve el identificador, el precio, el
estado (activo/retirado) y el estado de sincronización del índice. Puede
cambiar el precio, retirar y republicar; las acciones respetan las guardas
y muestran el progreso.

**Por qué esta prioridad**: es la superficie de operación del vendedor y
hace observable el resultado de las historias anteriores.

**Prueba independiente**: abrir «My datasets» con datasets activos,
retirados y pendientes de índice; cambiar un precio, retirar y republicar,
comprobando el estado en cada paso.

**Escenarios de aceptación**:

1. **Dado** un vendedor con datasets activos y retirados, **cuando** abre
   «My datasets», **entonces** ve ambos estados y el precio vigente de los
   activos (CAMBIO; cliente nuevo).
2. **Dado** un dataset con metadatos pendientes de índice, **cuando** el
   vendedor lo consulta, **entonces** ve «índice pendiente» y puede
   reintentar (CAMBIO; A-06).
3. **Dado** un dataset retirado, **cuando** el vendedor elige republicar,
   **entonces** puede fijar un nuevo precio y metadatos y la operación
   reactiva el dataset (CAMBIO; decisión 2026-12-05).
4. **Dado** un vendedor sin datasets, **cuando** abre «My datasets»,
   **entonces** ve un estado vacío explícito (CAMBIO; cliente nuevo).
5. **Dado** un usuario sin rol de vendedor, **cuando** intenta abrir
   «My datasets», **entonces** no accede a la vista (CAMBIO; role gating).

---

### Casos límite

- ¿Precio `0`? → Publicación legítima (P9).
- ¿Precio vacío o solo espacios? → Error de validación; no se envía
  transacción (A-42).
- ¿Precio con 18 decimales? → Válido; se convierte exactamente.
- ¿Precio con 19 decimales? → Error de validación (A-23).
- ¿Precio `0.000000000000000001`? → Válido; 1 wei.
- ¿Identificador en mayúsculas? → Válido si es hexadecimal; se normaliza.
- ¿Identificador de 31 o 33 bytes? → Error de validación.
- ¿Identificador todo ceros? → Error de validación en el cliente nuevo.
- ¿Segundo vendedor con el mismo id? → Revierte (P8).
- ¿Baja con compra en curso? → Revierte (P10).
- ¿Baja con compra cerrada o recuperada? → Prospera (P10).
- ¿Compra de un dataset retirado? → Revierte, sin operación fantasma
  (P6/A-03).
- ¿Republicación por el primer vendedor? → Prospera; el id vuelve a estar
  activo (decisión 2026-12-05).
- ¿Republicación por otro vendedor? → Revierte (P8).
- ¿Índice caído durante la publicación? → Pendiente duradero; reintento sin
  pérdida (A-06).
- ¿Entrega duplicada o fuera de orden? → Idempotencia y convergencia al
  estado on-chain más reciente (A-06).
- ¿Transacción revertida o rechazada? → No se escribe en el índice.
- ¿Contrato pausado? → Publicación, cambio de precio y baja revierten; el
  pendiente se descarta (SIN CAMBIO; `whenNotPaused`).
- ¿Vendedor con el rol retirado? → No puede operar; el contrato ya impide
  retirar el rol con datasets activos (SIN CAMBIO).

## Requisitos *(obligatorio)*

Todos los requisitos describen el comportamiento DESTINO. Cada cambio
respecto de lo congelado cita su decisión autorizante; lo no citado se
preserva del comportamiento congelado.

### Requisitos funcionales

- **FR-001**: El sistema DEBE permitir a un vendedor aprobado publicar un
  dataset con un identificador de 32 bytes, un precio en wei y metadatos
  taxonómicos estándar (SIN CAMBIO en la operación; CAMBIO en metadatos,
  decisión de stack 5).
- **FR-002**: El sistema DEBE convertir el precio introducido como texto
  decimal a wei de forma EXACTA, sin coma flotante, con punto como
  separador decimal y hasta 18 decimales; `0.07` DEBE producir
  `70000000000000000` wei (CAMBIO; A-23).
- **FR-003**: El sistema DEBE rechazar con un error de validación el precio
  vacío, solo espacios, con coma, con separador de miles, con notación
  exponencial, negativo, no numérico o con más de 18 decimales, sin enviar
  transacción (CAMBIO; A-42 y A-23).
- **FR-004**: El sistema DEBE aceptar el precio explícito 0 como
  publicación legítima de un producto gratuito (SIN CAMBIO; P9).
- **FR-005**: El sistema DEBE validar en el cliente nuevo que el
  identificador sea `0x` seguido de exactamente 64 dígitos hexadecimales y
  distinto de cero; en caso contrario, DEBE mostrar un error y no enviar
  transacción (CAMBIO; cliente nuevo).
- **FR-006**: El sistema DEBE impedir que un segundo vendedor registre un
  identificador ya registrado por otro, revirtiendo la operación; la
  unicidad es GLOBAL por identificador (CAMBIO; P8; sustituye A-09).
- **FR-007**: El sistema DEBE conservar de forma permanente la propiedad
  del identificador para el primer registrante, incluso después de la baja;
  solo ese vendedor puede republicarlo (CAMBIO; P8 + decisión del negocio
  2026-12-05).
- **FR-008**: El sistema DEBE permitir al primer registrante republicar un
  identificador retirado, reactivándolo con un nuevo precio y metadatos
  (CAMBIO; decisión del negocio 2026-12-05).
- **FR-009**: El sistema DEBE impedir que el mismo vendedor registre dos
  veces un identificador que ya tiene activo (SIN CAMBIO; unicidad por
  vendedor conservada).
- **FR-010**: El sistema DEBE permitir al vendedor cambiar el precio de un
  dataset activo en cualquier momento, incluso con compras en custodia, sin
  alterar esas compras (SIN CAMBIO; RN-10).
- **FR-011**: El sistema DEBE revertir el cambio de precio si el solicitante
  no es el vendedor o si el dataset está retirado (SIN CAMBIO para el rol;
  CAMBIO para el retirado; P6).
- **FR-012**: El sistema DEBE permitir la baja solo al vendedor y solo
  cuando no haya compras en curso con saldo en custodia mayor que 0; las
  compras cerradas o recuperadas no bloquean la baja (CAMBIO; P10;
  sustituye la guarda por longitud de historial de `Marketplace.sol:416-421`).
- **FR-013**: La baja DEBE marcar el dataset como inactivo, poner su precio
  a 0, retirarlo del listado global y del catálogo personal, y reordenar el
  catálogo personal moviendo la última entrada al hueco (SIN CAMBIO en la
  reordenación; CAMBIO en la marca de inactividad).
- **FR-014**: El sistema DEBE conservar la propiedad del identificador tras
  la baja y NO DEBE borrar el vínculo con el primer registrante (CAMBIO;
  P8 + decisión 2026-12-05).
- **FR-015**: El sistema DEBE revertir la compra de un dataset inactivo o
  retirado, sin mover el pago y sin crear operación fantasma (CAMBIO; P6 +
  A-03).
- **FR-016**: El sistema DEBE retirar el dataset retirado de la vista de
  catálogo y del índice de disponibilidad; el índice DEBE marcarlo como
  inactivo, no mantenerlo como disponible (CAMBIO; P6; sustituye el índice
  nunca depurado, A-03/A-06).
- **FR-017**: El sistema DEBE registrar cada operación de catálogo en un
  almacén duradero de pendientes ANTES de enviar la transacción, con una
  clave de idempotencia; tras la confirmación, DEBE completar la operación
  con la marca de orden on-chain (CAMBIO; A-06).
- **FR-018**: El sistema DEBE sincronizar el índice mediante reintentos
  automáticos con espera creciente; si el índice no está disponible, DEBE
  conservar el pendiente y mostrar el estado «índice pendiente» al vendedor
  (CAMBIO; A-06).
- **FR-019**: La API del índice DEBE ser idempotente: entregas duplicadas
  del mismo evento DEBEN producir el mismo estado sin duplicar filas
  (CAMBIO; A-06).
- **FR-020**: La API del índice DEBE aplicar solo el evento más reciente
  según la marca de orden on-chain (bloque y posición del evento) y DEBE
  ignorar eventos más antiguos que el estado ya aplicado (CAMBIO; A-06).
- **FR-021**: La API del índice DEBE verificar contra la cadena que el
  evento corresponde al estado on-chain (propietario, precio y vigencia)
  antes de aplicarlo; si no puede verificarlo, NO DEBE aplicarlo y DEBE
  dejarlo pendiente (CAMBIO; A-06, integridad del índice).
- **FR-022**: La API del índice DEBE aceptar metadatos solo del propietario
  on-chain del dataset y DEBE impedir que un tercero los altere; el
  mecanismo de autorización se fija en el plan técnico (CAMBIO; integridad
  de metadatos).
- **FR-023**: El sistema DEBE registrar los metadatos taxonómicos con
  códigos estándar y su sistema de codificación, no con las etiquetas
  propietarias del legado; la tabla de equivalencia se fija en el plan
  técnico con fuente normativa (CAMBIO; decisión de stack 5; sustituye
  RN-38 en el cliente NUEVO).
- **FR-024**: El sistema DEBE exigir los campos taxonómicos aplicables al
  tipo de dataset: genómica (formato y sexo) e imagen (modalidad y
  anatomía); los campos no mapeados por la decisión 5 (edad, país,
  resolución) son metadatos opcionales (CAMBIO; decisión de stack 5).
- **FR-025**: El cliente nuevo DEBE ofrecer una vista «My datasets» con los
  datasets activos y retirados del vendedor, su precio, su estado y su
  estado de sincronización, construida desde la cadena (CAMBIO; cliente
  nuevo).
- **FR-026**: El cliente nuevo DEBE permitir cambiar el precio, retirar y
  republicar desde «My datasets», respetando las guardas y mostrando el
  progreso y los errores (CAMBIO; cliente nuevo).
- **FR-027**: El cliente nuevo DEBE impedir el acceso a publicación y
  «My datasets» a usuarios sin el rol de vendedor aprobado (CAMBIO;
  role gating).
- **FR-028**: El cliente legado `client/`, el servidor legado `server.js` y
  sus tests congelados DEBEN permanecer intactos (SIN CAMBIO;
  estrangulamiento, Principio III).

### Impacto en el árbitro (tests congelados)

- **CAMBIAN citando P6/P8/P10/P25 en el commit**:
  - `test/caracterizacion/contrato/c02-catalogo.test.js`:
    - RN-08/A-09: el segundo vendedor ya no sobrescribe el precio; la
      operación revierte (P8).
    - RN-12/A-03: la compra de un dataset retirado ya no prospera con
      devolución íntegra; revierte y no crea operación fantasma (P6).
    - RN-11/P10: la baja deja de exigir historial vacío y pasa a exigir
      ausencia de compras en curso; las compras cerradas o recuperadas no
      bloquean (P10).
    - Se añaden casos de republicación por el primer registrante y de
      bloqueo permanente del segundo (decisión 2026-12-05, amparada por
      P8).
  - `test/caracterizacion/contrato/master-contrato/`: se REGENERA si el
    escenario incluye colisión de identificadores, baja o compra tras la
    baja, con P6/P8/P10/P25 citadas.
  - Cualquier test de `c03-compra` que compre un dataset retirado cambia
    citando P6; los límites de precio que no tocan la baja se conservan.
- **SIN CAMBIO y permanecen en verde**: `01-conversion-eth-wei` (congela la
  conversión LEGADA; la nueva conversión se cubre con Vitest), `04-cuenta-
  atras`, `09-formularios-taxonomias` (congela el cliente LEGADO), `c01-
  roles`, `c05-retiro`, `c06-recuperacion`, `c07-emergencia` y el resto de
  áreas ajenas al catálogo.
- La batería base DEBE quedar **235/235** en verde con las modificaciones
  citadas; los tests nuevos de S-02 (contrato, cliente y API) DEBEN estar
  también en verde.

### Entidades clave

- **Dataset**: registro de catálogo con identificador, propietario, precio
  en wei, vigencia (activo/retirado) y metadatos taxonómicos.
- **Identificador**: valor de 32 bytes que identifica el dataset; en S-02
  se introduce como hexadecimal; su receta física desde IPFS es dominio de
  S-07.
- **Propietario del identificador**: primer vendedor que registró el
  identificador; se conserva para siempre, incluso tras la baja.
- **Catálogo personal**: lista de identificadores del vendedor; la baja
  reordena moviendo la última entrada al hueco; la republicación vuelve a
  añadir el identificador.
- **Compra en curso**: compra con saldo en custodia mayor que 0; bloquea
  la baja. Una compra cerrada o recuperada no la bloquea (P10).
- **Metadatos estándar**: campos taxonómicos con sistema y código estándar
  (decisión de stack 5), almacenados junto al dataset en el índice.
- **Evento de catálogo**: operación (publicación, cambio de precio, baja o
  republicación) con clave de idempotencia y marca de orden on-chain.
- **Pendiente de índice**: operación confirmada en cadena pero todavía no
  aplicada al índice; se reintenta hasta sincronizar.
- **Índice de catálogo**: proyección derivada de la cadena, usada por el
  catálogo y por el futuro buscador (S-06); no es la fuente de verdad de la
  vigencia ni del precio.

## Criterios de éxito *(obligatorio)*

- **SC-001**: La batería base de caracterización queda 235/235 en verde con
  las modificaciones autorizadas citando P6/P8/P10/P25 en el commit.
- **SC-002**: Ningún fichero del legado (`client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `server.js`, `build/`) cambia en
  la fase (verificable con `git diff main...HEAD` sobre esas rutas, vacío).
- **SC-003**: En la cadena local, un segundo vendedor no puede registrar un
  identificador ya registrado, y el primer vendedor puede republicarlo tras
  la baja; un tercero nunca puede.
- **SC-004**: En la cadena local, la compra de un dataset retirado revierte
  y no crea operación; el comprador conserva su saldo salvo el gas.
- **SC-005**: La publicación de `0.07` ETH registra exactamente
  `70000000000000000` wei; el precio vacío se rechaza sin transacción.
- **SC-006**: Con el índice caído, una publicación confirmada queda
  pendiente sin pérdida y se sincroniza una sola vez al volver el índice;
  las entregas duplicadas y fuera de orden convergen al estado on-chain.
- **SC-007**: «My datasets» muestra datasets activos, retirados y
  pendientes de índice, y permite cambiar precio, retirar y republicar con
  las guardas de P10.
- **SC-008**: Los tests nuevos de contrato, cliente (Vitest) y API cubren
  los cambios y están en verde.

## Suposiciones

- El destino es un DESPLIEGUE NUEVO (estrategia dos fases, decisión §2 del
  stack): no hay estado heredado que migrar ni deals fantasma que purgar
  (P25).
- El identificador en S-02 es un valor de 32 bytes introducido como
  hexadecimal manual o de prueba; la receta física desde el CID/IPFS y el
  cifrado quedan para S-07.
- La cadena es la fuente de verdad de propietario, precio y vigencia; el
  índice es una proyección eventualmente consistente. La compra (S-03)
  deberá verificar la vigencia on-chain aunque el índice esté retrasado.
- La tabla exacta de códigos estándar (sistema y código) se fija en el plan
  técnico de la fase con fuente normativa (decisión 5); esta spec exige que
  exista, que se aplique en publicación y que no se acepten las etiquetas
  propietarias del legado en el cliente nuevo.
- La autorización de escritura de metadatos se fija en el plan (firma del
  propietario o sesión autenticada); esta spec exige que un tercero no
  pueda alterar metadatos ajenos.
- El cliente nuevo usa el stack aprobado (decisión 7) y el índice se
  implementa sobre PostgreSQL (decisión 4); los detalles de API, esquema y
  migraciones se fijan en el plan.
- El cliente legado no consumirá el contrato modernizado; su
  comportamiento y sus tests quedan congelados contra el artefacto
  histórico.
- El material sensible no se menciona ni se reproduce (regla de secretos).
