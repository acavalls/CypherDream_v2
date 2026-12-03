# Especificación de la feature: Entorno de modernización (Fase 0)

**Feature Branch**: `011-entorno-modernizacion`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Entorno de modernización: docker-compose PostgreSQL+Kubo+Cluster, proyecto Hardhat con contrato portado a Solidity 0.8 y esqueleto de cliente Vite+React+TypeScript"

> Spec de DESTINO (infraestructura nueva; sin spec inversa). Las
> decisiones de stack que la autorizan están aprobadas y registradas en
> `specs/000-reconocimiento/decisiones-de-diseno-stack.md` (2026-12-02).
> El plan que la sitúa es `specs/000-reconocimiento/plan-de-modernizacion.md`
> (Fase 0). Constitución vigente: v2.0.0.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Levantar el entorno de demo con un comando (Priority: P1)

Un desarrollador (o el titular del proyecto) clona el repositorio y
levanta, con un único comando, los tres servicios de infraestructura de
la modernización: la base de datos del índice, el almacenamiento
(archivo + orquestación de pins) y la cadena local para el contrato.
Todos los servicios operan en local, sin credenciales externas ni
servicios de pago, replicando los puntos de conexión que el sistema
histórico ya conocía (nodo de archivo en 127.0.0.1:5001; orquestador de
pins en 127.0.0.1:9094).

**Why this priority**: sin entorno no hay ninguna otra fase; es la
precondición de las Fases 1-9 del plan de modernización.

**Independent Test**: desde un checkout limpio, ejecutar el comando de
levantamiento y comprobar que los tres servicios responden (la base de
datos acepta conexiones, el nodo de archivo responde a su API local, el
orquestador de pins responde a la suya).

**Acceptance Scenarios**:

1. **Given** un checkout limpio con Docker operativo, **When** se
   ejecuta el comando de levantamiento del entorno, **Then** los tres
   servicios quedan operativos en sus puertos y sobreviven a un
   reinicio del comando (volúmenes persistentes).
2. **Given** el entorno levantado, **When** se detiene y se vuelve a
   levantar, **Then** los datos persisten (no se pierde el estado del
   índice ni los archivos anclados).
3. **Given** un puerto ya ocupado por otro proceso, **When** se levanta
   el entorno, **Then** se informa con un mensaje claro de qué servicio
   no pudo arrancar y por qué (sin fallos silenciosos).

---

### User Story 2 - Compilar y desplegar el contrato modernizado (Priority: P2)

Un desarrollador compila y despliega el contrato del mercado portado a
la versión moderna del lenguaje, sobre la cadena local, con comandos del
proyecto de contrato nuevo. El contrato portado debe comportarse igual
que el actual en todo lo congelado: las reglas de negocio y las lecturas
del desplegador (roles desde el minuto cero) deben verificar contra la
red de caracterización existente.

**Why this priority**: el contrato portado es la base de las Fases 1-5;
sin él no hay negocio moderno que verificar.

**Independent Test**: compilar, desplegar en la cadena local y ejecutar
la batería de caracterización del contrato (c01-c07) contra el bytecode
nuevo; comprobar que el desplegador aparece como admin y propietario.

**Acceptance Scenarios**:

1. **Given** el entorno levantado, **When** se ejecuta el comando de
   despliegue, **Then** el contrato queda desplegado y el desplegador es
   admin y propietario (RN-01; test c01-roles).
2. **Given** el contrato portado compilado, **When** se ejecuta la
   batería de caracterización del contrato, **Then** c01-c07 quedan en
   verde; el golden master on-chain se regenera en ese mismo commit
   citando la decisión de stack que lo autoriza (decisiones §3).
3. **Given** una llamada de lectura al contrato desplegado, **When** se
   consulta el estado de roles del desplegador, **Then** la respuesta es
   equivalente a la del contrato actual (verificación de equivalencia).

---

### User Story 3 - Esqueleto del cliente nuevo navegable (Priority: P3)

El titular del proyecto levanta el cliente nuevo de la modernización y
navega por las cuatro pantallas equivalentes del shell actual (inicio,
tutorial, mercado, perfil), con el aspecto nuevo aprobado (Tailwind +
shadcn/ui) y sin lógica de negocio todavía. El cliente viejo queda
intacto y levantable como referencia.

**Why this priority**: da visibilidad temprana de la modernización (se
puede «ver la web» desde el día uno), pero no bloquea nada.

**Independent Test**: levantar el cliente nuevo con su comando de
desarrollo y navegar las cuatro rutas sin errores en consola.

**Acceptance Scenarios**:

1. **Given** el entorno levantado, **When** se arranca el cliente nuevo
   en modo desarrollo, **Then** las cuatro rutas equivalentes
   (inicio/tutorial/mercado/perfil) renderizan con el aspecto nuevo.
2. **Given** el cliente nuevo en marcha, **When** se navega entre las
   cuatro rutas, **Then** no hay errores en consola ni rutas muertas.
3. **Given** el repositorio completo, **When** se compara con el estado
   anterior, **Then** el cliente viejo (`client/`), los contratos
   (`contracts/`, `migrations/`) y `server.js` permanecen sin modificar.

---

### Edge Cases

- ¿Qué pasa si Docker no está arrancado? El comando de levantamiento
  debe detectarlo y avisar con instrucciones claras (sin stack traces
  como única salida).
- ¿Qué pasa si los puertos históricos (5001/9094) están ocupados? Mensaje
  claro por servicio; sin sobrescribir procesos ajenos.
- ¿Qué pasa si la compilación del contrato portado falla? El error del
  compilador debe mostrarse completo (fichero y línea) para poder
  corregir el punto del checklist de portado.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST levantar todo el entorno de demo (índice,
  almacenamiento y cadena local) con un único comando, en local y sin
  credenciales externas.
- **FR-002**: El entorno MUST usar los puertos históricos del sistema
  (nodo de archivo 5001, orquestador 9094) salvo decisión en contra
  registrada; los puertos del índice y de la cadena local se fijan en el
  plan técnico.
- **FR-003**: El entorno MUST persistir datos entre reinicios (volúmenes
  para índice y archivos).
- **FR-004**: El proyecto de contrato nuevo MUST compilar el contrato
  portado y desplegarlo en la cadena local con comandos propios, sin
  tocar `contracts/`, `migrations/` ni `truffle.js` (legacy).
- **FR-005**: El contrato portado MUST pasar la batería de
  caracterización del contrato (c01-c07) y la verificación de
  equivalencia del golden master on-chain, regenerado en el commit que
  cite la decisión (decisiones-de-diseno-stack.md §3).
- **FR-006**: El proyecto de contrato nuevo MUST incluir el checklist de
  portado como evidencia documentada (los 6 puntos de
  decisiones-de-diseno-stack.md §3) y su resolución punto a punto.
- **FR-007**: El cliente nuevo MUST renderizar el shell con las cuatro
  rutas equivalentes al actual (App.js:69-124) con el aspecto nuevo, sin
  lógica de negocio.
- **FR-008**: El cliente nuevo MUST levantarse con su propio comando de
  desarrollo sin depender de los servicios para renderizar el shell.
- **FR-009**: Ningún fichero legacy (`client/`, `contracts/`,
  `migrations/`, `server.js`, `secret.js`, `truffle.js`,
  `installed_contracts/`) MAY modificarse en esta fase.
- **FR-010**: El entorno de demo MUST usar solo credenciales de demo
  locales (sin secretos reales), en coherencia con la rotación total
  prevista para el corte (acta de cierre §2.7).
- **FR-011**: El corredor nativo de caracterización
  (`node test/caracterizacion/run.js`) MUST seguir funcionando sin
  cambios contra la batería existente.

### Key Entities *(include if feature involves data)*

- **Entorno de demo**: el conjunto de servicios locales (índice,
  almacenamiento, cadena) que las Fases 1-9 consumen; sin estado de
  negocio propio.
- **Contrato portado**: el contrato del mercado en lenguaje moderno,
  equivalente en comportamiento congelado al actual
  (`contracts/Marketplace.sol`); vive en el proyecto de contrato nuevo
  (`blockchain/`).
- **Esqueleto de cliente**: la aplicación nueva (`client-v2/`) con shell
  y rutas equivalentes; sin negocio; renombrada a `client/` en el
  cutover de la Fase 10 (plan-de-modernizacion.md).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Desde un checkout limpio, el entorno completo queda
  operativo con un único comando en menos de 5 minutos (excluida la
  descarga inicial de imágenes).
- **SC-002**: El contrato portado compila y despliega con comandos del
  proyecto nuevo; el desplegador verifica como admin y propietario.
- **SC-003**: La batería de caracterización completa queda en verde:
  235/235 tests (o las modificaciones autorizadas citadas en el commit;
  caso previsto: regeneración del golden master on-chain por gas).
- **SC-004**: El shell del cliente nuevo navega sus cuatro rutas sin
  errores en consola.
- **SC-005**: Cero ficheros legacy modificados (verificable con
  `git diff` contra la rama base).

## Assumptions

- Docker y Node 20 están disponibles en el equipo de desarrollo
  (verificado en el entorno de trabajo el 2026-12-02: Docker 26.1.1,
  Compose v2.27.0, Node v20.12.2).
- La fase (a) de la estrategia A-35 es «sin dinero real»: cadena local
  para desarrollo; la testnet pública (Sepolia) se alcanzará como
  siguiente paso del mismo stack, fuera de esta spec.
- Las dependencias nuevas están aprobadas en bloque por
  decisiones-de-diseno-stack.md §9 (Hardhat/Foundry, Vite, React,
  TypeScript, Vitest, TanStack Query, Tailwind, shadcn/ui); su
  instalación concreta se justifica en el plan técnico.
- El aspecto nuevo (Tailwind/shadcn) no está congelado por ningún test
  de caracterización; las pantallas y rutas sí deben ser equivalentes.
