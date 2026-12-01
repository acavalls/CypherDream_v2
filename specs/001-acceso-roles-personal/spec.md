# Especificación de la feature: Acceso, roles y personal del mercado

**Feature Branch**: `001-acceso-roles-personal`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-01 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «acceso, roles y personal» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA de esta spec. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: alta y baja de administradores, solicitud y resolución de altas de vendedor, deducción de roles en la aplicación y conexión de cartera.

**Fuera de alcance**: la operativa de catálogo del vendedor aprobado (S-02), el cobro de comisiones del administrador (S-04), las vistas de comprador (S-05), la receta física del dataset (S-07) y la infraestructura (S-10).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Arranque: el desplegador nace propietario y admin (Prioridad: P1)

La persona que despliega el contrato del mercado nace con el máximo nivel de acceso sin realizar ningún trámite: es propietario Y administrador desde el minuto cero, sin alta previa y sin posibilidad de que exista otro propietario antes que él.

**Por qué esta prioridad**: es el punto de partida de todo el sistema: sin propietario-admin no hay altas de admins, ni aprobaciones de vendedores, ni cobros de comisiones. Es el primer hecho verificable de la cadena de acceso.

**Prueba independiente**: verificar que una cuenta recién desplegadora aparece como propietaria y como administradora sin realizar ninguna acción adicional; verificable con el test de caracterización «checkAdminStatus (owner) es true desde el minuto cero» (test/caracterizacion/contrato/c01-roles.test.js).

**Escenarios de aceptación**:

1. **Dado** el contrato recién desplegado por una cuenta, **cuando** esa cuenta consulta su estado de propietario, **entonces** el resultado es propietario (1) desde el mismo momento del despliegue (Marketplace.sol:39-42).
2. **Dado** el contrato recién desplegado por una cuenta, **cuando** esa cuenta consulta su estado de administrador, **entonces** el resultado es administrador (1) desde el mismo momento del despliegue.
3. **Dado** el contrato recién desplegado, **cuando** una cuenta distinta consulta su estado de propietario o administrador, **entonces** el resultado es negativo (0) para ambas consultas.

---

### Historia de usuario 2 — Gestión de administradores: alta por cualquier admin, baja solo del propietario (Prioridad: P2)

Cualquier administrador puede dar de alta a nuevos administradores. La baja de un administrador es una facultad exclusiva del propietario. No pueden existir administradores duplicados.

**Por qué esta prioridad**: define quién puede ampliar el círculo de administración y quién puede reducirlo; es la segunda pata del control de acceso on-chain.

**Prueba independiente**: desde una cuenta administradora (no propietaria) dar de alta a una cuenta nueva y comprobar que queda administradora; intentar darla de baja desde esa misma administradora y comprobar que la operación se rechaza; intentar duplicar un alta y comprobar el rechazo.

**Escenarios de aceptación**:

1. **Dado** una cuenta administradora (no propietaria), **cuando** da de alta a una cuenta nueva como administradora, **entonces** la cuenta nueva pasa a consultar estado de administrador (1) (Marketplace.sol:111-127).
2. **Dado** una cuenta administradora que NO es propietaria, **cuando** intenta dar de baja a otra administradora, **entonces** la operación se revierte y la baja no se produce (test c01-roles: «removeAdmin desde un admin que NO es propietario revierte»).
3. **Dado** una cuenta ya administradora, **cuando** cualquier administrador intenta darle de alta de nuevo, **entonces** la operación se revierte: no existen administradores duplicados (Marketplace.sol:115; test c01-roles, RN-03).
4. **Dado** el propietario, **cuando** da de baja a una administradora, **entonces** la baja se produce y esa cuenta vuelve a consultar estado de administrador (0).

---

### Historia de usuario 3 — Alta de vendedor: solicitud sin control de duplicados y resolución por posición (Prioridad: P2)

Una cuenta solicita ser vendedora y queda en una lista de pendientes. La solicitud no comprueba si la cuenta ya está en la lista: la misma cuenta puede acumular varias solicitudes idénticas, que permanecen como entradas «zombi» hasta que un administrador las rechaza una a una. La aprobación y el rechazo se realizan por POSICIÓN en la lista, y cada baja reordena la lista moviendo la última entrada al hueco dejado. La baja voluntaria del vendedor exige que su inventario esté vacío.

**Por qué esta prioridad**: es la puerta de entrada al rol comercial del mercado; su comportamiento por posición (con el riesgo de borrar la entrada equivocada) es uno de los hallazgos congelados más sensibles del dominio de acceso.

**Prueba independiente**: presentar tres solicitudes de la misma cuenta y comprobar que las tres entran; aprobar/rechazar por posición y comprobar qué entrada real desaparece; intentar darse de baja como vendedor con inventario no vacío y comprobar el rechazo.

**Escenarios de aceptación**:

1. **Dado** una cuenta cualquiera, **cuando** solicita ser vendedora, **entonces** su dirección entra en la lista de pendientes (Marketplace.sol:140-146; test c02-catalogo, RN-04).
2. **Dado** una cuenta que ya tiene una solicitud pendiente, **cuando** solicita de nuevo, **entonces** la operación prospera y la lista acumula una segunda entrada idéntica; repetida una tercera vez, acumula una tercera: la solicitud NO tiene control de duplicados (test c02-catalogo, caso [B, B, B], RN-04).
3. **Dado** la lista con solicitudes duplicadas [B, B, B], **cuando** un administrador aprueba o rechaza una posición, **entonces** solo esa posición se resuelve; las entradas duplicadas restantes permanecen como zombis y solo pueden resolverse una a una por índice.
4. **Dado** la lista de pendientes con tres entradas [admin, comprador, owner], **cuando** un administrador rechaza la posición 0, **entonces** la lista queda [owner, comprador]: la baja reordena moviendo la última entrada al hueco (test c02-catalogo, RN-13).
5. **Dado** un administrador resolviendo solicitudes desde la interfaz de navegador, **cuando** la mutación local de la lista se ejecuta con posición nula, **entonces** la mutación local borra la ÚLTIMA entrada real de la lista (anomalía A-43; test 07-mutacion-lista-solicitudes.test.js).
6. **Dado** un vendedor con inventario no vacío, **cuando** solicita su baja como vendedor, **entonces** la operación se revierte: la baja exige inventario vacío (Marketplace.sol:148; test c02-catalogo, RN-05).

---

### Historia de usuario 4 — Identidad en la aplicación: roles deducidos y faceta única (Prioridad: P3)

Al cargar la aplicación, cada cuenta recibe un rol deducido una sola vez: quien no es administrador ni vendedor es tratado como comprador. Si una cuenta es a la vez administradora y vendedora, la aplicación solo le muestra su faceta de vendedora.

**Por qué esta prioridad**: define cómo percibe el usuario su propio rol dentro de la aplicación; es la capa de presentación del control de acceso.

**Prueba independiente**: cargar la aplicación con una cuenta sin roles y comprobar que es tratada como compradora; cargarla con una cuenta administradora y vendedora a la vez y comprobar que solo se ofrece la vista de vendedora.

**Escenarios de aceptación**:

1. **Dado** una cuenta que no es administradora ni vendedora, **cuando** carga la aplicación, **entonces** es tratada como compradora (deducción única por carga; client/src/App.js:46-49; test 08-roles-cliente).
2. **Dado** una cuenta que es administradora y vendedora a la vez, **cuando** carga la aplicación, **entonces** solo ve su faceta de vendedora, sin acceso a las funciones de administración (client/src/components/Profile.js:13-32; test 08-roles-cliente; anomalía A-41).

---

### Historia de usuario 5 — Conexión de cartera sin verificaciones (Prioridad: P3)

La aplicación conecta con la cartera del usuario aceptando dos orígenes: la extensión de cartera del navegador o un nodo local en 127.0.0.1:9545. La conexión no gestiona fallos ni verifica a qué red está conectada la cartera.

**Por qué esta prioridad**: es el punto de entrada de toda sesión de usuario; su comportamiento sin gestión de errores está documentado tal cual como anomalía A-18.

**Prueba independiente**: abrir la aplicación con cartera de navegador disponible y comprobar que conecta; apuntar la cartera a 127.0.0.1:9545 y comprobar que conecta; provocar un fallo de conexión y comprobar que no hay aviso ni recuperación.

**Escenarios de aceptación**:

1. **Dado** un usuario con la extensión de cartera instalada, **cuando** abre la aplicación, **entonces** la conexión se establece con esa cartera.
2. **Dado** un usuario con un nodo local en 127.0.0.1:9545, **cuando** abre la aplicación, **entonces** la conexión se establece con ese nodo.
3. **Dado** un fallo de conexión de cartera o una cartera conectada a una red distinta, **cuando** la aplicación intenta conectar, **entonces** no existe gestión del fallo ni verificación de red: el comportamiento no está definido y la anomalía queda registrada (A-18; contradicción 13).

---

### Casos límite

- ¿Qué ocurre cuando la mutación local de la lista de solicitudes se ejecuta con posición nula? → Borra la última entrada real (A-43, congelado en 07-mutacion-lista-solicitudes).
- ¿Qué ocurre cuando se rechaza la posición 0 de una lista de tres? → La lista se reordena con la última entrada al hueco: [admin, comprador, owner] → [owner, comprador] (RN-13).
- ¿Qué ocurre cuando la misma cuenta solicita ser vendedora tres veces? → Las tres entradas entran; las duplicadas quedan zombis y solo se resuelven una a una por índice (RN-04).
- ¿Qué ocurre cuando se intenta dar de alta como administradora a una cuenta que ya lo es? → La operación se revierte (Marketplace.sol:115, RN-03).
- ¿Qué ocurre cuando una administradora no propietaria intenta una baja de administrador? → La operación se revierte (Marketplace.sol:111-127).
- ¿Qué ocurre cuando un vendedor con inventario intenta darse de baja? → La operación se revierte (Marketplace.sol:148, RN-05).
- ¿Qué ocurre cuando una cuenta es administradora y vendedora? → Solo ve la faceta de vendedora (A-41).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE conceder el rol de propietario y administrador, desde el momento del despliegue, a la cuenta desplegadora, sin trámite previo (Marketplace.sol:39-42; test c01-roles: «checkAdminStatus (owner) es true desde el minuto cero»).
- **FR-002**: El sistema DEBE permitir a CUALQUIER administrador dar de alta nuevas administradoras (Marketplace.sol:111-127; test c01-roles).
- **FR-003**: El sistema DEBE impedir la baja de una administradora a quien no sea el propietario, revirtiendo la operación (Marketplace.sol:111-127; test c01-roles: «removeAdmin desde un admin que NO es propietario revierte»).
- **FR-004**: El sistema DEBE impedir administradoras duplicadas revirtiendo el alta sobre una cuenta ya administradora (Marketplace.sol:115; test c01-roles, RN-03).
- **FR-005**: El sistema DEBE permitir solicitar el rol de vendedora SIN control de duplicados: una misma cuenta puede acumular varias solicitudes pendientes simultáneas (Marketplace.sol:140-146; test c02-catalogo, RN-04, caso [B, B, B]).
- **FR-006**: El sistema DEBE resolver las solicitudes de vendedora (aprobación y rechazo) POR POSICIÓN en la lista, tal como la envía el navegador, y NO por identidad de cuenta (test 07-mutacion-lista-solicitudes; anomalía A-43).
- **FR-007**: El sistema DEBE borrar, ante una resolución con posición nula en la mutación local del navegador, la ÚLTIMA entrada real de la lista de pendientes (test 07-mutacion-lista-solicitudes; anomalía A-43).
- **FR-008**: El sistema DEBE reordenar la lista de pendientes tras cada baja moviendo la última entrada al hueco dejado: rechazar la posición 0 de [admin, comprador, owner] deja [owner, comprador] (test c02-catalogo, RN-13).
- **FR-009**: El sistema DEBE exigir inventario vacío para la baja voluntaria de una vendedora, revirtiendo la operación en caso contrario (Marketplace.sol:148; test c02-catalogo, RN-05).
- **FR-010**: La aplicación DEBE deducir el rol de compradora, una única vez por carga, para toda cuenta que no sea administradora ni vendedora (client/src/App.js:46-49; test 08-roles-cliente).
- **FR-011**: La aplicación DEBE mostrar, a una cuenta que sea administradora y vendedora a la vez, únicamente su faceta de vendedora (client/src/components/Profile.js:13-32; test 08-roles-cliente; anomalía A-41).
- **FR-012**: La aplicación DEBE conectar la cartera aceptando la extensión de navegador o un nodo local en 127.0.0.1:9545, SIN gestión de fallos de conexión y SIN verificación de red (anomalía A-18; contradicción 13).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-11, A-18, A-32 (mitad de permisos), A-41, A-43, A-24 (rastro histórico). Ninguna se corrige en esta fase (constitución, Principio III).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. La aprobación de vendedores debe operar POR IDENTIDAD; la actual por posición es un descuido (acta 2026-11-18, P13, RG).
2. La prohibición de ser administrador y vendedor a la vez se impondrá en la CONCESIÓN del rol, on-chain (P24 + acta de cierre 2026-12-01 §2.9).

### Entidades clave

- **Cuenta**: dirección de cartera que actúa en el mercado; puede acumular roles.
- **Rol**: condición de una cuenta: propietario (único, el desplegador), administrador (alta por cualquier admin, baja solo del propietario), vendedor (solicitud + aprobación por posición) o comprador (deducido por exclusión en la carga).
- **Solicitud de vendedor**: entrada en la lista de pendientes; sin control de duplicados; resoluble solo por posición; las duplicadas no resueltas quedan zombis.
- **Lista de pendientes**: orden de posiciones mantenido on-chain; las bajas reordenan con mover-el-último-al-hueco.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 12 tests de caracterización de c01-roles permanecen en verde sin modificación de código de producción.
- **SC-002**: Los 7 tests de 07-mutacion-lista-solicitudes permanecen en verde sin modificación de código de producción.
- **SC-003**: Los 8 tests de 08-roles-cliente permanecen en verde sin modificación de código de producción.
- **SC-004**: Los 3 tests de solicitudes de c02-catalogo permanecen en verde sin modificación de código de producción.
- **SC-005**: Ningún requisito de esta spec contradice un test de caracterización congelado: el número de tests en verde tras la aprobación de la spec es idéntico al previo (235/235 en la suite completa).

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
- Las decisiones de negocio P13 y P24 se ejecutarán en la fase de modernización, no en esta: su inclusión aquí es solo de contexto.
