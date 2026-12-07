# Especificación de la feature: Emergencia y ciclo de vida (modernizado)

**Feature Branch**: `020-emergencia-ciclo-vida`

**Created**: 2026-12-07

**Status**: Draft

**Input**: Fase 9 del plan de modernización
(`specs/000-reconocimiento/plan-de-modernizacion.md:70`): **S-09 Emergencia y
ciclo de vida**. Aterriza las decisiones de negocio **P11** (conservar el
interruptor de emergencia) y **P12** (retirar `destroy`/`destroyAndSend`), y el
aviso de UI con el contrato en pausa (tratamiento de **A-47**). El dominio lo
delimita la spec inversa `specs/009-emergencia-ciclo-vida/spec.md`, que es su
contrato de origen (RN-50/RN-51).

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el comportamiento
MODERNIZADO de la emergencia y del ciclo de vida. Los cambios respecto de lo
congelado citan la decisión de negocio que los autoriza (constitución, Principio
I). El comportamiento que no cambia se preserva tal cual y sigue congelado por el
árbitro.

**Ámbito de cambio de comportamiento**: la modernización **retira** la capacidad
irreversible de destruir el contrato (`destroy`/`destroyAndSend`, P12), con lo
que desaparece el estado post-destrucción de no-ops silenciosos (A-47) y el
drenaje de custodias. La **pausa** se conserva con su semántica exacta (P11): en
pausa toda mutación revierte, las lecturas siguen vivas y la custodia no se
mueve; reanudar repara el fallo aparente. El cliente moderno **muestra** el
estado de pausa y ofrece al propietario los controles de pausa/reanudación
(tratamiento de A-47; plan Fase 9).

**Alcance**: el contrato portado `blockchain/contracts/Marketplace.sol` (retirada
de la herencia `Destructible` y de las funciones de destrucción), el cliente nuevo
`client-v2/` (aviso de pausa y controles del propietario) y la actualización
autorizada de los tests de caracterización de `c07-emergencia` que dependen de la
destrucción (P12).

**Fuera de alcance**:

- Las reglas de dinero que la pausa congela (compra en S-03, cobro en S-04,
  entrega y recuperación en S-05): aquí se especifica el EFECTO de la pausa, no
  qué operación exacta revierte ni con qué saldos.
- La infraestructura, el corte de credenciales y el retiro del cliente legado
  (S-10).
- El cliente legado `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/` y `server.js`, que no se tocan (estrangulamiento; su
  red congelada permanece intacta salvo los tests de `c07` que P12 autoriza).

## Clarifications

### Session 2026-12-07

- Q: ¿Se conserva el interruptor de emergencia? → A: Sí; es una regla protegida
  («siempre tiene que haber un mecanismo de seguridad», P11, acta 2026-11-18;
  A-34). Pausa total de mutaciones con lecturas vivas, reversible.
- Q: ¿Se conserva `destroy`/`destroyAndSend` en el contrato moderno? → A: No;
  **se retira** (P12, acta 2026-11-18; A-34 CERRADA). Nadie —ni el propietario—
  puede destruir el contrato ni drenar las custodias. Desaparece el estado de
  no-ops silenciosos (A-47).
- Q: ¿Se modifica algún test congelado? → A: Solo los de `c07-emergencia`
  afectados por P12 (los de destrucción), citando la decisión en el commit. Los
  tests de pausa (RN-50) se preservan sin cambios.
- Q: ¿Cómo se aborda el engaño de A-47 (éxito silencioso) en la modernización? →
  A: Al retirar la destrucción no existe contrato muerto; además el cliente
  nuevo hace **visible** el estado de pausa (aviso) y deshabilita/previene las
  acciones de mutación mientras dure, de modo que una operación bloqueada no se
  perciba como éxito.
- Q: ¿Quién puede pausar y reanudar en el cliente nuevo? → A: Solo el
  propietario del contrato; el resto de cuentas no ve los controles y la llamada
  on-chain revertiría si se intentara (RN-50).
- Q: En pausa, ¿el bloqueo de mutaciones es global o solo en el área de
  administración? → A: **Global**: aviso persistente en todas las páginas y
  deshabilitar/advertir toda acción de mutación (publicar, comprar, entregar
  claves, retirar y alta/baja de roles); las lecturas siguen disponibles.
- Q: ¿Dónde viven los controles de pausa/reanudación del propietario? → A: En una
  **tarjeta "Emergency" dentro del panel de administración existente en
  `/profile`**, visible solo para el propietario (sin ruta ni dependencia nuevas).
- Q: ¿Cómo se actualizan los 3 casos congelados de `c07` que verifican la
  destrucción? → A: **Sustituirlos por pruebas de retirada**: se eliminan las
  aserciones de drenaje y se verifica que `destroy`/`destroyAndSend` ya no
  existen (llamadas revierten) y que el balance/custodia permanecen; `c07` sigue
  con 8 casos y se cita P12.
- Q: ¿La tarjeta "Emergency" se muestra por identidad de propietario o por rol
  admin? → A: **Por identidad de propietario** (`owner()`/`roles.owner`),
  independientemente del rol admin; se garantiza que el propietario la ve aunque
  no sea admin, y los admin que no son propietario no la ven.
- Q: ¿El aviso global de pausa se ve también en solo lectura (sin wallet)? → A:
  **Sí**: `paused()` se lee con proveedor público, de modo que el aviso se ve sin
  wallet conectada; las acciones de mutación no están disponibles.

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — La pausa de emergencia congela mutaciones y conserva lecturas (Prioridad: P1)

El propietario puede pausar el mercado. En pausa, toda mutación se revierte:
registrar datasets, comprar, entregar y retirar; las lecturas siguen vivas y el
dinero en custodia no se mueve. Al reanudar, las operaciones que fallaron durante
la pausa prosperan; la pausa solo congela, no pierde nada.

**Por qué esta prioridad**: es el mecanismo de seguridad del mercado y está
ratificado por el negocio (P11); su alcance exacto está congelado por los tests de
pausa de `c07-emergencia` (RN-50).

**Prueba independiente**: pausar, comprobar que cada tipo de mutación se revierte
mientras las lecturas prosperan y las custodias quedan intactas; reanudar y
comprobar que la misma operación ahora prospera. Verificable con los tests de
pausa de `c07-emergencia` (RN-50) y con el cliente nuevo.

**Escenarios de aceptación**:

1. **Dado** el mercado, **cuando** el propietario lo pausa, **entonces** la pausa
   prospera y queda registrada en el estado del contrato (RN-50).
2. **Dado** el mercado en pausa, **cuando** cualquier cuenta intenta registrar,
   comprar, entregar, retirar o dar de alta un administrador, **entonces** la
   operación se revierte (RN-50).
3. **Dado** el mercado en pausa, **cuando** cualquier cuenta consulta el estado
   del mercado, **entonces** las lecturas PROSPERAN (RN-50).
4. **Dado** el mercado en pausa con custodias abiertas, **cuando** se consulta el
   dinero custodiado, **entonces** permanece intacto: no se mueve (c07).
5. **Dado** el mercado en pausa, **cuando** una operación falló y después el
   propietario reanuda, **entonces** al repetirla PROSPERA (c07).
6. **Dado** una cuenta que no es el propietario, **cuando** intenta pausar o
   reanudar, **entonces** la operación se revierte (RN-50).

---

### Historia de usuario 2 — Se retira la destrucción irreversible del contrato (Prioridad: P1)

El contrato moderno ya no ofrece destrucción. Ni el propietario ni ninguna otra
cuenta pueden destruir el contrato, transferir su balance total ni drenar las
custodias. No existe ningún camino que deje el contrato sin código o en un estado
donde las llamadas «prosperen» sin hacer nada.

**Por qué esta prioridad**: retirar el «freezer de capacidad» es una decisión de
negocio ratificada (P12; A-34 CERRADA) y elimina el riesgo de pérdida
irreversible de custodias y el engaño de A-47.

**Prueba independiente**: comprobar que el contrato moderno no expone
`destroy`/`destroyAndSend`, que ninguna llamada puede transferir el balance total
del contrato ni vaciar su código, y que las custodias no pueden perderse por
destrucción. Verificable con los tests de `c07-emergencia` actualizados con P12 y
con la inspección del ABI.

**Escenarios de aceptación**:

1. **Dado** el contrato moderno, **cuando** se inspecciona su interfaz,
   **entonces** `destroy` y `destroyAndSend` NO existen (P12).
2. **Dado** el contrato con custodias, **cuando** cualquier cuenta (incluido el
   propietario) intenta una operación de destrucción o drenaje total, **entonces**
   no existe tal operación y el balance permanece en el contrato (P12; A-34).
3. **Dado** el contrato moderno, **cuando** se busca el estado post-destrucción,
   **entonces** NO es alcanzable: no hay no-ops silenciosos ni pérdida
   irrecuperable de custodias (P12; A-47 eliminada).

---

### Historia de usuario 3 — El cliente moderno hace visible la emergencia (Prioridad: P2)

El propietario dispone de controles para pausar y reanudar desde el cliente
nuevo. Cuando el mercado está en pausa, todos los usuarios ven un aviso claro y
las acciones de mutación se deshabilitan o advierten; las lecturas siguen
disponibles. Así una operación bloqueada por la pausa no se percibe como éxito
silencioso.

**Por qué esta prioridad**: cierra el tratamiento de A-47 en la modernización
(«estrategia de aviso en la UI») y hace usable el interruptor conservado por P11;
depende de que la pausa (US1) exista.

**Prueba independiente**: pausar desde el cliente nuevo y comprobar el aviso y la
deshabilitación de las acciones de mutación; reanudar y comprobar que desaparece
el aviso y las acciones vuelven a estar disponibles. Verificable con tests de UI
del cliente nuevo.

**Escenarios de aceptación**:

1. **Dado** que la cuenta conectada es el propietario (aunque no sea admin),
   **cuando** abre `/profile`, **entonces** ve la tarjeta "Emergency" con los
   controles de pausa/reanudación y puede ejecutarlos.
2. **Dado** que la cuenta conectada NO es el propietario, **cuando** abre la UI,
   **entonces** NO ve esos controles (aunque la cadena los revertiría).
3. **Dado** el mercado en pausa, **cuando** cualquier usuario navega a cualquier
   página del cliente nuevo —incluido el modo de solo lectura sin wallet—,
   **entonces** ve un aviso global de que el mercado está en pausa y TODAS las
   acciones de mutación aparecen deshabilitadas o advertidas; las lecturas siguen
   disponibles.
4. **Dado** el mercado reanudado, **cuando** el usuario recarga el estado,
   **entonces** el aviso desaparece y las acciones de mutación vuelven a estar
   disponibles.

---

### Casos límite

- ¿Mutación en pausa? → Se revierte (RN-50).
- ¿Lectura en pausa? → Prospera (RN-50).
- ¿Custodia en pausa? → No se mueve (c07).
- ¿Repetir tras reanudar una operación fallida en pausa? → Prospera (c07).
- ¿Destruir el contrato moderno? → No existe la operación; el balance queda en el
  contrato (P12).
- ¿Llamar a un contrato «muerto»? → No es alcanzable: no hay destrucción (P12;
  A-47 eliminada).
- ¿Pausar desde una cuenta que no es el propietario? → Se revierte en cadena y no
  se ofrecen controles en la UI (RN-50).
- ¿Qué pasa con el aviso de pausa si falla la lectura del estado? → Se trata como
  estado desconocido: no se afirma que el mercado esté operativo y las acciones
  de mutación quedan advertidas/deshabilitadas hasta confirmar el estado.

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: El sistema DEBE permitir al propietario pausar el mercado; en
  pausa, TODA mutación DEBE revertirse: registro de datasets, compra, entrega de
  claves, retiro y alta de administradores (RN-50; inversa FR-001).
- **FR-002**: En pausa, las LECTURAS DEBEN seguir vivas: las consultas de estado
  prosperan (RN-50; inversa FR-002).
- **FR-003**: En pausa, el dinero en custodia DEBE permanecer intacto: no se mueve
  (RN-50; inversa FR-003).
- **FR-004**: El sistema DEBE permitir al propietario reanudar el mercado; tras
  reanudar, las operaciones que fallaron durante la pausa DEBEN prosperar (RN-50;
  inversa FR-004).
- **FR-005**: Solo el propietario DEBE poder pausar y reanudar; desde otra cuenta
  ambas operaciones DEBEN revertirse (RN-50).
- **FR-006**: El contrato moderno NO DEBE exponer `destroy` ni `destroyAndSend`;
  ninguna operación DEBE poder destruir el contrato, transferir su balance total
  ni drenar las custodias (P12; A-34 CERRADA; inversa FR-005).
- **FR-007**: El estado post-destrucción de no-ops silenciosos (A-47) NO DEBE ser
  alcanzable: no existe ningún camino que deje el contrato sin código o donde las
  llamadas «prosperen» sin efecto (P12; A-47 eliminada).
- **FR-008**: El cliente nuevo DEBE mostrar el estado de pausa a todos los
  usuarios de forma **global** (aviso persistente en todas las páginas, también en
  modo de solo lectura sin wallet, leyendo `paused()` con proveedor público) y
  DEBE deshabilitar o advertir TODA acción de mutación mientras dure —publicar,
  comprar, entregar claves, retirar y alta/baja de roles—, manteniendo
  disponibles las lecturas (tratamiento de A-47; plan Fase 9).
- **FR-009**: El cliente nuevo DEBE ofrecer al propietario controles de
  pausa/reanudación en una tarjeta "Emergency" de `/profile`, mostrada según la
  **identidad de propietario** (`owner()`/`roles.owner`) con independencia del rol
  admin, y NO DEBE ofrecérselos a las demás cuentas (P11; RN-50).
- **FR-010**: Los tests de caracterización de pausa DEBEN preservarse; los 3 casos
  de destrucción de `c07-emergencia` DEBEN **sustituirse por pruebas de retirada**
  (la destrucción ya no existe y el balance/custodia permanecen), conservando el
  recuento de 8 casos y citando P12 (constitución, Principio II).

### Entidades clave

- **Interruptor de emergencia**: pausa total de mutaciones con lecturas vivas;
  reversible; conservado por decisión de negocio (P11).
- **Custodia congelada**: dinero retenido que no se mueve durante la pausa.
- **Propietario**: única cuenta con capacidad de pausar y reanudar.
- **Contrato no destructible**: contrato moderno sin capacidad de destrucción ni
  drenaje total; sin estado post-destrucción (P12).
- **Aviso de pausa**: información visible en el cliente nuevo sobre el estado de
  emergencia y sus efectos sobre las acciones de mutación (A-47).

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: El árbitro completo sigue en verde (235/235), con los 3 casos de
  destrucción de `c07` sustituidos por pruebas de retirada (recuento `c07` = 8) y
  citando P12; ningún otro test congelado cambia.
- **SC-002**: La semántica de pausa se conserva al 100 %: en pausa, todas las
  mutaciones revierten, las lecturas prosperan, la custodia no se mueve y
  reanudar repara el fallo aparente (RN-50).
- **SC-003**: El contrato moderno no expone `destroy`/`destroyAndSend` y ningún
  camino alcanzable transfiere el balance total ni deja el contrato sin código
  (P12; A-47 eliminada).
- **SC-004**: El cliente nuevo refleja el estado de pausa (aviso visible) y
  deshabilita o advierte las acciones de mutación mientras dura; solo el
  propietario ve los controles de pausa/reanudación.
- **SC-005**: No hay regresiones en los demás módulos: los cambios de contrato y de
  UI se limitan a S-09 y el legado intocable permanece intacto.

## Suposiciones

- La spec inversa `009-emergencia-ciclo-vida` (RN-50/RN-51) es el contrato de
  origen; P11 y P12 están ratificadas en el acta de 2026-11-18 (A-34).
- El «aviso de UI con el contrato en pausa» del plan Fase 9 se implementa como
  aviso de estado de emergencia y deshabilitación/advertencia de acciones de
  mutación, no como nueva regla de dinero (esas viven en S-03/S-04/S-05).
- El cliente legado y el contrato legado (`contracts/`, `installed_contracts/`) no
  se tocan; la retirada de la destrucción se aplica al contrato portado de
  `blockchain/` y al cliente nuevo.
- El mecanismo de lectura del rol de propietario y del estado de pausa ya se apoya
  en la cuenta conectada del cliente nuevo (patrón de S-01/S-04); no se introduce
  dependencia nueva (Principio IV).
- Cualquier modificación de `test/caracterizacion/contrato/c07-emergencia.test.js`
  se limita a los casos de destrucción y se justifica con P12 en el commit.
