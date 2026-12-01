# Especificación de la feature: Tiempos y plazos

**Feature Branch**: `008-tiempos-plazos`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-08 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «tiempos y plazos» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización (P1/P1b plazo de 5 días, P11 frontera inclusiva) se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA del comportamiento descrito. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: la medida del tiempo del sistema (reloj on-chain), el periodo congelado, la frontera estricta de los dos relojes, la cuenta atrás vista por el cliente y el instante cero de las custodias inexistentes.

**Fuera de alcance**: lo que hace cada reloj al vencer (las puertas de cobro en S-04 y la recuperación en S-05), el calendario inexistente como diseño futuro (S-10).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — El reloj del sistema y el periodo congelado (Prioridad: P1)

El tiempo del sistema es el momento del bloque: consultarlo devuelve el instante en que la consulta se ejecuta. Los plazos on-chain son aritmética de segundos sobre ese instante, con un periodo congelado de 300 segundos.

**Por qué esta prioridad**: es la base de todos los plazos del mercado; sin ella no se pueden interpretar las fronteras de cobro ni de recuperación.

**Prueba independiente**: consultar el tiempo del sistema dos veces en momentos conocidos y comprobar que devuelve el instante del bloque; verificar el periodo congelado en el origen del contrato; verificable con c01-roles y Marketplace.sol:35.

**Escenarios de aceptación**:

1. **Dado** una consulta del tiempo del sistema en un momento conocido, **cuando** se ejecuta, **entonces** devuelve el instante del bloque en que se ejecuta (test c01-roles).
2. **Dado** los plazos on-chain del contrato, **cuando** se consultan sus constantes, **entonces** el periodo es de 300 segundos, aritmética de segundos sobre el instante del bloque (Marketplace.sol:35).

---

### Historia de usuario 2 — La frontera estricta: en el segundo exacto AÚN no (Prioridad: P1)

Los dos relojes del mercado (el del vendedor, arrancado al entregar, y el del comprador, arrancado al pagar) comparten la misma frontera ESTRICTA: en el segundo exacto del límite la acción AÚN se revierte; un segundo después prospera.

**Por qué esta prioridad**: es la frontera temporal más delicada del sistema: una acción «justo a tiempo» falla; está congelada con seis mediciones en las dos baterías de retiro y recuperación.

**Prueba independiente**: retirar y recuperar en el segundo exacto del límite y un segundo después, comprobando el rechazo y la prosperidad respectivas; verificable con c05-retiro y c06-recuperacion.

**Escenarios de aceptación**:

1. **Dado** el reloj del vendedor en el segundo exacto del límite (t+300), **cuando** retira sin autorización, **entonces** la retirada se REVIERTE (test c05-retiro: 6099 y 6100 revierten, RN-47).
2. **Dado** el reloj del vendedor un segundo después del límite (t+301), **cuando** retira, **entonces** la retirada PROSPERA (test c05-retiro: 6101 prospera, RN-47).
3. **Dado** el reloj del comprador en el segundo exacto del límite (t+300 desde el pago), **cuando** recupera, **entonces** la recuperación se REVIERTE (test c06-recuperacion: 7300 y 7500 revierten, RN-47).
4. **Dado** el reloj del comprador un segundo después del límite (t+301), **cuando** recupera, **entonces** la recuperación PROSPERA (test c06-recuperacion: 7301 y 7501 prosperan, RN-47).

---

### Historia de usuario 3 — La cuenta atrás que no avanza y el instante cero imposible (Prioridad: P2)

El cliente lee el tiempo UNA sola vez al montar la vista: la cuenta atrás mostrada no avanza mientras se mira. Y cuando una custodia no existe, el cálculo parte del instante cero: el cociente entero produce un número de minutos negativo enorme (con t≈1e9: −16666661 minutos) en lugar de un aviso.

**Por qué esta prioridad**: son los dos comportamientos de superficie temporal visibles al usuario, ambos congelados con 14 tests.

**Prueba independiente**: abrir la vista con cuenta atrás y comprobar que el número no avanza; abrir la vista de una operación sin custodia y comprobar el valor negativo mostrado; verificable con 04-cuenta-atras (14 tests).

**Escenarios de aceptación**:

1. **Dado** la vista con cuenta atrás abierta, **cuando** pasa el tiempo, **entonces** el número mostrado NO avanza: el tiempo se leyó una sola vez al montar (test 04-cuenta-atras, RN-45).
2. **Dado** una operación sin custodia (instante cero), **cuando** se calcula la cuenta atrás, **entonces** el resultado es un número de minutos negativo enorme: con t≈1e9, −16666661 minutos (test 04-cuenta-atras, RN-46/A-16; c01).

---

### Casos límite

- ¿Qué ocurre al consultar el tiempo del sistema? → Devuelve el instante del bloque de la consulta (c01-roles).
- ¿Qué ocurre al retirar/recuperar en el segundo exacto del límite? → Se revierte: comparación estricta (RN-47).
- ¿Qué ocurre un segundo después del límite? → Prospera (RN-47).
- ¿Qué ocurre cuando la cuenta atrás está abierta? → No avanza: una sola lectura al montar (RN-45).
- ¿Qué ocurre cuando la custodia no existe? → Cuenta atrás negativa enorme (instante cero: −16666661 minutos con t≈1e9) (A-16, RN-46).
- ¿Existe lógica de calendario en el sistema? → No existe ninguna (A-48): los plazos son aritmética de segundos.

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE medir el tiempo como el instante del bloque: la consulta del tiempo devuelve el momento del bloque en que se ejecuta (test c01-roles).
- **FR-002**: Los plazos on-chain DEBEN ser aritmética de segundos sobre el instante del bloque, con periodo congelado de 300 segundos (Marketplace.sol:35).
- **FR-003**: La frontera de AMBOS relojes DEBE ser ESTRICTA: en el segundo exacto del límite la acción se revierte; un segundo después prospera (test c05-retiro: 6099/6100 revierten y 6101 prospera; test c06-recuperacion: 7300/7500 revierten y 7301/7501 prosperan; RN-47).
- **FR-004**: El cliente DEBE leer el tiempo UNA sola vez al montar la vista: la cuenta atrás mostrada no avanza mientras se mira (test 04-cuenta-atras, RN-45).
- **FR-005**: Una custodia inexistente DEBE tratarse como instante cero: el cálculo de la cuenta atrás produce un número de minutos negativo enorme (con t≈1e9: −16666661 minutos) en lugar de un aviso (test 04-cuenta-atras, RN-46/A-16; c01).
- **FR-006**: El sistema NO DEBE contener lógica de calendario: los plazos son aritmética de segundos, sin fechas ni calendarios (anomalía A-48).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-16 y A-48. Ninguna se corrige en esta fase (constitución, Principio III).

### Divergencias documentales registradas (tal cual, sin corregir)

El contrato fija 5 MINUTOS y el Tutorial promete 4 DÍAS: ambas cifras divergen del plazo de negocio ratificado de 5 días; quedan registradas como divergencias documentales congeladas (P1/P1b).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. El plazo de negocio es de 5 DÍAS para ambos relojes (acta 2026-11-18, P1/P1b, RG); el contrato actual fija 5 minutos.
2. La frontera deseada es INCLUSIVA («5 días o más»), divergente de la comparación estricta actual (deseo registrado, P11, RG).
3. Si la modernización introduce plazos de calendario, se diseñará desde cero: hoy no existe lógica de calendario (A-48).

### Entidades clave

- **Instante del bloque**: la única medida de tiempo on-chain; base de toda la aritmética de plazos.
- **Periodo**: constante congelada de 300 segundos aplicada a ambos relojes.
- **Frontera estricta**: comparación del instante vencido que exige SER estrictamente posterior al límite.
- **Cuenta atrás**: lectura única del tiempo al montar la vista; sin avance en vivo.
- **Instante cero**: tratamiento de la custodia inexistente como tiempo 0, con cuenta atrás negativa enorme.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 14 tests de caracterización de 04-cuenta-atras permanecen en verde sin modificación de código de producción.
- **SC-002**: Las fronteras temporales de c05-retiro (6099/6100/6101) y c06-recuperacion (7300/7301, 7500/7501) permanecen en verde sin modificación de código de producción.
- **SC-003**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- Qué hace cada reloj al vencer vive en S-04 (puertas de cobro) y S-05 (recuperación); aquí solo se especifica la medida del tiempo, el periodo y las fronteras.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
- Las decisiones P1/P1b y P11 se ejecutarán en la fase de modernización, no en esta: su inclusión aquí es solo de contexto.
