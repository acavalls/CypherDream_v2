# Especificación de la feature: Entrega de claves, autorización y recuperación (modernizado)

**Feature Branch**: `018-entrega-claves-recuperacion`

**Created**: 2026-12-06

**Status**: Draft

**Input**: Fase 7 del plan de modernización (`plan-de-modernizacion.md:68`):
S-05 Entrega, rechazo y recuperación. Aterriza **A-14** (claves solo del
vendedor), **A-27** (modal único de clave privada) y **A-19** (descarga real) y
moderniza el comportamiento ACTUAL de entrega, autorización y recuperación
cubierto por el árbitro `c04-entrega` (10 tests) y `c06-recuperacion` (11
tests). El dominio lo delimita la spec inversa
`specs/005-entrega-claves-recuperacion/spec.md`, que es su contrato de origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el comportamiento
MODERNIZADO de la entrega, la autorización y la recuperación. Cada cambio
respecto de lo congelado cita la decisión de negocio que lo autoriza
(constitución, Principio I). El comportamiento que no cambia se preserva tal
cual y sigue congelado por el árbitro.

**Enmienda 2026-12-06 determinante del alcance**: por decisión del negocio
(titular del repositorio), el sistema de validación de disputas (**P2**), el
dinero congelado hasta el veredicto (**P2b**), la apelación humana y la
resolución del rechazo inalcanzable (**A-01**) pasan al backlog de **EVOLUCIÓN**
del proyecto y **quedan fuera** de esta fase de modernización. Ver la enmienda
en `plan-de-modernizacion.md` y la actualización de A-01 en
`registro-de-anomalias.md`.

**Alcance**: entrega de la IV y la clave cifradas a la clave pública ECIES del
comprador; autorización del comprador como puerta de cobro; recuperación del
comprador con la frontera temporal vigente; descarga y descifrado reales del
dataset publicado por S-07; interfaz de clave privada única y trato de las
claves conforme a A-14, en el cliente nuevo `client-v2/`.

**Fuera de alcance**:

- **P2/P2b, apelación humana y A-01**: evolución, no modernización (enmienda
  2026-12-06). El contrato portado conserva `rejectPassword` como
  comportamiento congelado (c06 RN-37) pero el cliente nuevo **no** expone el
  rechazo, igual que el legado (la inaccesibilidad es A-01, diferida).
- La compra y el pago (S-03, spec `015`); las puertas de cobro, comisiones y
  cierre (S-04, spec `016`); la receta física, el cifrado y el formato del
  dataset (S-07, spec `017`, contrato `dataset-format.md`); la frontera temporal
  como dominio y la cifra de plazo (S-08, spec `013`), que aquí solo se
  consume.
- La infraestructura y el corte de credenciales (S-10) y el cliente legado
  `client/`, que no se toca (estrangulamiento; su red congelada permanece
  intacta).

## Clarifications

### Session 2026-12-06

- Q: El comprador necesita su clave privada para descifrar la IV y la clave recibidas; ¿cómo la obtiene el cliente nuevo? → A: La introduce en un campo tipo password y se descifra en local; se usa solo en memoria y se borra tras el descifrado (fiel al legado). El riesgo residual se registra para evolución.
- Q: ¿El cliente nuevo debe descifrar entregas históricas hechas con el cliente legado (`eth-ecies`), o solo las nuevas? → A: Solo las nuevas; se usa un ECIES moderno autoconsistente sin compatibilidad con el ciphertext histórico (P25: datos perdidos; corte). Cambio de formato registrado como decisión 2026-12-06.
- Q: En el momento de entregar, ¿de dónde obtiene el vendedor la IV y la clave del dataset? → A: El vendedor las reintroduce manualmente al entregar; el cliente no persiste los secretos (fiel al legado; respeta A-14).
- Q: ¿La descarga debe soportar datasets grandes con memoria acotada o basta con datasets pequeños en memoria? → A: Streaming a disco parte a parte, con memoria acotada, como el legado (`streamsaver@^2.0.2`, `Buyer.js:11,180`).
- Q: ¿Cómo se implementa ese streaming a disco de forma multiplataforma? → A: Con `native-file-system-adapter` (dependencia aprobada el 2026-12-06) y Service Worker autoalojado: API nativa en Chromium y streaming por Service Worker fuera de Chromium; se detecta y avisa si cae al fallback en memoria. Validación de esta fase: 2 GB con memoria acotada.

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — El vendedor entrega las claves: una sola vez, y arranca su reloj (Prioridad: P1)

El vendedor aporta la IV y la clave del dataset (las obtuvo al publicar en S-07)
y las entrega al comprador **cifradas a la clave pública ECIES del comprador**.
La entrega es única e irrevocable por operación: un segundo intento se revierte
y la primera entrega queda intacta. El reloj del vendedor arranca en el bloque
de la entrega. El contrato permite la entrega aunque el comprador no haya
registrado clave pública; quien exige la clave pública es la interfaz, no el
contrato.

**Por qué esta prioridad**: es el acto contractual que decide el destino del
dinero custodiado; de su único e irrevocable envío dependen todos los caminos
posteriores.

**Prueba independiente**: entregar claves y comprobar que quedan registradas;
reintentar y comprobar el rechazo; entregar sin clave pública del comprador y
comprobar que prospera; verificar con `c04-entrega` (10 tests).

**Escenarios de aceptación**:

1. **Dado** una operación con compra pagada, **cuando** el vendedor entrega la
   IV y la clave cifradas, **entonces** quedan registradas y legibles en la
   operación (c04-entrega, RN-24).
2. **Dado** una entrega ya realizada, **cuando** el vendedor intenta entregar de
   nuevo, **entonces** la operación se revierte y la primera entrega queda
   intacta (c04-entrega, RN-24).
3. **Dado** una entrega confirmada en el bloque t, **cuando** se consulta el
   punto de control del reloj del vendedor, **entonces** vale t (c04-entrega,
   RN-25).
4. **Dado** un comprador SIN clave pública registrada, **cuando** el vendedor
   entrega, **entonces** la entrega PROSPERA: la exigencia de clave pública vive
   en la interfaz, no en el contrato (c04-entrega, RN-22/A-02).
5. **Dado** el material entregado, **cuando** una cuenta cualquiera lo lee,
   **entonces** lee las dos cadenas cifradas (base64), pero **solo** el
   comprador puede descifrarlas con su clave privada (c04-entrega, RN-26/A-06;
   entrega ECIES).

---

### Historia de usuario 2 — El comprador autoriza el cobro: irreversible e idempotente (Prioridad: P1)

El comprador puede autorizar la retirada del dinero por el vendedor. La
autorización exige que la entrega se haya realizado, no tiene retractación y es
idempotente: autorizar dos veces prospera.

**Por qué esta prioridad**: es la puerta de cobro inmediato (S-04) y el gesto de
conformidad del comprador; su irreversibilidad e idempotencia están congeladas.

**Prueba independiente**: autorizar tras la entrega y comprobar que prospera;
reintentar y comprobar que también prospera; intentar autorizar antes de la
entrega y comprobar el rechazo.

**Escenarios de aceptación**:

1. **Dado** una entrega realizada, **cuando** el comprador autoriza, **entonces**
   la autorización prospera y habilita el cobro inmediato del vendedor
   (c04-entrega, RN-27; puerta en S-04).
2. **Dado** una autorización ya concedida, **cuando** el comprador autoriza de
   nuevo, **entonces** la operación PROSPERA: es idempotente (c04-entrega,
   RN-27/A-46).
3. **Dado** una operación sin entrega, **cuando** el comprador intenta
   autorizar, **entonces** la operación se revierte (c04-entrega, RN-27).

---

### Historia de usuario 3 — La recuperación del comprador: frontera vigente, total y deshace la compra (Prioridad: P1)

El comprador puede recuperar íntegramente su dinero si NO se ha enviado
contraseña y ha transcurrido el plazo vigente desde el pago, con comparación
INCLUSIVA: en el segundo exacto del límite ya recupera; un segundo antes se
revierte. La recuperación devuelve el 100 % sin comisión y deshace la compra: la
marca de comprador se apaga, el localizador se borra, el historial y la lista
personal se reordenan con swap-delete y la recompra vuelve a ser posible. Solo
el comprador puede recuperar.

**Por qué esta prioridad**: es la única vía de salida del dinero para el
comprador; su frontera y su efecto de deshacer-compra están congelados con 11
tests y saldos exactos.

**Prueba independiente**: recuperar un segundo antes del límite (revertido) y en
el segundo exacto (recuperación íntegra); comprobar que tras recuperar la marca
de comprador está apagada, el localizador borrado y la recompra posible;
intentar recuperar desde otra cuenta y comprobar el rechazo.

**Escenarios de aceptación**:

1. **Dado** una compra sin entrega, **cuando** el comprador recupera un segundo
   antes del límite, **entonces** la recuperación se REVIERTE (c06-recuperacion,
   RN-34).
2. **Dado** la misma situación en el segundo exacto del límite, **cuando** el
   comprador recupera, **entonces** recibe el 100 % de su pago, sin comisión
   (c06-recuperacion, RN-34; la comisión vive en S-04).
3. **Dado** una recuperación que prospera, **cuando** se consulta la marca de
   comprador y el localizador, **entonces** la marca está apagada y el
   localizador borrado (c06-recuperacion, RN-36).
4. **Dado** la misma recuperación, **cuando** se consultan el historial y la
   lista del comprador, **entonces** se reordenan con swap-delete y la recompra
   del mismo dataset vuelve a ser posible (c06-recuperacion, RN-36/RN-13/RN-16).
5. **Dado** una operación ajena, **cuando** una cuenta que no es el comprador
   intenta recuperar, **entonces** la operación se revierte: solo el comprador
   (c06-recuperacion).
6. **Dado** una entrega realizada —aunque el contenido sea basura—, **cuando**
   el comprador intenta recuperar pasado el plazo, **entonces** la recuperación
   se REVIERTE para siempre (c06-recuperacion, RN-35).

---

### Historia de usuario 4 — El comprador descarga y descifra el dataset real (Prioridad: P2)

El comprador con entrega realizada puede descargar el dataset publicado por S-07
y descifrarlo con la IV y la clave que obtuvo de la entrega. La descarga usa el
formato de `dataset-format.md`: directorio de partes `part_%04d.txt`, nonce por
índice a partir de la IV base y AES-256-GCM. El botón de descarga de las
operaciones cerradas descarga de verdad (A-19); no apunta a un enlace vacío.

**Por qué esta prioridad**: es el valor final para el comprador y donde el
legado falla (A-19); depende de la entrega (US1) y del formato de S-07.

**Prueba independiente**: con una entrega válida, descargar y descifrar el
dataset y compararlo byte a byte con el original; repetir desde una operación
cerrada.

**Escenarios de aceptación**:

1. **Dado** un dataset publicado por S-07 y una entrega válida, **cuando** el
   comprador descarga, **entonces** obtiene el fichero original tras descifrar
   con la IV y la clave entregadas.
2. **Dado** una operación cerrada con entrega, **cuando** el comprador usa su
   botón de descarga, **entonces** descarga el dataset real (A-19 corregido),
   no un enlace vacío.
3. **Dado** un dataset grande, **cuando** el comprador lo
   descarga, **entonces** se escribe a disco de forma incremental sin agotar la
   memoria del navegador (fiel al streaming del legado).

---

### Historia de usuario 5 — Una sola interfaz de clave privada y claves tratadas conforme a A-14 (Prioridad: P3)

La interfaz de clave privada es única (A-27): desaparece la duplicación entre
operaciones activas y cerradas, con una sola condición explícita. El cliente
nuevo no muestra la clave ni la IV en claro a terceros ni las persiste en claro:
el vendedor las aporta para entregar y el comprador las descifra localmente con
su clave privada (A-14/P14).

**Por qué esta prioridad**: son anomalías de superficie (A-14, A-27) que afectan
a la confianza; no bloquean el flujo de dinero pero deben modernizarse.

**Prueba independiente**: comprobar que existe un único modal de clave privada
con una única condición; comprobar que la clave y la IV no se muestran en claro
a terceros ni quedan persistidas en claro por el cliente nuevo.

**Escenarios de aceptación**:

1. **Dado** el cliente nuevo, **cuando** se compara la interfaz de clave privada
   de operaciones activas y cerradas, **entonces** es una sola (A-27).
2. **Dado** una entrega o una descarga, **cuando** se inspecciona el cliente,
   **entonces** la clave y la IV no se muestran en claro a terceros ni se
   persisten en claro (A-14/P14).

---

### Casos límite

- ¿Segunda entrega? → Se revierte; la primera queda intacta (RN-24).
- ¿Comprador sin clave pública y el vendedor entrega? → La entrega prospera: el
  guard es de la interfaz, no del contrato (RN-22).
- ¿El comprador autoriza dos veces? → Las dos prosperan: idempotente (RN-27).
- ¿Recuperación un segundo antes del límite? → Se revierte; en el segundo
  exacto recupera el 100 % (RN-34).
- ¿Hubo entrega aunque sea basura y el comprador intenta recuperar? → Imposible
  para siempre; el vendedor cobra al plazo (RN-35).
- ¿Una cuenta ajena intenta recuperar? → Se revierte: solo el comprador (c06).
- ¿Descarga de una operación cerrada? → Descarga el dataset real (A-19), no un
  enlace vacío.
- ¿Clave pública ilegible o vacía al entregar? → Se avisa en la interfaz; el
  contrato no la exige (RN-22).
- ¿Dónde se guarda la clave privada del comprador? → No se persiste: se usa solo
  en memoria para descifrar y se borra al terminar (riesgo residual para
  evolución).
- ¿Dataset grande? → Se descarga en streaming a disco, parte a parte,
  con memoria acotada (como el legado).

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: El sistema DEBE aceptar la entrega de la IV y la clave cifradas
  UNA sola vez por operación; un segundo envío DEBE revertirse dejando la primera
  entrega intacta (c04-entrega, RN-24).
- **FR-002**: El sistema DEBE fijar el punto de control del reloj del vendedor en
  el timestamp del bloque de la entrega (c04-entrega, RN-25; el reloj como
  dominio vive en S-08).
- **FR-003**: El sistema DEBE permitir la entrega aunque el comprador no haya
  registrado clave pública; la exigencia de clave pública vive en la interfaz,
  no en el contrato (c04-entrega, RN-22/A-02).
- **FR-004**: La IV y la clave cifradas DEBEN leer vacío («») antes de la
  entrega y DEBEN ser legibles por cualquier cuenta tras ella (c04-entrega,
  RN-26/A-06); al ir cifradas a la clave pública del comprador, solo el comprador
  puede descifrarlas.
- **FR-005**: La entrega DEBE cifrar por separado la IV y la clave a la clave
  pública ECIES del comprador y subirlas como dos cadenas; el comprador las
  descifra con su clave privada. El esquema ECIES DEBE ser autoconsistente dentro
  del cliente nuevo: NO se exige compatibilidad con el `eth-ecies` histórico
  (decisión 2026-12-06; P25 y corte).
- **FR-006**: La autorización del comprador DEBE exigir entrega realizada, DEBE
  ser irreversible (sin retractación) e idempotente (c04-entrega, RN-27/A-46; su
  efecto de puerta de cobro en S-04).
- **FR-007**: La recuperación del comprador DEBE exigir que NO se haya enviado
  contraseña y que el plazo vigente desde el pago esté cumplido con comparación
  INCLUSIVA; DEBE devolver el 100 % sin comisión (c06-recuperacion, RN-34; el
  plazo y la frontera los fija S-08).
- **FR-008**: Con contraseña enviada —aunque sea basura— la recuperación DEBE ser
  imposible para siempre y el vendedor DEBE poder cobrar al cumplirse el plazo
  (c06-recuperacion, RN-35).
- **FR-009**: La recuperación que prospera DEBE deshacer la compra: marca de
  comprador apagada, localizador borrado, historial y lista del comprador
  reordenados con swap-delete, y recompra posible (c06-recuperacion,
  RN-36/RN-13/RN-16).
- **FR-010**: Solo el comprador DEBE poder recuperar su dinero; cualquier otra
  cuenta obtiene un rechazo (c06-recuperacion).
- **FR-011**: La recuperación NO DEBE generar ni tocar las fees del propietario
  (c06-recuperacion, RN-31).
- **FR-012**: La descarga del comprador DEBE obtener el dataset real publicado
  por S-07 y descifrarlo con la IV y la clave entregadas conforme a
  `dataset-format.md`: esto incluye las operaciones cerradas (A-19 corregido).
  Para descifrar, el comprador aporta su clave privada en un campo tipo
  password; el cliente DEBE usarla solo en memoria y borrarla tras completar el
  descifrado, sin persistirla nunca (mitigación del riesgo residual, que se
  registra para evolución).
- **FR-013**: La interfaz de clave privada DEBE ser única, sin la duplicación de
  condiciones del legado (A-27).
- **FR-014**: El cliente nuevo NO DEBE mostrar ni persistir en claro la clave ni
  la IV a terceros; el vendedor las reintroduce manualmente al entregar y el
  cliente no las guarda, y el comprador las descifra localmente con su clave
  privada (A-14/P14).
- **FR-015**: La descarga DEBE transmitir a disco de forma incremental, parte a
  parte, sin cargar el dataset completo en memoria, para soportar datasets
  grandes sin colapso de memoria, fiel al streaming del legado
  (`streamsaver@^2.0.2`, `Buyer.js:11,180`).

### Anomalías conservadas tal cual

Esta spec **preserva** en sus requisitos las anomalías A-06 (los secretos
cifrados son legibles por cualquier cuenta) como consecuencia del almacenamiento
on-chain de la entrega, y la semántica «enviar = el vendedor cobra al plazo»
(RN-35). **Corrige** A-14 (trato de claves), A-27 (modal único) y A-19 (descarga
real), autorizadas por la decisión de negocio 2026-12-06 y el plan enmendado.

### Fuera del alcance de comportamiento (evolución)

P2 (sistema de validación de disputas), P2b (dinero congelado hasta el veredicto),
la apelación humana y A-01 (rechazo inalcanzable) **no** se implementan en esta
fase: pertenecen a la evolución del proyecto (enmienda 2026-12-06). El rechazo
(`rejectPassword`) permanece como comportamiento contractual congelado (c06
RN-37) pero el cliente nuevo no lo expone, igual que el legado.

### Entidades clave

- **Entrega**: IV y clave cifradas a la clave pública del comprador; única e
  irrevocable; vacía antes; legible como cadenas cifradas después; descifrable
  solo por el comprador.
- **Reloj del vendedor**: arranca en el bloque de la entrega; habilita su cobro
  al plazo o de inmediato con autorización (puertas en S-04).
- **Reloj del comprador**: arranca en el pago (S-03); habilita su recuperación
  al plazo, solo si no hubo entrega.
- **Autorización del comprador**: conformidad irreversible e idempotente tras la
  entrega; puerta de cobro inmediato.
- **Recuperación**: devolución íntegra al comprador que deshace la compra; solo
  del comprador; frontera inclusiva.
- **Dataset descargable**: directorio de partes + manifiesto de S-07; se descifra
  con la IV y la clave entregadas.
- **Interfaz de clave privada**: una sola, con una única condición (A-27).
- **Clave privada del comprador (efímera)**: la aporta el comprador para
  descifrar; vive solo en memoria y se borra al terminar el descifrado.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: El árbitro completo sigue en **235/235**, sin modificar ningún test
  congelado ni ningún fichero del legado.
- **SC-002**: Los 10 tests de `c04-entrega` y los 11 de `c06-recuperacion` siguen
  en verde sin modificar el código de producción congelado.
- **SC-003**: La entrega, la autorización y la recuperación del golden master
  on-chain se reproducen byte a byte (saldos en wei) sin modificar el contrato
  portado más allá de lo ya congelado.
- **SC-004**: Un comprador descarga y descifra el dataset real de una operación
  activa y de una cerrada; el resultado coincide byte a byte con el original.
- **SC-005**: La clave y la IV no se muestran en claro a terceros ni se
  persisten en claro por el cliente nuevo; existe un único modal de clave
  privada.
- **SC-006**: `git diff` de `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js` y `secret.js` está vacío.

## Assumptions

- El comportamiento de entrega/autorización/recuperación está fijado por
  `specs/005-entrega-claves-recuperacion/spec.md`; esta spec solo lo moderniza en
  `client-v2/`.
- La clave pública ECIES del comprador ya se recupera de la firma de la compra
  (S-03, `client-v2/src/lib/purchase.ts`); esta fase la consume.
- La IV y la clave nacen en S-07 y el formato físico lo fija `dataset-format.md`;
  esta fase no reimplementa el cifrado del dataset, solo lo consume para la
  descarga.
- El plazo y su frontera (inclusiva) los fija S-08 (`specs/013-tiempos-plazos`);
  aquí se consumen tal como están congelados en `c06-recuperacion`.
- El rechazo y la política de disputas pertenecen a la evolución (enmienda
  2026-12-06); esta fase no los implementa en la interfaz.
- No se añaden dependencias nuevas para la entrega ECIES; se reutilizan las ya
  aprobadas (`ethers`) y WebCrypto, como en S-07. Cualquier dependencia adicional
  exigiría justificación y aprobación (constitución, Principio IV).
- La descarga a disco usa `native-file-system-adapter` con Service Worker
  autoalojado (dependencia aprobada el 2026-12-06): API nativa en Chromium y
  streaming por Service Worker fuera de Chromium, con detección y aviso si cae
  al fallback en memoria. El legado usaba StreamSaver (`Buyer.js:11,180`;
  `streamsaver@^2.0.2`); esta fase preserva el comportamiento de descarga en
  streaming. La validación de esta fase es de 2 GB con memoria acotada; otros
  tamaños y navegadores quedan para la revisión de evolución.
