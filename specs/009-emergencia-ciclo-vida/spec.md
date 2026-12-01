# Especificación de la feature: Emergencia y ciclo de vida del mercado

**Feature Branch**: `009-emergencia-ciclo-vida`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-09 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «emergencia y ciclo de vida» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado: las decisiones de negocio de modernización (P11 conservar el interruptor, P12 retirar la destrucción) se registran en «Decisiones de negocio pendientes de diseño» y quedan FUERA del comportamiento descrito. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: el interruptor de emergencia (pausa y reanudación), su efecto sobre toda mutación y sobre el dinero en custodia, la destrucción del contrato con transferencia total y el comportamiento del contrato destruido.

**Fuera de alcance**: las reglas de dinero que la pausa congela (compra en S-03, cobro en S-04), la entrega y recuperación congeladas (S-05), la infraestructura (S-10).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — La pausa congela toda mutación y mantiene las lecturas vivas (Prioridad: P1)

El propietario puede pausar el mercado. En pausa, toda mutación se revierte: registrar datasets, comprar, entregar, retirar y dar de alta administradores. Las LECTURAS siguen vivas: se puede seguir consultando el estado del mercado. El dinero en custodia no se mueve.

**Por qué esta prioridad**: es el mecanismo de seguridad del mercado; su decisión de conservación (P11: «siempre tiene que haber un mecanismo de seguridad») está ratificada, y su alcance exacto está congelado con 9 tests.

**Prueba independiente**: pausar el mercado y comprobar que cada tipo de mutación se revierte mientras las lecturas prosperan y las custodias permanecen intactas; verificable con c07-emergencia (9 tests).

**Escenarios de aceptación**:

1. **Dado** el mercado en pausa, **cuando** cualquier cuenta intenta registrar un dataset, **entonces** la operación se revierte (test c07-emergencia, RN-50).
2. **Dado** el mercado en pausa, **cuando** un comprador intenta pagar, **entonces** la compra se revierte (test c07-emergencia, RN-50).
3. **Dado** el mercado en pausa, **cuando** un vendedor intenta entregar claves o retirar, **entonces** ambas operaciones se revierten (test c07-emergencia, RN-50).
4. **Dado** el mercado en pausa, **cuando** un administrador intenta dar de alta a otro, **entonces** la operación se revierte (test c07-emergencia, RN-50).
5. **Dado** el mercado en pausa, **cuando** cualquier cuenta consulta el estado del mercado (lecturas), **entonces** las consultas PROSPERAN: las lecturas siguen vivas (test c07-emergencia, RN-50).
6. **Dado** el mercado en pausa con custodias abiertas, **cuando** se consulta el dinero custodiado, **entonces** permanece intacto: en pausa el dinero no se mueve (test c07-emergencia).

---

### Historia de usuario 2 — La reanudación desbloquea y repara el fallo aparente (Prioridad: P1)

El propietario puede reanudar el mercado. Tras reanudar, las operaciones que fallaron durante la pausa prosperan: la pausa no pierde nada, solo congela.

**Por qué esta prioridad**: cierra el ciclo del interruptor: pausa reversible, sin pérdida de estado ni de dinero.

**Prueba independiente**: pausar, provocar el fallo de una operación, reanudar y repetir la operación comprobando que prospera; verificable con c07-emergencia.

**Escenarios de aceptación**:

1. **Dado** el mercado reanudado tras una pausa, **cuando** se repite una operación que falló durante la pausa, **entonces** la operación PROSPERA (test c07-emergencia).
2. **Dado** el ciclo completo de pausa y reanudación, **cuando** se compara el estado del mercado, **entonces** no se pierde nada: la pausa solo congela (test c07-emergencia).

---

### Historia de usuario 3 — La destrucción: transferencia total y no-ops silenciosos (Prioridad: P2)

El propietario puede destruir el contrato transfiriendo TODO su balance —custodias incluidas— a la cuenta que designe. Desde una cuenta no propietaria la destrucción se revierte. Tras la destrucción, TODAS las llamadas prosperan como no-ops silenciosos con retorno vacío, y las custodias drenadas son irrecuperables.

**Por qué esta prioridad**: es el final del ciclo de vida del mercado; su comportamiento —incluida la muerte silenciosa post-destrucción— está congelado con tests, y su retirada futura (P12) ya está ratificada.

**Prueba independiente**: destruir desde una cuenta no propietaria (revertido) y desde el propietario (transferencia total del balance); tras la destrucción, llamar a cualquier función y comprobar la prosperidad vacía; verificable con c07-emergencia.

**Escenarios de aceptación**:

1. **Dado** el contrato con balance total (custodias incluidas), **cuando** el propietario lo destruye designando una cuenta, **entonces** TODO el balance se transfiere a esa cuenta (test c07-emergencia, RN-51).
2. **Dado** una cuenta que no es el propietario, **cuando** intenta destruir el contrato, **entonces** la operación se revierte (test c07-emergencia, RN-51).
3. **Dado** el contrato destruido, **cuando** se llama a CUALQUIER función, **entonces** la llamada PROSPERA como no-op silencioso con retorno vacío (test c07-emergencia; anomalía A-47).
4. **Dado** el contrato destruido con custodias drenadas, **cuando** los afectados buscan recuperar su dinero, **entonces** no existe camino: las custodias drenadas son irrecuperables (test c07-emergencia; anomalía A-47).

---

### Casos límite

- ¿Qué ocurre al mutar en pausa (registrar, comprar, entregar, retirar, alta de admin)? → Todo se revierte (RN-50).
- ¿Qué ocurre al leer en pausa? → Las lecturas prosperan (RN-50).
- ¿Qué ocurre con el dinero custodiado en pausa? → No se mueve (c07).
- ¿Qué ocurre al repetir tras reanudar una operación fallida en pausa? → Prospera (c07).
- ¿Qué ocurre al destruir desde una cuenta no propietaria? → Se revierte (RN-51).
- ¿Qué ocurre al destruir con custodias abiertas? → Todo el balance (custodias incluidas) va a la cuenta designada; las custodias quedan irrecuperables (RN-51/A-47).
- ¿Qué ocurre al llamar al contrato destruido? → Prospera como no-op silencioso con retorno vacío (A-47).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE permitir al propietario pausar el mercado; en pausa, TODA mutación DEBE revertirse: registro de datasets, compra, entrega de claves, retiro y alta de administradores (test c07-emergencia, RN-50).
- **FR-002**: En pausa, las LECTURAS DEBEN seguir vivas: las consultas de estado prosperan (test c07-emergencia, RN-50).
- **FR-003**: En pausa, el dinero en custodia DEBE permanecer intacto: no se mueve (test c07-emergencia).
- **FR-004**: El sistema DEBE permitir al propietario reanudar el mercado; tras reanudar, las operaciones que fallaron durante la pausa DEBEN prosperar (test c07-emergencia).
- **FR-005**: El sistema DEBE permitir al propietario destruir el contrato transfiriendo TODO su balance —custodias incluidas— a la cuenta designada; desde una cuenta no propietaria, la destrucción DEBE revertirse (test c07-emergencia, RN-51).
- **FR-006**: Tras la destrucción, TODAS las llamadas DEBEN prosperar como no-ops silenciosos con retorno vacío; las custodias drenadas DEBEN ser irrecuperables (test c07-emergencia; anomalía A-47).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-34 (mitad de emergencia: pausa total con lecturas vivas y capacidad de destrucción; sus otras mitades viven en S-07 y S-08) y A-47. A-34 está CERRADA (acta 2026-11-18, P11/P11c y P12). Ninguna anomalía abierta se corrige en esta fase (constitución, Principio III).

### Decisiones de negocio pendientes de diseño (FUERA del alcance de comportamiento de esta spec)

Estas decisiones están RATIFICADAS por el negocio pero corresponden a la fase de modernización; esta spec documenta el comportamiento actual TAL CUAL y no las incorpora:

1. El interruptor de emergencia SE CONSERVA: «siempre tiene que haber un mecanismo de seguridad» (acta 2026-11-18, P11, RG).
2. La capacidad destroy/destroyAndSend SE RETIRA en la modernización (acta 2026-11-18, P12, RS); el comportamiento actual con destrucción se documenta tal cual.

### Entidades clave

- **Interruptor de emergencia**: pausa total de mutaciones con lecturas vivas; reversible; conservado por decisión de negocio.
- **Custodia congelada**: dinero retenido que no se mueve durante la pausa.
- **Destrucción**: transferencia total del balance a la cuenta designada por el propietario; irreversible.
- **Contrato destruido**: estado post-destrucción donde toda llamada prospera vacía y las custodias son irrecuperables.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 9 tests de caracterización de c07-emergencia permanecen en verde sin modificación de código de producción.
- **SC-002**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- Las reglas de dinero congeladas por la pausa (qué operación exacta revierte y con qué saldos) viven en S-03/S-04/S-05; aquí se especifica el EFECTO de la pausa y de la destrucción.
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
- Las decisiones P11 (conservar interruptor) y P12 (retirar destrucción) se ejecutarán en la fase de modernización, no en esta: su inclusión aquí es solo de contexto.
