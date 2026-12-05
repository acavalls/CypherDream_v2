# Especificación de la feature: Acceso, roles y personal del mercado (modernizado)

**Feature Branch**: `012-acceso-roles-personal`

**Created**: 2026-12-03

**Status**: Draft

**Input**: Fase 1 del plan de modernización (plan-de-modernizacion.md:62):
S-01 Acceso, roles y personal, aterrizando las decisiones A-11/P13
(aprobación POR IDENTIDAD), P24/P24a (un admin nunca puede ser vendedor),
A-18 (cartera con gestión de fallos) y A-41 (la faceta única desaparece
con P24). El dominio lo delimita la spec inversa
`specs/001-acceso-roles-personal/spec.md`, que es su contrato de origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el
comportamiento MODERNIZADO del dominio. Cada cambio de comportamiento
respecto de lo congelado cita la decisión de negocio que lo autoriza
(constitución v2.0.0, Principio I). El comportamiento que no cambia se
preserva tal cual y sigue congelado por el árbitro.

**Alcance**: alta y baja de administradores, solicitud y resolución de
altas de vendedor (por identidad), deducción de roles en la aplicación y
conexión de cartera con gestión de fallos.

**Fuera de alcance**: la operativa de catálogo del vendedor aprobado
(S-02, Fase 3), el cobro de comisiones (S-04, Fase 5), las vistas de
comprador (S-05, Fase 7), el dataset físico (S-07, Fase 6) y la
infraestructura (S-10, Fase 10). El cliente legado `client/` NO se toca
(strangler; su red congelada 07 y 08 permanece intacta).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Arranque: el desplegador nace propietario y admin; cada cuenta conoce su rol al cargar (Prioridad: P1)

La cuenta que despliega el contrato nace propietaria Y administradora sin
trámite (comportamiento congelado, RN-01: sin cambios). Al cargar la
aplicación, cada cuenta lee su estado de roles UNA VEZ y queda
clasificada: administrador, vendedor o comprador (comprador = quien no es
ni admin ni vendedor). Con la prohibición P24, el doble rol es
imposible: la lectura no puede encontrar un admin que sea vendedor.

**Prueba independiente**: desplegar el contrato y comprobar que el
desplegador es propietario y admin; cargar la aplicación con cuentas de
cada tipo y comprobar la clasificación en una sola lectura.

**Escenarios de aceptación**:

1. **Dado** el contrato recién desplegado, **cuando** el desplegador
   consulta su estado, **entonces** es propietario y administrador
   (Marketplace.sol:62-65 del portado; test c01-roles «CONGELA
   comportamiento actual (RN-01)»: SIN CAMBIO).
2. **Dado** una cuenta que carga la aplicación, **cuando** la aplicación
   la clasifica, **entonces** lo hace con una única lectura de sus roles
   (equivalente congelado FR-010 de la inversa; test 08-roles-cliente
   «derivación de comprador por negación»: SIN CAMBIO en el legado).
3. **Dado** una cuenta administradora, **cuando** carga la aplicación,
   **entonces** ve la vista de administración; **dado** una vendedora, la
   vista de vendedor; **dado** ninguna de las dos, la de comprador. La
   combinación «admin Y vendedor» ya no puede existir (P24): la vista
   única deja de ser un accidente (A-41) para ser una garantía.

### Historia de usuario 2 — Gestión de administradores: alta por cualquier admin, baja solo del propietario, sin dobles condiciones (Prioridad: P2)

Cualquier administrador da de alta a nuevos administradores; solo el
propietario da de baja. No hay administradores duplicados (comportamiento
congelado RN-02/RN-03: SIN CAMBIO). NUEVO con P24: no puede darse de alta
como administrador a una cuenta que sea vendedora.

**Prueba independiente**: dar de alta un admin desde otro admin;
intentar duplicar el alta (revierte); intentar dar de alta a un
vendedor como admin (revierte con P24); dar de baja solo desde el
propietario.

**Escenarios de aceptación**:

1. **Dado** una cuenta administradora (no propietaria), **cuando** da de
   alta a una cuenta nueva como administradora, **entonces** prospera y
   la nueva consulta admin = sí (RN-02, sin cambio).
2. **Dado** una cuenta ya administradora, **cuando** se intenta dar de
   alta de nuevo, **entonces** revierte (RN-03, sin cambio).
3. **Dado** una cuenta vendedora, **cuando** cualquier administrador
   intenta nombrarla administradora, **entonces** la operación REVIERTE:
   un admin nunca puede ser vendedor y un vendedor no puede ser nombrado
   admin (P24, acta 2026-11-18, RG; resuelve A-41 por la vía decidida).
4. **Dado** una cuenta que NO es propietaria, **cuando** intenta dar de
   baja a una administradora, **entonces** revierte (RN-02, sin cambio).

### Historia de usuario 3 — Solicitud y resolución de vendedor POR IDENTIDAD: fin de las zombis (Prioridad: P2)

Una cuenta solicita ser vendedora y queda en espera UNA VEZ: la solicitud
repetida se rechaza explícitamente (fin de RN-04, autorizado por P13). El
administrador aprueba o rechaza a la PERSONA (dirección), no a una
posición de una lista que el navegador creía vigente: desaparece el
desfase de índices, la desincronización UI/contrato y las solicitudes
zombi (A-11, resuelta por P13 con clasificación «descuido»). Un admin no
puede solicitar ser vendedor ni ser aprobado como tal (P24).

**Prueba independiente**: dos solicitudes de la misma cuenta → la segunda
revierte; aprobar y rechazar por dirección y comprobar el estado
resultante; intentar aprobar a un admin como vendedor (revierte); evitar
que la lista pueda acumular entradas idénticas.

**Escenarios de aceptación**:

1. **Dado** una cuenta cualquiera que no es vendedora ni admin, **cuando**
   solicita ser vendedora, **entonces** su dirección queda pendiente y es
   visible para los administradores.
2. **Dado** una cuenta con solicitud pendiente (o ya vendedora), **cuando**
   solicita de nuevo, **entonces** la operación REVIERTA con aviso
   explícito: no existen solicitudes duplicadas (CAMBIO autorizado por
   P13: sustituye a RN-04 «apilables y zombis», congelado en c02-catalogo
   «CONGELA comportamiento actual (RN-04)»).
3. **Dado** una solicitud pendiente, **cuando** un administrador aprueba
   POR IDENTIDAD, **entonces** esa cuenta se convierte en vendedora y su
   entrada desaparece de la lista de pendientes, sea cual sea su posición
   (CAMBIO autorizado por P13: sustituye a la resolución por posición,
   RN-06/RN-13 en solicitudes).
4. **Dado** una solicitud pendiente, **cuando** un administrador la
   rechaza POR IDENTIDAD, **entonces** la cuenta queda sin rol y su
   entrada desaparece (CAMBIO autorizado por P13, mismo fundamento).
5. **Dado** una cuenta administradora, **cuando** solicita ser vendedora
   o es propuesta como vendedora, **entonces** la operación REVIERTA
   (P24): los administradores jamás aparecen en la lista de pendientes.
6. **Dado** la lista de pendientes en cualquier estado, **cuando** se
   resuelve cualquier entrada, **entonces** la lista permanece SIN
   duplicados y SIN zombis: cada dirección aparece como mucho una vez.

### Historia de usuario 4 — Conexión de cartera con gestión de fallos y red verificada (Prioridad: P3)

La aplicación conecta con la cartera del usuario (extensión de navegador)
y GESTIONA los fallos: rechazo del permiso con mensaje claro y la
aplicación sigue utilizable en modo lectura; cartera no disponible con
instrucción de instalación; red incorrecta con aviso y petición de cambio
de red (A-18, BUG A SECAS, tratamiento decidido: «corregir en
modernización (mensajes de error y validación de red)», registro-de-
anomalias.md:363-373). Desaparecen las tres ramas con semánticas
distintas del arranque (getWeb3.js:8-33; contradicción-13).

**Prueba independiente**: rechazar el permiso en la cartera → mensaje
claro y aplicación en modo lectura; cartera ausente → instrucción; red
distinta de la esperada → aviso explícito; conexión correcta → sesión
operativa.

**Escenarios de aceptación**:

1. **Dado** un usuario que rechaza el permiso de conexión en su cartera,
   **cuando** la aplicación intenta conectar, **entonces** se muestra un
   mensaje claro («conexión rechazada») y la aplicación queda en modo
   lectura sin bloquearse (CAMBIO autorizado por el tratamiento de A-18).
2. **Dado** un usuario sin cartera, **cuando** la aplicación intenta
   conectar, **entonces** se muestra instrucción de instalación y la
   aplicación queda utilizable en modo lectura (A-18).
3. **Dado** una cartera conectada a una red distinta de la red de la
   aplicación, **cuando** la sesión arranca, **entonces** se avisa
   explícitamente de la red incorrecta y no se permiten operaciones de
   escritura hasta corregirla (A-18: validación de red).
4. **Dado** una cartera en la red correcta, **cuando** el usuario conecta,
   **entonces** la sesión arranca con su rol deducido (US1).

### Historia de usuario 5 — Baja de vendedor con inventario vacío (Prioridad: P3)

Un vendedor solo puede darse de baja (o ser dado de baja por un admin)
si su inventario está vacío (RN-05, SIN CAMBIO: Marketplace.sol:165-173
del portado).

**Prueba independiente**: intentar la baja con un dataset registrado
(revierte); retirado el dataset, la baja prospera.

**Escenarios de aceptación**:

1. **Dado** un vendedor con inventario no vacío, **cuando** solicita su
   baja, **entonces** la operación revierte (RN-05, sin cambio).
2. **Dado** un vendedor sin inventario, **cuando** un administrador da de
   baja su condición, **entonces** prospera y la cuenta vuelve a ser
   compradora (RN-05, sin cambio).

### Casos límite

- ¿Solicitud duplicada? → Revierte con aviso explícito (P13; fin de las
  zombis).
- ¿Admin solicita ser vendedor? → Revierte (P24).
- ¿Aprobar a un admin como vendedor? → Revierte (P24).
- ¿Nombrar admin a un vendedor? → Revierte (P24).
- ¿Aprobar una cuenta sin solicitud pendiente? → Revierte: la concesión
  exige solicitud previa (coherencia con la lista de pendientes).
- ¿Cartera rechaza el permiso / cartera ausente / red equivocada? →
  Mensaje claro, modo lectura, sin bloqueo (A-18 corregido).
- ¿Baja de vendedor con inventario? → Revierte (RN-05).

## Requisitos *(obligatorio)*

Todos los requisitos describen el comportamiento DESTINO. Cada cambio
respecto de lo congelado cita su decisión autorizante; lo no citado se
preserva del comportamiento congelado.

### Requisitos funcionales

- **FR-001**: El sistema DEBE conceder propietario y administrador a la
  cuenta desplegadora desde el despliegue (SIN CAMBIO; RN-01,
  Marketplace.sol:62-65; test c01-roles).
- **FR-002**: El sistema DEBE permitir a cualquier administrador dar de
  alta administradoras, revirtiendo el alta duplicada (SIN CAMBIO;
  RN-02/RN-03, Marketplace.sol:134-150; test c01-roles).
- **FR-003**: El sistema DEBE permitir la baja de administradoras SOLO al
  propietario (SIN CAMBIO; RN-02, Marketplace.sol:143-150; test c01-roles).
- **FR-004**: El sistema DEBE IMPEDIR que una cuenta vendedora sea
  nombrada administradora y que una administradora sea nombrada
  vendedora, revirtiendo ambas concesiones (CAMBIO; P24/P24a, acta
  2026-11-18, RG; resuelve A-41; sustituye la posibilidad de doble rol
  que congelaba 08-roles-cliente «CONGELA comportamiento actual
  (A-41/RN-49)» en el LEGADO, que permanece intacto).
- **FR-005**: El sistema DEBE registrar la solicitud de vendedor UNA
  sola vez por cuenta: la solicitud repetida de una cuenta pendiente o
  ya vendedora REVIERTA con aviso explícito (CAMBIO; P13 sobre A-11;
  sustituye RN-04 «sin control de duplicados» de la inversa, FR-005
  inverso, congelado en c02-catalogo «CONGELA (RN-04)»).
- **FR-006**: El sistema DEBE operar la aprobación y el rechazo de
  vendedor POR IDENTIDAD (dirección de la cuenta), revirtiendo si la
  cuenta no tiene solicitud pendiente (CAMBIO; P13; sustituye RN-06
  «resolución por posición» y RN-13 «swap-delete en solicitudes»
  congelados en c02-catalogo; la mutación local por índice del legado
  y su bug A-43 quedan sin objeto en el cliente nuevo).
- **FR-007**: El sistema DEBE impedir que una administradora solicite o
  reciba la condición de vendedora (CAMBIO; P24; los admins nunca figuran
  en la lista de pendientes).
- **FR-008**: El sistema DEBE mantener la lista de pendientes sin
  duplicados y sin entradas zombi en todo momento (consecuencia de
  FR-005/FR-006; P13).
- **FR-009**: El sistema DEBE exigir inventario vacío para la baja de una
  vendedora (SIN CAMBIO; RN-05, Marketplace.sol:165-173; test c02-catalogo
  RN-05).
- **FR-010**: La aplicación DEBE deducir el rol (admin / vendedor /
  comprador por negación) con una única lectura por carga (SIN CAMBIO
  semántico; FR-010/F R-011 inversos, App.js:46-49; test 08-roles-cliente
  en el legado).
- **FR-011**: La aplicación DEBE mostrar una única vista por rol, y la
  combinación admin+vendedor ya no puede darse (GARANTÍA nueva por P24;
  sustituye a A-41).
- **FR-012**: La aplicación DEBE gestionar los fallos de conexión de
  cartera con mensajes claros (permiso rechazado, cartera ausente) y
  dejar la aplicación en modo lectura utilizable (CAMBIO; A-18, BUG A
  SECAS, tratamiento «corregir» registrado).
- **FR-013**: La aplicación DEBE verificar la red de la cartera al
  conectar y bloquear la escritura con aviso explícito si es incorrecta
  (CAMBIO; A-18: «validación de red»).

### Impacto en el árbitro (tests congelados)

- **SIN CAMBIO y permanecen en verde**: c01-roles (12), 07-mutacion (7,
  congelan el cliente LEGADO que no se toca), 08-roles-cliente (8,
  ídem), c02-catalogo en sus áreas ajenas a solicitudes.
- **CAMBIAN citando P13/P24 en el commit**: los tests de c02-catalogo
  que congelan el apilado de solicitudes y la resolución por posición
  («CONGELA (RN-04)» x3, «CONGELA (RN-13)» x2 de solicitudes); el master
  on-chain se REGENERA si el flujo incluye solicitudes de vendedor,
  citando P13/P24 (constitución, Principio II).
- La batería completa DEBE quedar 235/235 en verde tras la fase (con las
  modificaciones citadas).

### Entidades clave

- **Cuenta**: dirección de cartera; puede ser propietaria (única),
  administradora, vendedora o compradora (por negación). Los roles
  admin y vendedor son incompatibles (P24).
- **Solicitud de vendedor**: pendiente única por cuenta, visible para
  administradores, resoluble solo por identidad.
- **Lista de pendientes**: orden de llegada sin duplicados; la resolución
  elimina la entrada de la cuenta resuelta.

## Criterios de éxito *(obligatorio)*

- **SC-001**: La batería de caracterización completa está 235/235 en
  verde tras la fase, con las modificaciones de tests citando P13/P24 en
  el commit que las ejecute.
- **SC-002**: Ningún fichero del legado (`client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `server.js`, `build/`) cambia
  en la fase (verificable con `git diff main...HEAD` sobre esas rutas,
  vacío).
- **SC-003**: El contrato modernizado despliega en la cadena local y un
  desplegador recién desplegado es propietario y administrador (RN-01).
- **SC-004**: La lista de pendientes del contrato modernizado nunca
  contiene direcciones duplicadas tras cualquier secuencia de
  solicitudes/aprobaciones/rechazos.
- **SC-005**: El cliente nuevo (`client-v2/`) conecta cartera mostrando
  mensaje claro ante permiso rechazado, cartera ausente y red incorrecta,
  y clasifica el rol de la cuenta en una lectura.
- **SC-006**: Los tests propios del cliente nuevo (Vitest) cubren la
  deducción de roles y los tres fallos de cartera, en verde.

## Suposiciones

- El destino es un DESPLIEGUE NUEVO (estrategia dos fases, decisión §2
  del stack: Hardhat local ahora, Sepolia después): no hay estado heredado,
  luego no existen zombis que migrar. La conversión de las solicitudes
  por posición del contrato antiguo no se planifica.
- El cliente legado no consumirá el contrato modernizado: su ABI cambia
  (resolución por identidad). El legado queda congelado contra el
  artefacto histórico (ARTEFACTO_011) hasta el corte de la Fase 10.
- P13 y P24 están RATIFICADAS (acta 2026-11-18, RG) y su aplicación aquí
  no requiere nueva ratificación; los detalles de diseño (revertir vs
  no-op en solicitud duplicada; guards exactos) se fijan en el plan
  técnico de la fase.
- La red de destino de la cartera para demo local es la red de desarrollo
  (Hardhat); la validación de red (FR-013) se configura por entorno.
- El material sensible no se menciona ni reproduce (regla de secretos).
