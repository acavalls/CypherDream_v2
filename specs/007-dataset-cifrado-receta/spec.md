# Especificación de la feature: Dataset físico: cifrado, troceado e identificación

**Feature Branch**: `007-dataset-cifrado-receta`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-07 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE del «dataset físico» (cifrado, troceado, identificación y anclaje) del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización (P16 función de la seed, P17 rol de server.js, P11 unificación del roundtrip) se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA del comportamiento descrito. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: la identidad del dataset (roundtrip bytes32↔base58), la receta física congelada (directorio, troceado y nombres de partes), el cifrado AES con clave e IV generadas en el navegador, el anclaje en el clúster realizado por el cliente y el comportamiento de la subida ante fallos.

**Fuera de alcance**: el registro on-chain del identificador y precio (S-02), la descarga y descifrado del comprador (S-05), la infraestructura del clúster (S-10), la búsqueda (S-06).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — La identidad del dataset es un roundtrip exacto (Prioridad: P1)

El identificador del dataset se obtiene convirtiendo el hash de 32 bytes a texto base58 con el prefijo «1220», y de vuelta exactamente igual: el roundtrip es exacto. Cualquier carácter alterado del identificador rompe la conversión de vuelta.

**Por qué esta prioridad**: la identidad es la llave de todo el sistema (registro, búsqueda, compra, entrega); su exactitud está congelada con 7 tests que incluyen los extremos (identificadores cero y máximo).

**Prueba independiente**: convertir un hash de 32 bytes a base58 y de vuelta, comprobando la igualdad byte a byte; alterar un carácter del texto y comprobar que el roundtrip se rompe; verificable con 03-identificador (7 tests).

**Escenarios de aceptación**:

1. **Dado** un hash de 32 bytes cualesquiera, **cuando** se convierte a base58 con prefijo «1220» y de vuelta, **entonces** el resultado es idéntico byte a byte al original (test 03-identificador, RN-42).
2. **Dado** los casos extremos (hash cero y hash máximo), **cuando** se ejecuta el roundtrip, **entonces** ambos se convierten y revierten exactamente (test 03-identificador, 7 tests con ids cero y máximo, RN-42).
3. **Dado** un identificador en texto con un carácter alterado, **cuando** se intenta convertir de vuelta a bytes, **entonces** la identidad se rompe: no se recupera el hash original (test 03-identificador, RN-42).

---

### Historia de usuario 2 — La receta física del dataset está congelada (Prioridad: P1)

Un dataset se trocea en partes de un tamaño fijo, se nombran secuencialmente con umbrales de renombrado y se empaquetan bajo un directorio cuyo hash es el identificador registrado. La receta completa está congelada con valores exactos: directorio base de referencia, troceado de 30000000 bytes, nombres part_0000.txt con umbrales de renombrado 10/100/1000 y enlace con tamaño 37.

**Por qué esta prioridad**: es la especificación física que hace reproducible el dataset: cualquier cambio de receta rompe la correspondencia entre lo publicado y lo descargado.

**Prueba independiente**: reproducir la receta con las fronteras de tres puntos (troceado, umbrales de renombrado y enlace) y comparar con los valores congelados; verificable con 05-receta (19 tests).

**Escenarios de aceptación**:

1. **Dado** un dataset de referencia, **cuando** se trocea, **entonces** las partes son de 30000000 bytes (test 05-receta, RN-43).
2. **Dado** la generación de nombres de partes, **cuando** el número de partes cruza los umbrales 10/100/1000, **entonces** el renombrado ocurre exactamente en esos umbrales (test 05-receta, fronteras de tres puntos, RN-43).
3. **Dado** el empaquetado del dataset, **cuando** se crea el enlace del directorio, **entonces** su tamaño es 37 (test 05-receta, RN-43).
4. **Dado** el directorio base de referencia QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn, **cuando** se replica la receta, **entonces** el resultado coincide con el congelado (test 05-receta, RN-43).

---

### Historia de usuario 3 — El cifrado: clave e IV aleatorias del navegador, la seed no interviene (Prioridad: P1)

El dataset se cifra con AES usando una clave aleatoria de 32 bytes y un vector de inicialización de 16 bytes, ambas generadas en el navegador. La «seed» alfanumérica que se pide al vendedor NO interviene en nada: ni en la clave ni en el cifrado.

**Por qué esta prioridad**: define quién puede descifrar el dataset (solo quien tenga clave e IV) y corrige la creencia documental de que la seed protege algo; el comportamiento está congelado.

**Prueba independiente**: cifrar un dataset dos veces con la misma seed y comprobar que las claves difieren (aleatorias); trazar la seed en el flujo y comprobar que no se usa; verificable con 09-formularios.

**Escenarios de aceptación**:

1. **Dado** un dataset al publicar, **cuando** se cifra, **entonces** se generan en el navegador una clave aleatoria de 32 bytes y una IV de 16 bytes (test 09-formularios, RN-44).
2. **Dado** la seed alfanumérica pedida al vendedor, **cuando** se ejecuta el cifrado, **entonces** la seed NO interviene en nada: la clave se genera aleatoria sin usarla (test 09-formularios, RN-44; anomalía A-15).

---

### Historia de usuario 4 — El anclaje lo hace el cliente; el servidor es un banco de pruebas (Prioridad: P2)

El anclaje de las partes en el clúster lo realiza el navegador del vendedor. El servidor HTTP del repositorio es un banco de pruebas: está roto por una dependencia no declarada y su único punto de acceso ancla un identificador fijo; la aplicación no lo llama.

**Por qué esta prioridad**: delimita la responsabilidad real del anclaje (cliente) y corrige la creencia de un servidor productivo; ambos comportamientos están congelados y ratificados (P17).

**Prueba independiente**: trazar el anclaje de una parte desde el navegador y comprobar que no pasa por el servidor; intentar arrancar el servidor y comprobar el fallo de dependencia; verificable con Forms.js y server.js.

**Escenarios de aceptación**:

1. **Dado** un vendedor publicando, **cuando** se anclan las partes en el clúster, **entonces** el anclaje lo realiza el CLIENTE (Forms.js), no un servidor (anomalía A-21/P17).
2. **Dado** el servidor HTTP del repositorio, **cuando** se intenta arrancar, **entonces** falla por una dependencia no declarada en su manifiesto (anomalía A-21; server.js:5-6, package.json:13-26).
3. **Dado** el servidor en marcha (hipotéticamente), **cuando** la aplicación opera, **entonces** no lo llama: su único punto de acceso ancla un identificador fijo y responde un json de prueba (anomalía A-21; server.js:18-29; contradicción 09).

---

### Historia de usuario 5 — La subida sin temporizadores y el roundtrip duplicado (Prioridad: P3)

La subida de partes no tiene temporizadores: si una parte falla (solo se registra en consola), el flujo espera indefinidamente y la interfaz queda colgada sin diagnóstico. El roundtrip de identidad está copiado en diez puntos del código, sin utilidad común.

**Por qué esta prioridad**: son los comportamientos de robustez y mantenimiento del dominio físico, congelados tal cual.

**Prueba independiente**: provocar un fallo en la subida de una parte y comprobar que la interfaz queda esperando sin aviso; contar los puntos del código que repiten el roundtrip.

**Escenarios de aceptación**:

1. **Dado** una subida de parte que falla, **cuando** el flujo de publicación continúa, **entonces** espera indefinidamente las señales de subida y finalización: la interfaz queda colgada sin diagnóstico (anomalía A-17; Forms.js:442-447, 470-479, 484-500).
2. **Dado** el código de la aplicación, **cuando** se busca la transformación de identidad (prefijo «1220», recorte y base58), **entonces** está copiada en diez puntos sin utilidad común (anomalía A-25; contradicción 05).

---

### Casos límite

- ¿Qué ocurre cuando se altera un carácter del identificador en texto? → El roundtrip se rompe: no se recupera el hash (RN-42).
- ¿Qué ocurre con los identificadores extremos (cero y máximo)? → El roundtrip es exacto en ambos (RN-42).
- ¿Qué ocurre cuando el número de partes cruza 10/100/1000? → El renombrado ocurre exactamente en esos umbrales (RN-43).
- ¿Qué ocurre cuando se publica dos veces con la misma seed? → Claves distintas: la seed no interviene, la clave es aleatoria (A-15/RN-44).
- ¿Qué ocurre cuando una parte falla al subirse? → Espera indefinida, interfaz colgada sin diagnóstico (A-17).
- ¿Qué ocurre cuando la aplicación necesita el clúster? → Lo llama desde el navegador; el servidor del repositorio no participa (A-21/P17).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE identificar el dataset mediante el roundtrip exacto bytes32↔base58 con prefijo «1220»; la conversión de vuelta DEBE ser exacta y cualquier carácter alterado DEBE romperla (test 03-identificador, 7 tests con ids cero y máximo, RN-42).
- **FR-002**: El sistema DEBE trocear el dataset en partes de 30000000 bytes (test 05-receta, RN-43).
- **FR-003**: El sistema DEBE nombrar las partes part_0000.txt con umbrales de renombrado en 10/100/1000 (test 05-receta, fronteras de tres puntos, RN-43).
- **FR-004**: El sistema DEBE crear el enlace del directorio con tamaño 37 (test 05-receta, RN-43).
- **FR-005**: El directorio base de referencia de la receta es QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn (test 05-receta, RN-43).
- **FR-006**: El sistema DEBE cifrar el dataset con AES usando una clave aleatoria de 32 bytes y una IV de 16 bytes generadas en el navegador (test 09-formularios, RN-44).
- **FR-007**: La seed alfanumérica pedida al vendedor DEBE no intervenir en el cifrado ni en la clave (test 09-formularios, RN-44; anomalía A-15).
- **FR-008**: El anclaje de las partes en el clúster DEBE realizarlo el CLIENTE (Forms.js) (anomalía A-21, ratificada por P17).
- **FR-009**: El servidor HTTP del repositorio DEBE permanecer como banco de pruebas: roto por dependencia no declarada, con un único punto de acceso que ancla un identificador fijo, sin uso por la aplicación (anomalía A-21; server.js:5-6, 18-29; package.json:13-26; contradicción 09).
- **FR-010**: La subida de partes DEBE carecer de temporizadores: ante un fallo de parte (solo consola), el flujo DEBE esperar indefinidamente las señales de subida y finalización, colgando la interfaz sin diagnóstico (anomalía A-17; Forms.js:442-447, 470-479, 484-500).
- **FR-011**: El roundtrip de identidad DEBE estar copiado en diez puntos del código sin utilidad común (anomalía A-25; contradicción 05).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-15 (cerrada por P16/P16b), A-17, A-21 (cerrada por P17), A-25. Ninguna se corrige en esta fase (constitución, Principio III).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. La seed DEBE mantenerse en la interfaz cumpliendo su función diseñada: variar el hash final para evitar identificadores repetidos del mismo dataset (acta 2026-11-18, P16/P16b, RT). Hoy no interviene en nada: la variación ocurre de facto por la clave aleatoria.
2. El roundtrip de identidad debe unificarse en una utilidad única (deseo registrado, P11, RG).

### Entidades clave

- **Identificador del dataset**: hash de 32 bytes en texto base58 con prefijo «1220»; roundtrip exacto.
- **Receta física**: troceado de 30000000 bytes, nombres part_0000.txt con umbrales 10/100/1000, enlace de tamaño 37, directorio base de referencia congelado.
- **Clave AES e IV**: aleatorias de 32 y 16 bytes, generadas en el navegador; la seed no interviene.
- **Anclaje**: realización de las partes en el clúster, hecha por el navegador del vendedor.
- **Banco de pruebas (server.js)**: servidor roto sin rol productivo, no llamado por la aplicación.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 7 tests de caracterización de 03-identificador permanecen en verde sin modificación de código de producción.
- **SC-002**: Los 19 tests de 05-receta permanecen en verde sin modificación de código de producción.
- **SC-003**: Los tests de cifrado de 09-formularios permanecen en verde sin modificación de código de producción.
- **SC-004**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- Las decisiones P16/P16b y P17 están RATIFICADAS (acta 2026-11-18) y cierran las preguntas de A-15 y A-21; su ejecución es tarea de modernización.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
