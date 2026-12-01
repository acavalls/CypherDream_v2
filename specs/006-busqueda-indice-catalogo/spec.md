# Especificación de la feature: Búsqueda e índice de catálogo

**Feature Branch**: `006-busqueda-indice-catalogo`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-06 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «búsqueda e índice de catálogo» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: la decisión de negocio P15 (los dos modos de búsqueda son correctos) está RATIFICADA y se respeta tal cual. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: los criterios y las dos semánticas de búsqueda, las taxonomías cerradas, el índice de catálogo como servicio externo y la estructura duplicada de los módulos de búsqueda en la aplicación.

**Fuera de alcance**: la publicación que alimenta el índice (S-02), la compra que consume el precio mostrado (S-03), la criptografía del dataset (S-07), la infraestructura (S-10).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Buscar con dos semánticas: total y parcial (Prioridad: P1)

El buscador ofrece dos modos conmutados por una casilla. El modo «total» (sin casilla) exige intersección exacta de criterios, sin normalizar mayúsculas: un resultado debe cumplir TODOS los criterios marcados. El modo «parcial» (con casilla) devuelve la unión de los resultados de cada criterio, deduplicada. Con cero o un criterio los dos modos coinciden; con dos o más divergen para la misma entrada: la misma búsqueda devuelve conjuntos distintos.

**Por qué esta prioridad**: es el comportamiento central del dominio y su dualidad es la decisión de negocio P15 ratificada: los DOS modos son correctos y conservan sus nombres.

**Prueba independiente**: buscar la misma entrada con dos o más criterios en modo total y en modo parcial y comprobar que los conjuntos difieren; repetirla con un solo criterio y comprobar que coinciden; verificable con 02-busqueda (17 tests).

**Escenarios de aceptación**:

1. **Dado** una búsqueda en modo total con dos o más criterios, **cuando** se ejecuta, **entonces** solo devuelven resultados los registros que cumplen TODOS los criterios, sin normalizar mayúsculas (test 02-busqueda, RN-39).
2. **Dado** la misma entrada de búsqueda en modo parcial (casilla marcada), **cuando** se ejecuta, **entonces** se devuelve la unión de los resultados de cada criterio, deduplicada (test 02-busqueda, RN-40).
3. **Dado** una búsqueda con dos o más criterios en ambos modos, **cuando** se comparan los resultados, **entonces** DIFIEREN: la misma entrada devuelve conjuntos distintos (test 02-busqueda, RN-40; anomalía A-20).
4. **Dado** una búsqueda con cero o un criterio, **cuando** se comparan ambos modos, **entonces** los resultados COINCIDEN (test 02-busqueda: convergencia con ≤1 criterio).
5. **Dado** un criterio dejado vacío en el formulario, **cuando** se ejecuta la búsqueda, **entonces** el vacío no filtra: no restringe el resultado (test 02-busqueda, RN-39).

---

### Historia de usuario 2 — Taxonomías cerradas, idénticas al publicar y al buscar (Prioridad: P2)

Los valores de los criterios no son libres: son listas cerradas fijadas en el código, idénticas en el formulario de publicación y en el de búsqueda: BAM-FILE/VCF, Male/Female, XR/PET, Shimadzu/LG Biocare, Leg/Pancreas, en ese orden.

**Por qué esta prioridad**: garantiza que lo publicado es buscable con los mismos vocabularios; cualquier divergencia entre formularios rompería la correspondencia publicación-búsqueda.

**Prueba independiente**: comparar las listas de valores ofrecidos al publicar y al buscar, y comprobar que son idénticas y en el mismo orden; verificable con los tests de taxonomías de 09-formularios.

**Escenarios de aceptación**:

1. **Dado** el formulario de publicación y el de búsqueda, **cuando** se comparan sus listas de valores, **entonces** son idénticas: BAM-FILE/VCF, Male/Female, XR/PET, Shimadzu/LG Biocare, Leg/Pancreas, en ese orden (test 09-formularios, RN-38).
2. **Dado** un usuario en cualquiera de los dos formularios, **cuando** intenta introducir un valor fuera de las listas, **entonces** no puede: los valores provienen de las listas cerradas fijadas en el código (test 09-formularios, RN-38).

---

### Historia de usuario 3 — El índice: servicio externo público sin autenticación (Prioridad: P2)

El catálogo que se busca vive en un servicio externo, público y sin autenticación. La aplicación lo lee y escribe con llamadas directas a sus puntos de acceso. El índice actual está extinto; los puntos de acceso se documentan como CONTRATO DE REEMPLAZO: definen lo que cualquier reemplazo debe observar del comportamiento histórico.

**Por qué esta prioridad**: es la fuente de verdad del catálogo visible y su extinción convierte esta historia en el contrato que la modernización debe respetar.

**Prueba independiente**: observar las llamadas de la aplicación al índice al montar las páginas de búsqueda y comprobar que no llevan autenticación; verificable con axios-orders.js:3-5.

**Escenarios de aceptación**:

1. **Dado** la aplicación buscando, **cuando** consulta el índice, **entonces** lo hace contra un servicio externo público, sin autenticación de ningún tipo (axios-orders.js:3-5).
2. **Dado** que el índice está EXTINTO (acta de cierre 2026-12-01 §2.5), **cuando** se diseña el reemplazo, **entonces** el comportamiento documentado (servicio externo público sin autenticación, lecturas al montar, escrituras en la publicación) es el CONTRATO DE REEMPLAZO que el nuevo servicio debe observar.

---

### Historia de usuario 4 — Duplicación del módulo de búsqueda y deuda de interfaz (Prioridad: P3)

El módulo de búsqueda existe duplicado (dos formularios, genómica e imagen médica) con tres lecturas del índice: dos vivas, una en un componente huérfano con render roto. La página los monta dos veces cada uno, generando cuatro instancias vivas y cuatro descargas del índice por visita, y conserva manejadores muertos. Los acordeones dependen de un JavaScript de interfaz que no está cargado.

**Por qué esta prioridad**: define la estructura real del código que la modernización reemplazará; cada corrección futura debe aplicarse por duplicado, como ya demostró la omisión de la clave pública (A-02).

**Prueba independiente**: montar la página de compra y contar las instancias de formulario y las llamadas al índice; ejecutar la lectura del componente huérfano y comprobar su render roto; abrir un acordeón y comprobar que no responde.

**Escenarios de aceptación**:

1. **Dado** los dos formularios de búsqueda (genómica e imagen médica), **cuando** se comparan, **entonces** el segundo es una copia del primero con una omisión (la clave pública): módulo duplicado (anomalía A-22; contradicción 03).
2. **Dado** la aplicación, **cuando** se rastrea la lectura del índice, **entonces** existe tres veces: dos vivas (una por formulario) y una en un componente huérfano cuyo render está roto (anomalía A-28; contradicción 08).
3. **Dado** la página de compra, **cuando** se monta, **entonces** cada formulario se instancia dos veces (cuatro instancias vivas) y el índice se descarga cuatro veces por visita, con manejadores muertos en el render duplicado (anomalía A-26; contradicción 11).
4. **Dado** las páginas con acordeón, **cuando** el usuario intenta plegarlas o desplegarlas, **entonces** no responden: dependen de un JavaScript de interfaz cuya carga está comentada (anomalía A-30; index.js:7-9).

---

### Casos límite

- ¿Qué ocurre cuando la misma búsqueda con dos criterios se ejecuta en modo total y en parcial? → Conjuntos distintos: intersección frente a unión (A-20, RN-39/RN-40).
- ¿Qué ocurre con cero o un criterio? → Los dos modos coinciden (02-busqueda).
- ¿Qué ocurre con un criterio vacío? → No filtra (RN-39).
- ¿Qué ocurre con mayúsculas y minúsculas? → Sin normalizar: distinguen (RN-39).
- ¿Qué ocurre al buscar un valor fuera de las taxonomías? → No puede introducirse: listas cerradas (RN-38).
- ¿Qué ocurre al montar la página de compra? → Cuatro instancias de formulario y cuatro descargas del índice (A-26).
- ¿Qué ocurre al abrir un acordeón? → No responde: JavaScript de interfaz no cargado (A-30).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El buscador DEBE operar en modo «total» (sin casilla) como intersección exacta de criterios, sin normalizar mayúsculas: solo devuelven resultados los registros que cumplen todos los criterios (test 02-busqueda, RN-39).
- **FR-002**: El buscador DEBE operar en modo «parcial» (con casilla) como unión de resultados con deduplicación (test 02-busqueda, RN-40).
- **FR-003**: Con dos o más criterios, los resultados de los dos modos DEBEN divergir para la misma entrada; con cero o un criterio DEBEN coincidir (test 02-busqueda, RN-40/A-20).
- **FR-004**: Un criterio vacío DEBE no filtrar (test 02-busqueda, RN-39).
- **FR-005**: Ambos modos DEBEN conservar sus nombres y comportamientos tal cual: decisión de negocio P15 (RG) ratifica que los DOS modos son correctos (acta 2026-11-18, P15).
- **FR-006**: Los valores de criterios DEBEN ser listas cerradas fijadas en el código, idénticas al publicar y al buscar: BAM-FILE/VCF, Male/Female, XR/PET, Shimadzu/LG Biocare, Leg/Pancreas, en ese orden (test 09-formularios, RN-38).
- **FR-007**: El índice DEBE ser un servicio externo público sin autenticación, leído y escrito por la aplicación sin credenciales (axios-orders.js:3-5).
- **FR-008**: El índice está EXTINTO (acta de cierre 2026-12-01 §2.5): el comportamiento de FR-007 (y las escrituras de publicación de S-02) se documenta como CONTRATO DE REEMPLAZO para el índice futuro, cuya tecnología es decisión de diseño de la modernización.
- **FR-009**: El módulo de búsqueda DEBE existir duplicado: el formulario de imagen médica es una copia del de genómica con una omisión (la clave pública) (anomalía A-22; contradicción 03).
- **FR-010**: La lectura del índice DEBE existir tres veces: dos vivas y una en un componente huérfano con render roto (anomalía A-28; contradicción 08).
- **FR-011**: La página de compra DEBE montar cada formulario dos veces (cuatro instancias vivas), descargar el índice cuatro veces por visita y conservar manejadores muertos (anomalía A-26; contradicción 11).
- **FR-012**: Los acordeones DEBEN depender de un JavaScript de interfaz no cargado: no responden al plegado y despliegue (anomalía A-30; index.js:7-9).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-20 (cerrada por P15: los dos modos son correctos), A-22, A-26, A-28 y A-30. Ninguna se corrige en esta fase (constitución, Principio III).

### Entidades clave

- **Búsqueda total**: intersección exacta de criterios, sin normalizar mayúsculas; el vacío no filtra.
- **Búsqueda parcial**: unión deduplicada de resultados por criterio.
- **Taxonomía cerrada**: lista de valores fijada en el código, idéntica en publicar y buscar.
- **Índice**: servicio externo público sin autenticación; extinto; documentado como contrato de reemplazo.
- **Formularios gemelos**: genómica e imagen médica; el segundo es copia del primero con una omisión.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 17 tests de caracterización de 02-busqueda permanecen en verde sin modificación de código de producción.
- **SC-002**: Los tests de taxonomías de 09-formularios permanecen en verde sin modificación de código de producción.
- **SC-003**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

### Nota de cobertura

Este dominio NO tiene cobertura on-chain: el índice es un servicio externo. La cobertura existente (02-busqueda y 09-formularios) es la referencia de verdad; si durante la planificación esta spec exigiera más comportamiento del congelado, se transcribe y congela con ejecución real ANTES de aprobar la spec (regla de oro: primero ejecutar, después escribir).

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- La decisión P15 (los dos modos son correctos y conservan sus nombres) está ratificada: NO es una divergencia a corregir.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
