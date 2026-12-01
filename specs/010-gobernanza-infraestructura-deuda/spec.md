# Especificación de la feature: Gobernanza, infraestructura y deuda técnica del repositorio

**Feature Branch**: `010-gobernanza-infraestructura-deuda`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-10 (propuesta-particion-specs.md): documenta el estado EXISTENTE de «gobernanza, infraestructura y deuda técnica» del repositorio del marketplace de datos biológicos. No es una feature nueva: es el inventario formal de lo que el repositorio YA es, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA de INVENTARIO Y ESTADOS, no de comportamiento ejecutable: este dominio no tiene negocio observable que congelar con tests de comportamiento. Cada regla se verifica documentalmente con evidencia de fichero y línea. Las decisiones de negocio ratificadas (rotación de credenciales, conservación de tests históricos, estrategia de red en dos fases, titular único responsable, autoría sin nombre) se registran en «Decisiones de negocio pendientes de diseño» o como estado ratificado. La constitución v1.0.0 (Principio I) prohíbe cambiar el estado descrito aquí.

**Alcance**: el material sensible versionado, el estado de las dependencias y de las pruebas, la infraestructura (servidor y nodos IPFS), la red de destino, las advertencias de no modificación, la autoría, el bilingüismo y los trabajos abandonados enterrados en el árbol.

**Fuera de alcance**: todo comportamiento de negocio (S-01..S-09).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Inventario del material sensible y su tratamiento (Prioridad: P1)

El responsable del repositorio necesita saber qué material sensible existe, dónde está y qué tratamiento tiene ratificado. El inventario: un fichero de credenciales de despliegue versionado en el repositorio y requerido por la configuración de despliegue, y un identificador de proyecto de un proveedor de nodo publicado en esa configuración. El tratamiento ratificado: rotación TOTAL de credenciales en el corte de la modernización, con el material antiguo retirado y nunca reutilizado.

**Por qué esta prioridad**: es el riesgo de seguridad mayor del repositorio y su tratamiento ya tiene decisión ratificada; ningún trabajo de modernización puede empezar sin ejecutarla.

**Prueba independiente**: verificar documentalmente que el fichero de credenciales está versionado y es requerido por la configuración de despliegue, y que el identificador de proyecto está publicado en ella (evidencia: truffle.js:1 y 23; fichero de credenciales en la raíz, cuyo contenido NO se lee por política).

**Escenarios de aceptación**:

1. **Dado** el repositorio, **cuando** se verifica el control de versiones, **entonces** el fichero de credenciales de despliegue está versionado y la configuración de despliegue lo requiere en su primera línea (truffle.js:1; anomalía A-05).
2. **Dado** la configuración de despliegue, **cuando** se inspecciona, **entonces** el identificador de proyecto del proveedor de nodo está publicado en ella (truffle.js:23; anomalía A-05).
3. **Dado** el tratamiento ratificado (acta de cierre 2026-12-01 §2.7), **cuando** se ejecute el corte de modernización, **entonces** las credenciales se rotan TOTALMENTE y el material antiguo se retira sin reutilización.

---

### Historia de usuario 2 — Estado de dependencias y de las pruebas (Prioridad: P1)

El equipo de modernización necesita saber con qué dependencias y con qué pruebas cuenta el repositorio. El inventario: avisos públicos conocidos en versiones sin soporte, dependencias muertas, una dependencia transitiva importada directamente y el directorio de módulos instalados rastreado en el control de versiones; la auditoría de dependencias está pendiente como tarea técnica. Las pruebas históricas están íntegramente comentadas y desactualizadas (congeladas sobre una interfaz de contrato que ya no existe); la decisión ratificada es conservarlas tal cual. La red de pruebas viva es la de caracterización (235 tests, corredor nativo sin dependencias).

**Por qué esta prioridad**: define el punto de partida técnico de toda la modernización: qué se puede actualizar, qué se conserva tal cual y qué red de pruebas es la referencia.

**Prueba independiente**: verificar documentalmente el manifiesto de dependencias (ausencias y versiones), el estado comentado de los tests históricos y el estado en verde de la red de caracterización.

**Escenarios de aceptación**:

1. **Dado** el manifiesto de dependencias, **cuando** se inspecciona, **entonces** existen avisos públicos conocidos en versiones sin soporte, dependencias muertas y una dependencia transitiva importada directamente, con el directorio de módulos instalados rastreado (anomalía A-13; riesgos R7/R14/R19/R20).
2. **Dado** la auditoría de dependencias, **cuando** se planifica la modernización, **entonces** está PENDIENTE como tarea técnica (anomalía A-13).
3. **Dado** los tests históricos del contrato, **cuando** se inspeccionan, **entonces** están íntegramente comentados y desactualizados, con el test Solidity congelado sobre una interfaz que el contrato actual no tiene (anomalías A-12 y A-31).
4. **Dado** la decisión ratificada (acta 2026-11-18, P23, RT), **cuando** se moderniza el repositorio, **entonces** los tests históricos se CONSERVAN tal cual.
5. **Dado** la red de pruebas viva, **cuando** se ejecuta, **entonces** la red de caracterización (235 tests, corredor nativo sin dependencias, desviación documentada en su LEEME) queda en verde.

---

### Historia de usuario 3 — Estado de la infraestructura: servidor y nodos (Prioridad: P2)

El equipo necesita saber qué infraestructura existe y en qué estado. El inventario: el servidor HTTP del repositorio es un banco de pruebas ratificado (P17) que hoy no arranca por una dependencia no declarada y cuyo único papel es fijar un identificador codificado a mano; un nodo IPFS remoto fue desactivado sin constancia de su papel ni de su contenido; la red de destino tiene estrategia ratificada en dos fases (cadena de bloques sin dinero real primero, red principal tras validar), con la red concreta como decisión de diseño.

**Por qué esta prioridad**: delimita qué infraestructura hay que reconstruir, cuál no interviene y qué estrategia de despliegue rige la modernización.

**Prueba independiente**: verificar documentalmente el estado del servidor (dependencia ausente, punto de acceso con identificador fijo), la referencia comentada al nodo remoto y la estrategia de dos fases en el acta de cierre.

**Escenarios de aceptación**:

1. **Dado** el servidor HTTP del repositorio, **cuando** se intenta arrancar, **entonces** NO ARRANCA por una dependencia no declarada en su manifiesto; su único papel es fijar un identificador codificado a mano (anomalías A-21 y A-13; server.js:5-6, 18-29, 20; R12; ratificado P17: banco de pruebas).
2. **Dado** la configuración del cliente IPFS, **cuando** se inspecciona, **entonces** existe una dirección pública de nodo comentada y el cliente usa localhost, sin constancia del papel ni del contenido del nodo remoto desactivado (anomalía A-36; ipfs.js:5 frente a 6-11).
3. **Dado** la red de destino (acta de cierre §1.2), **cuando** se planifica el despliegue de la modernización, **entonces** rige la estrategia en dos fases: cadena de bloques sin dinero real primero, red principal tras validar; la red concreta es decisión de diseño (anomalía A-35 cerrada).

---

### Historia de usuario 4 — Gobernanza documental del repositorio (Prioridad: P2)

El equipo necesita saber las reglas de gobernanza vigentes: quién puede modificar qué, cómo se atribuye la autoría, en qué idioma se escribe el contenido nuevo, qué pasó con el registro de anomalías y qué trabajos abandonados quedan enterrados en el árbol. El inventario: las advertencias de no modificación tienen un único responsable operativo (el titular del repositorio, con modificación solo con su aprobación explícita); la autoría no es atribuible y el equipo original se identifica con el titular actual sin nombre en la documentación; el bilingüismo es deliberado (comentarios históricos en inglés, contenido nuevo en español de España); el registro de anomalías fue retirado el 2026-11-17 con compromiso de retomarlo y este es su reanudación; nueve trabajos abandonados quedan enterrados en el árbol.

**Por qué esta prioridad**: son las reglas que protegen el repositorio durante la modernización; su incumplimiento invalidaría el trabajo de reconocimiento.

**Prueba independiente**: verificar documentalmente el acta de cierre (§1.3 responsable, §1.4 autoría), la constitución (idioma), el historial de git del registro de anomalías y los nueve puntos de código abandonado.

**Escenarios de aceptación**:

1. **Dado** una advertencia de no modificación en el código, **cuando** alguien considera modificarla, **entonces** el responsable operativo único es el titular del repositorio y la modificación requiere su aprobación explícita (acta de cierre §1.3; anomalía A-37 cerrada).
2. **Dado** la documentación del proyecto, **cuando** se busca atribución de autoría, **entonces** no hay autoría atribuible: el equipo original se identifica con el titular actual, sin nombre en la documentación (acta de cierre §1.4; anomalía A-38 cerrada).
3. **Dado** el contenido nuevo del proyecto, **cuando** se escribe, **entonces** se escribe en español de España, conservando los comentarios históricos en inglés tal cual (anomalía A-39; constitución v1.0.0).
4. **Dado** el registro de anomalías, **cuando** se consulta su historial, **entonces** fue retirado el 2026-11-17 con compromiso de retomarlo y el fichero actual es esa reanudación (anomalía A-40; git 71331e2d).
5. **Dado** el árbol del repositorio, **cuando** se rastrea el código muerto, **entonces** existen nueve trabajos abandonados enterrados: infraestructura de workers sin cliente, ejemplos de tutoriales, vías de subida alternativas comentadas, una consulta comentada y registros de depuración muertos (anomalía A-29).

---

### Casos límite

- ¿Qué pasa si se necesita una credencial antigua tras el corte? → No existe: rotación total con retiro y prohibición de reutilización (acta de cierre §2.7).
- ¿Qué pasa si se quiere corregir un test histórico? → Se conserva tal cual (P23); la referencia viva es la red de caracterización.
- ¿Qué pasa si se quiere usar el servidor HTTP? → No arranca (dependencia ausente) y no tiene rol productivo (P17): banco de pruebas.
- ¿Qué pasa si se pregunta por el nodo IPFS remoto? → Desactivado sin constancia de papel ni contenido (A-36); su investigación queda registrada como pendiente.
- ¿Qué pasa si se quiere atribuir autoría? → No es atribuible: titular actual, sin nombre (A-38).
- ¿Qué pasa si se quiere modificar una advertencia de no tocar? → Solo con aprobación explícita del titular del repositorio (A-37).

## Requisitos *(obligatorio)*

### Requisitos de inventario (estados, no comportamiento ejecutable)

Cada requisito documenta un ESTADO verificado documentalmente. No hay tests de comportamiento para este dominio: la evidencia es fichero:línea o acta ratificada.

- **IR-001**: El fichero de credenciales de despliegue DEBE estar versionado y ser requerido por la configuración de despliegue; el identificador de proyecto del proveedor de nodo DEBE estar publicado en ella (truffle.js:1, 23; anomalía A-05). Contenido del fichero de credenciales: NUNCA se lee, muestra ni copia (política de secretos).
- **IR-002**: El tratamiento ratificado de credenciales es la rotación TOTAL en el corte de modernización, con material antiguo retirado y nunca reutilizado (acta de cierre §2.7).
- **IR-003**: El estado de dependencias DEBE documentarse tal cual: avisos públicos conocidos en versiones sin soporte, dependencias muertas, una transitiva importada directamente y módulos instalados rastreados (anomalía A-13; R7/R14/R19/R20).
- **IR-004**: La auditoría de dependencias DEBE permanecer PENDIENTE como tarea técnica hasta su ejecución en modernización (anomalía A-13).
- **IR-005**: Los tests históricos DEBEN conservarse íntegramente comentados y desactualizados tal cual (decisión ratificada P23, RT; anomalías A-12 y A-31).
- **IR-006**: La red de pruebas de referencia DEBE ser la red de caracterización (235 tests, corredor nativo sin dependencias, desviación documentada en su LEEME); su estado en verde es el indicador vivo de esta spec.
- **IR-007**: El servidor HTTP DEBE documentarse como banco de pruebas (P17): no arranca por dependencia no declarada y su único papel es fijar un identificador codificado a mano (anomalías A-21; server.js:5-6, 18-29, 20; R12).
- **IR-008**: El nodo IPFS remoto DEBE documentarse como desactivado sin constancia de papel ni contenido; la dirección pública comentada en la configuración del cliente se conserva tal cual (anomalía A-36; ipfs.js:5 frente a 6-11).
- **IR-009**: La red de destino DEBE documentarse con la estrategia ratificada en dos fases (sin dinero real primero, red principal tras validar); la red concreta es decisión de diseño (acta de cierre §1.2; anomalía A-35 cerrada).
- **IR-010**: Las advertencias de no modificación DEBEN tener como único responsable operativo al titular del repositorio, con modificación solo con su aprobación explícita (acta de cierre §1.3; anomalía A-37 cerrada).
- **IR-011**: La autoría DEBE documentarse como no atribuible: el equipo original se identifica con el titular actual, sin nombre en la documentación (acta de cierre §1.4; anomalía A-38 cerrada).
- **IR-012**: El bilingüismo DEBE mantenerse deliberado: comentarios históricos en inglés, contenido nuevo en español de España (anomalía A-39; constitución v1.0.0).
- **IR-013**: El registro de anomalías DEBE documentarse como reanudación del registro retirado el 2026-11-17 (anomalía A-40; git 71331e2d).
- **IR-014**: Los nueve trabajos abandonados enterrados en el árbol DEBEN documentarse tal cual: workers sin cliente, ejemplos de tutoriales, vías de subida alternativas comentadas, consulta comentada y registros de depuración muertos (anomalía A-29).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos los siguientes estados del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-05, A-12, A-13, A-21 (cerrada P17), A-29, A-31, A-35 (cerrada, acta de cierre §1.2), A-36, A-37 (cerrada), A-38 (cerrada), A-39, A-40. Ninguna anomalía abierta se corrige en esta fase (constitución, Principio III).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de esta spec)

1. La red concreta de la estrategia en dos fases es decisión de diseño de la modernización (acta de cierre §1.2).
2. La ejecución de la auditoría de dependencias y de la rotación de credenciales son tareas técnicas de la fase de modernización (A-13; acta de cierre §2.7).

### Entidades clave

- **Material sensible**: fichero de credenciales versionado e identificador de proveedor publicado; tratamiento: rotación total en el corte.
- **Dependencias**: manifiesto con avisos conocidos, dependencias muertas, transitiva importada directamente y módulos rastreados; auditoría pendiente.
- **Pruebas históricas**: comentadas y desactualizadas; conservadas tal cual (P23).
- **Red de caracterización**: red de pruebas viva de referencia (235 tests); indicador vivo de esta spec.
- **Banco de pruebas (server.js)**: servidor sin arranque y sin rol productivo.
- **Nodo IPFS remoto**: desactivado sin constancia.
- **Titular del repositorio**: único responsable operativo de las advertencias de no modificación y único rostro de la autoría.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Cada requisito de esta spec lleva evidencia documental verificable (fichero:línea o acta ratificada con fecha).
- **SC-002**: El contenido sensible del fichero de credenciales NO aparece en esta spec ni en ningún documento derivado (verificación negativa).
- **SC-003**: La red de caracterización (235 tests) permanece en verde: es el indicador vivo de que el estado descrito no ha cambiado.

## Suposiciones

- Esta es una spec INVERSA de inventario: describe estados del repositorio, no comportamiento ejecutable; su verificación es documental.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento del resto del sistema; aquí solo es indicador vivo.
- Las anomalías cerradas (A-21, A-35, A-37, A-38) se citan como estado ratificado con su acta, no como preguntas abiertas.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md): las referencias a credenciales son de ubicación y tratamiento, jamás de contenido.
