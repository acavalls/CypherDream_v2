# Especificación de la feature: Entrega de claves, rechazo y recuperación

**Feature Branch**: `005-entrega-claves-recuperacion`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-05 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «entrega de claves, rechazo y recuperación» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización (P1 plazo de 5 días, P2 sistema de validación, P14 claves solo del vendedor) se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA del comportamiento descrito. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: la entrega de la IV y la clave cifradas por el vendedor, la autorización del comprador como retirada, el rechazo del comprador y la recuperación del dinero por el comprador, incluidas las vistas de aplicación donde ocurren.

**Fuera de alcance**: la compra y el pago (S-03), las puertas de cobro y las comisiones (S-04), la frontera temporal como dominio (S-08), la criptografía y la receta física del dataset (S-07).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — El vendedor entrega las claves: una sola vez, al enviar arranca su reloj (Prioridad: P1)

El vendedor envía la IV y la clave cifradas de su dataset al comprador. La entrega es única e irrevocable por operación: un segundo intento se revierte y la primera entrega queda intacta. El reloj del vendedor arranca al ENVIAR (el punto de control es el momento del bloque de la entrega). El contrato permite la entrega aunque el comprador no haya registrado clave pública: quien exige la clave pública es la interfaz de mis-operaciones, no el contrato.

**Por qué esta prioridad**: es el acto contractual que decide el destino del dinero custodiado; de su único e irrevocable envío dependen todos los caminos posteriores.

**Prueba independiente**: entregar claves y comprobar que quedan registradas; reintentar la entrega y comprobar el rechazo; entregar sin clave pública registrada del comprador y comprobar que prospera; verificar con c04-entrega (10 tests).

**Escenarios de aceptación**:

1. **Dado** una operación con compra pagada, **cuando** el vendedor envía la IV y la clave cifradas, **entonces** quedan registradas y legibles en la operación (test c04-entrega, RN-24).
2. **Dado** una entrega ya realizada, **cuando** el vendedor intenta enviar de nuevo, **entonces** la operación se revierte y la primera entrega queda intacta (test c04-entrega, RN-24).
3. **Dado** una entrega confirmada en el momento t, **cuando** se consulta el punto de control del reloj del vendedor, **entonces** vale t: el reloj arranca al ENVIAR (test c04-entrega, RN-25).
4. **Dado** un comprador SIN clave pública registrada, **cuando** el vendedor entrega las claves, **entonces** la entrega PROSPERA: el guard de clave pública vive en la interfaz de mis-operaciones, no en el contrato (test c04-entrega, RN-22/A-02).
5. **Dado** una operación sin entrega, **cuando** cualquier cuenta lee la IV y la clave, **entonces** leen vacío («») (test c04-entrega).
6. **Dado** una entrega realizada, **cuando** una cuenta CUALQUIERA (no el comprador) lee la IV y la clave cifradas, **entonces** las lee: son legibles por cualquier cuenta (test c04-entrega, RN-26; anomalía del mapa A-06).

---

### Historia de usuario 2 — El comprador autoriza el cobro: irreversible e idempotente (Prioridad: P1)

El comprador puede autorizar la retirada del dinero por el vendedor. La autorización exige que las claves hayan sido enviadas, no tiene retractación y es idempotente: autorizar dos veces prospera.

**Por qué esta prioridad**: es la puerta de cobro inmediato (S-04) y el gesto de conformidad del comprador; su irreversibilidad e idempotencia están congeladas.

**Prueba independiente**: autorizar tras la entrega y comprobar que prospera; reintentar y comprobar que la segunda también prospera; intentar autorizar antes de la entrega y comprobar el rechazo.

**Escenarios de aceptación**:

1. **Dado** una entrega de claves realizada, **cuando** el comprador autoriza la retirada, **entonces** la autorización prospera y habilita el cobro inmediato del vendedor (test c04-entrega, RN-27; puerta documentada en S-04).
2. **Dado** una autorización ya concedida, **cuando** el comprador autoriza de nuevo, **entonces** la operación PROSPERA: la autorización es idempotente (test c04-entrega, RN-27/A-46).
3. **Dado** una operación sin entrega de claves, **cuando** el comprador intenta autorizar, **entonces** la operación se revierte: autorizar exige contraseña enviada (test c04-entrega, RN-27).

---

### Historia de usuario 3 — La recuperación del comprador: estricta, total y deshace la compra (Prioridad: P1)

El comprador puede recuperar íntegramente su dinero si NO se ha enviado contraseña y han pasado los 5 minutos desde el pago, con comparación ESTRICTA: en el segundo exacto del límite se revierte; un segundo después devuelve el 100 %. La recuperación deshace la compra: la marca de comprador se apaga, el localizador se borra, el historial y la lista personal del comprador se reordenan moviendo la última entrada al hueco, y la recompra vuelve a ser posible. Solo el comprador puede recuperar.

**Por qué esta prioridad**: es la única vía de salida del dinero para el comprador; su frontera estricta y su efecto de deshacer-compra están congelados con 11 tests y saldos exactos.

**Prueba independiente**: recuperar en el segundo exacto (revertido) y un segundo después (recuperación íntegra); comprobar que tras recuperar la marca de comprador está apagada, el localizador borrado y la recompra posible; intentar recuperar desde otra cuenta y comprobar el rechazo.

**Escenarios de aceptación**:

1. **Dado** una compra sin contraseña enviada, **cuando** el comprador intenta recuperar en el segundo exacto del plazo desde el pago, **entonces** la recuperación se REVIERTE (test c06-recuperacion: 7300 revierte, RN-34/RN-47).
2. **Dado** la misma situación un segundo después del límite (t+301), **cuando** el comprador recupera, **entonces** recibe el 100 % de su pago, sin comisión (test c06-recuperacion: 7301 recupera 2 ETH completos; comisión en S-04).
3. **Dado** una recuperación que prospera, **cuando** se consulta la marca de comprador y el localizador del dataset, **entonces** la marca está apagada y el localizador borrado: la compra queda deshecha (test c06-recuperacion, RN-36).
4. **Dado** la misma recuperación, **cuando** se consulta el historial y la lista personal del comprador, **entonces** están reordenados moviendo la última entrada al hueco, y la recompra del mismo dataset vuelve a ser posible (test c06-recuperacion, RN-36/RN-13/RN-16).
5. **Dado** una operación ajena, **cuando** una cuenta que no es el comprador intenta recuperar, **entonces** la operación se revierte: solo el comprador puede recuperar (test c06-recuperacion).

---

### Historia de usuario 4 — Con contraseña enviada, la recuperación muere para siempre (Prioridad: P2)

En cuanto existe una entrega de claves —aunque el contenido sea basura—, la recuperación del comprador es imposible para siempre: el vendedor cobrará al cumplirse el plazo. La defensa del comprador ante una entrega inválida (el rechazo) es inalcanzable en la interfaz: el modal ligado a la marca de entrega inválida nunca se activa.

**Por qué esta prioridad**: es el hallazgo más severo del dominio (dinero del comprador perdido ante entrega basura); el rechazo inalcanzable está congelado como bug con testigos de código e interfaz.

**Prueba independiente**: entregar claves con contenido basura, esperar el plazo y comprobar que la recuperación se revierte mientras el cobro del vendedor prospera; intentar alcanzar el modal de rechazo en la interfaz y comprobar que su condición nunca se activa.

**Escenarios de aceptación**:

1. **Dado** una entrega de claves realizada aunque su contenido sea basura, **cuando** el comprador intenta recuperar tras el plazo, **entonces** la recuperación se REVIERTE: con contraseña enviada es imposible para siempre (test c06-recuperacion, RN-35).
2. **Dado** la misma entrega basura y el plazo cumplido, **cuando** el vendedor retira, **entonces** su cobro PROSPERA (test c06-recuperacion, RN-35; puertas en S-04).
3. **Dado** un comprador ante una entrega inválida en la interfaz, **cuando** busca el modal de rechazo, **entonces** no puede alcanzarlo: está ligado a una marca que nunca se activa (anomalía A-01; Buyer.js:32, 175, 362-365; contradicción 01).

---

### Historia de usuario 5 — El rechazo del comprador cuando se ejecuta por contrato (Prioridad: P2)

El rechazo del comprador (por contrato) borra la IV y la clave (vuelven a leer vacío), impide que el vendedor reenvíe, y reabre la recuperación: al cumplirse el plazo desde el pago, el comprador puede recuperar.

**Por qué esta prioridad**: es el único mecanismo de deshacer una entrega; su alcance real está reducido por el rechazo inalcanzable de la interfaz (A-01), pero su comportamiento contractual está congelado.

**Prueba independiente**: rechazar una entrega y comprobar que la IV y la clave leen vacío, que el vendedor no puede reenviar y que la recuperación prospera al cumplirse el plazo.

**Escenarios de aceptación**:

1. **Dado** una entrega realizada, **cuando** el comprador rechaza, **entonces** la IV y la clave vuelven a leer vacío («») (test c06-recuperacion, RN-37).
2. **Dado** un rechazo realizado, **cuando** el vendedor intenta reenviar las claves, **entonces** la operación se revierte: no puede reenviar (test c06-recuperacion, RN-37).
3. **Dado** un rechazo realizado, **cuando** se cumple el plazo desde el pago, **cuando** el comprador recupera, **entonces** la recuperación PROSPERA (test c06-recuperacion: 7500 revierte, 7501 recupera, RN-37/RN-20).

---

### Historia de usuario 6 — La descarga y las pantallas del comprador (Prioridad: P3)

La descarga del comprador usa un gestor de descarga por flujos y el recorrido de identificación del dataset (dominio S-07). El botón de descarga de las operaciones cerradas apunta a un enlace vacío. El modal de clave privada existe duplicado en la interfaz: una copia en operaciones activas protegida por el estado de contraseña y otra en cerradas con la condición fija a verdadero. Y tras publicar, la clave simétrica y la IV se muestran en texto claro para copiarlas y se reintroducen a mano en mis-operaciones.

**Por qué esta prioridad**: son los comportamientos de superficie del dominio, visibles al usuario y congelados como anomalías de interfaz.

**Prueba independiente**: descargar un dataset activo y comprobar el flujo; usar el botón de descarga de una cerrada y comprobar el enlace vacío; comparar las dos copias del modal de clave privada; observar el render en claro de la clave tras publicar.

**Escenarios de aceptación**:

1. **Dado** una operación activa del comprador, **cuando** descarga el dataset, **entonces** la descarga usa el gestor por flujos y el recorrido de identificación (dominio S-07).
2. **Dado** una operación cerrada, **cuando** el comprador usa su botón de descarga, **entonces** el enlace está vacío: no descarga nada (anomalía A-19; también en S-04).
3. **Dado** la interfaz del comprador, **cuando** se comparan el modal de clave privada de operaciones activas y el de cerradas, **entonces** son dos copias de la misma interfaz con condiciones distintas: la de activas protegida por el estado de contraseña, la de cerradas con la condición fijada a verdadero (anomalía A-27; Buyer.js:371-383 frente a 423-441; contradicción 12).
4. **Dado** un vendedor que acaba de publicar, **cuando** observa su pantalla, **entonces** la clave simétrica y la IV se muestran en texto claro para copiarlas, y deben reintroducirse a mano en mis-operaciones (anomalía A-14; Forms.js:578-589, MyDeals.js:198-214).

---

### Casos límite

- ¿Qué ocurre cuando el vendedor intenta una segunda entrega? → Se revierte; la primera queda intacta (RN-24).
- ¿Qué ocurre cuando el comprador no tiene clave pública registrada y el vendedor entrega? → La entrega prospera: el guard es de la interfaz, no del contrato (RN-22/A-02).
- ¿Qué ocurre cuando el comprador autoriza dos veces? → Las dos prosperan: idempotente (RN-27/A-46).
- ¿Qué ocurre cuando el comprador recupera en el segundo exacto del plazo? → Se revierte; un segundo después recupera el 100 % (RN-34/RN-47).
- ¿Qué ocurre cuando hubo entrega aunque sea basura y el comprador intenta recuperar? → Imposible para siempre; el vendedor cobra al plazo (RN-35/A-01).
- ¿Qué ocurre cuando el comprador rechaza? → IV y clave a vacío, sin reenvío, recuperación reabierta al plazo (RN-37/RN-20).
- ¿Qué ocurre cuando una cuenta ajena intenta recuperar? → Se revierte: solo el comprador (c06).
- ¿Qué ocurre cuando el comprador usa la descarga de una operación cerrada? → Enlace vacío: no descarga nada (A-19).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE aceptar la entrega de la IV y la clave cifradas UNA sola vez por operación; un segundo envío DEBE revertirse dejando la primera entrega intacta (test c04-entrega, RN-24).
- **FR-002**: El sistema DEBE fijar el punto de control del reloj del vendedor en el momento del bloque de la entrega (test c04-entrega, RN-25; el reloj como dominio vive en S-08).
- **FR-003**: El sistema DEBE permitir la entrega aunque el comprador no haya registrado clave pública: la exigencia de clave pública vive en la interfaz de mis-operaciones, no en el contrato (test c04-entrega, RN-22/A-02).
- **FR-004**: La IV y la clave cifradas DEBEN leer vacío («») antes de la entrega y DEBEN ser legibles por CUALQUIER cuenta tras ella (test c04-entrega, RN-26; anomalía del mapa A-06).
- **FR-005**: La autorización del comprador DEBE exigir contraseña enviada, DEBE ser irreversible (sin retractación) e idempotente (test c04-entrega, RN-27/A-46; su efecto de puerta de cobro en S-04).
- **FR-006**: La recuperación del comprador DEBE exigir que NO se haya enviado contraseña y que el plazo desde el pago esté cumplido con comparación ESTRICTA: en el segundo exacto se revierte; en t+301 devuelve el 100 % sin comisión (test c06-recuperacion, RN-34/RN-47).
- **FR-007**: Con contraseña enviada —aunque sea basura— la recuperación DEBE ser imposible para siempre y el vendedor DEBE poder cobrar al cumplirse el plazo (test c06-recuperacion, RN-35).
- **FR-008**: La defensa del comprador ante una entrega inválida DEBE ser inalcanzable: el modal de rechazo está ligado a una marca que nunca se activa (anomalía A-01; Buyer.js:32, 175, 362-365; contradicción 01).
- **FR-009**: El rechazo del comprador DEBE borrar la IV y la clave (leer vacío), DEBE impedir el reenvío del vendedor y DEBE reabrir la recuperación al cumplirse el plazo desde el pago (test c06-recuperacion, RN-37/RN-20).
- **FR-010**: La recuperación que prospera DEBE deshacer la compra: marca de comprador apagada, localizador borrado, historial y lista del comprador reordenados moviendo la última entrada al hueco, y recompra posible (test c06-recuperacion, RN-36/RN-13/RN-16).
- **FR-011**: Solo el comprador DEBE poder recuperar su dinero: cualquier otra cuenta obtiene un rechazo (test c06-recuperacion).
- **FR-012**: La descarga del comprador DEBE usar el gestor por flujos y el recorrido de identificación del dataset (dominio S-07); el botón de descarga de las cerradas DEBE apuntar a un enlace vacío (anomalía A-19).
- **FR-013**: El modal de clave privada DEBE existir duplicado con condiciones distintas: en activos protegido por el estado de contraseña, en cerrados con la condición fijada a verdadero (anomalía A-27; Buyer.js:371-383 frente a 423-441; contradicción 12).
- **FR-014**: Tras publicar, la clave simétrica y la IV DEBEN mostrarse en texto claro para copiarlas y DEBEN reintroducirse a mano en mis-operaciones (anomalía A-14; Forms.js:578-589, MyDeals.js:198-214).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-01, A-07, A-14 y A-27. Ninguna se corrige en esta fase (constitución, Principio III).

### Divergencia documental registrada (tal cual, sin corregir)

El Tutorial de la aplicación promete garantías que el contrato no implementa: plazos de 4 días, reenvío tras rechazo, arbitraje y baneos (anomalía A-07; Tutorial.js:157-166). Esta spec NO documenta las promesas del Tutorial como comportamiento: quedan registradas como divergencia documental congelada.

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. El plazo de negocio de ambos relojes debe ser de 5 DÍAS (acta 2026-11-18, P1); el actual es de 5 MINUTOS.
2. Debe existir un sistema de validación que congele el dinero hasta un veredicto (acta 2026-11-18, P2).
3. Las claves solo deben ser accesibles por el vendedor, para nadie más (acta 2026-11-18, P14); el render en claro de FR-014 contradice ese requisito futuro.

### Entidades clave

- **Entrega**: IV y clave cifradas asociadas a una operación; única e irrevocable; vacía antes; legible por cualquiera después; borrada por el rechazo.
- **Reloj del vendedor**: arranca al enviar la entrega; habilita su cobro al plazo (puertas en S-04).
- **Reloj del comprador**: arranca en el pago (S-03); habilita su recuperación al plazo, solo si no hubo entrega.
- **Autorización del comprador**: conformidad irreversible e idempotente tras la entrega; puerta de cobro inmediato.
- **Rechazo**: acto del comprador que borra la entrega, bloquea el reenvío y reabre la recuperación; inalcanzable desde la interfaz actual (A-01).
- **Recuperación**: devolución íntegra al comprador que deshace la compra; solo del comprador; frontera estricta.
- **Modal de clave privada**: interfaz duplicada con condiciones distintas (A-27).

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 10 tests de caracterización de c04-entrega permanecen en verde sin modificación de código de producción.
- **SC-002**: Los 11 tests de c06-recuperacion permanecen en verde sin modificación de código de producción.
- **SC-003**: Los pasos de entrega, autorización y recuperación del golden master on-chain se reproducen byte a byte (saldos en wei) sin modificación de código de producción.
- **SC-004**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- Los relojes como dominio (plazos, fronteras, decisión de 5 días) viven en S-08; aquí se congela el ARRANQUE de ambos relojes y sus condiciones de uso.
- La criptografía del dataset (cifrado, IV, clave, descarga por flujos) vive en S-07; aquí se congela quién puede leer qué y cuándo.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
- Las decisiones P1, P2 y P14 se ejecutarán en la fase de modernización, no en esta: su inclusión aquí es solo de contexto.
