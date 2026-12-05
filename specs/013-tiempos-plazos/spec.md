# Especificación de la feature: Tiempos y plazos (modernizado)

**Feature Branch**: `013-tiempos-plazos`

**Created**: 2026-12-05

**Status**: Draft

**Input**: Fase 2 del plan de modernización (`plan-de-modernizacion.md:63`):
S-08 Tiempos y plazos, aterrizando las decisiones **P1/P1b** (plazo de
negocio de 5 DÍAS en AMBOS relojes) y **P11** (frontera INCLUSIVA «5 días o
más»), y la corrección de la cuenta atrás del cliente (**A-16**, absorbida
por S-08 según `plan-de-modernizacion.md:134`). El dominio lo delimita la
spec inversa `specs/008-tiempos-plazos/spec.md`, que es su contrato de
origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el
comportamiento MODERNIZADO del dominio. Cada cambio de comportamiento
respecto de lo congelado cita la decisión de negocio que lo autoriza
(constitución, Principio I). El comportamiento que no cambia se preserva
tal cual y sigue congelado por el árbitro.

**Alcance**: la medida del tiempo on-chain, el periodo de espera de la
custodia (ambos relojes), la frontera temporal de cobro y recuperación, y
la cuenta atrás del cliente nuevo.

**Fuera de alcance**: lo que hace cada reloj al vencer (puertas de cobro de
S-04 y recuperación de S-05), la política de disputas (S-05), el catálogo
(S-02), el dataset físico (S-07) y la infraestructura (S-10). El cliente
legado `client/` NO se toca (strangler; su red congelada 04 permanece
intacta). No se introduce lógica de calendario (A-48).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — El plazo de negocio de 5 días rige AMBOS relojes (Prioridad: P1)

Entregada la clave por el vendedor, el vendedor puede cobrar sin
autorización una vez transcurrido el plazo; pagado el precio, el comprador
puede recuperar si no ha recibido la clave. Hoy el contrato fija 5 MINUTOS
(`withdrawalWaitPeriod`, `blockchain/contracts/Marketplace.sol:71`); el
negocio ratificó un plazo de **5 DÍAS** para los dos relojes (P1/P1b, acta
2026-11-18, RG).

**Prueba independiente**: desplegar el contrato, comprobar que el periodo
consultado es de 5 días (432 000 s) y que ambos relojes lo respetan:
retirada del vendedor sin autorización y recuperación del comprador
prosperan solo a partir del plazo.

**Escenarios de aceptación**:

1. **Dado** el contrato desplegado, **cuando** se consulta el periodo de
   espera, **entonces** devuelve 432 000 segundos / 5 días (CAMBIO
   autorizado por P1/P1b; hoy `getWithdrawalPeriod` devuelve 300,
   `Marketplace.sol:596`).
2. **Dado** una entrega y su reloj de vendedor, **cuando** el vendedor
   retira sin autorización un segundo antes del plazo, **entonces** la
   retirada REVIERTE; **cuando** retira alcanzado el plazo, **entonces**
   prospera (RN-29/RN-47 preservadas, con el nuevo plazo; P1/P1b).
3. **Dado** una compra y su reloj de comprador, **cuando** el comprador
   recupera un segundo antes del plazo, **entonces** la recuperación
   REVIERTE; **cuando** recupera alcanzado el plazo, **entonces** prospera
   (RN-34/RN-47 preservadas, con el nuevo plazo; P1/P1b).

### Historia de usuario 2 — La frontera de ambos relojes es INCLUSIVA (Prioridad: P1)

En el segundo EXACTO del vencimiento la acción ya se permite («5 días o
más»): hoy el contrato compara de forma ESTRICTA (`>`), de modo que en
`t + plazo` aún revierte (`Marketplace.sol:352, 373`). P11 (acta
2026-11-18, RG) ordena la frontera inclusiva.

**Prueba independiente**: retirar y recuperar en el segundo exacto del
límite y en el anterior, comprobando que el exacto PROSPERA y el anterior
REVIERTE.

**Escenarios de aceptación**:

1. **Dado** el reloj del vendedor en el segundo exacto del límite
   (`t + 432 000`), **cuando** retira sin autorización, **entonces** la
   retirada PROSPERA (CAMBIO autorizado por P11; sustituye la frontera
   estricta congelada en `c05-retiro`).
2. **Dado** el reloj del vendedor un segundo antes del límite
   (`t + 431 999`), **cuando** retira sin autorización, **entonces** la
   retirada REVIERTE (P11; el resto de la regla RN-47 se conserva).
3. **Dado** el reloj del comprador en el segundo exacto del límite
   (`t + 432 000`), **cuando** recupera, **entonces** la recuperación
   PROSPERA (CAMBIO autorizado por P11; sustituye la frontera estricta
   congelada en `c06-recuperacion`).
4. **Dado** el reloj del comprador un segundo antes del límite
   (`t + 431 999`), **cuando** recupera, **entonces** la recuperación
   REVIERTE (P11; resto de RN-34/RN-47 sin cambio).

### Historia de usuario 3 — Cuenta atrás correcta en el cliente nuevo (Prioridad: P2)

El cliente nuevo muestra la cuenta atrás de la custodia con el plazo de 5
días, AVANZANDO en vivo, y trata la custodia inexistente como un estado
vacío explícito en lugar del negativo gigante (A-16, tratamiento
registrado «corregir en modernización: temporizador vivo y manejo de
vacío», `registro-de-anomalias.md`; absorbido por S-08 según
`plan-de-modernizacion.md:134`). El comportamiento del cliente legado
(cuenta atrás congelada que no avanza y negativo gigante) queda intacto y
congelado por la batería 04.

**Prueba independiente**: abrir la vista de una custodia activa y
comprobar que el número decrece con el tiempo; abrir una operación sin
custodia y comprobar que no aparece un número negativo.

**Escenarios de aceptación**:

1. **Dado** una custodia activa, **cuando** se muestra la cuenta atrás,
   **entonces** parte del periodo de 5 días leído del contrato (CAMBIO
   autorizado por P1/P1b + A-16; hoy el legado usa 300 s).
2. **Dado** la vista de cuenta atrás abierta, **cuando** pasa el tiempo,
   **entonces** el número mostrado AVANZA (CAMBIO autorizado por A-16:
   «temporizador vivo»; sustituye RN-45 solo en el cliente NUEVO).
3. **Dado** una operación sin custodia (checkpoint 0), **cuando** se
   calcula la cuenta atrás, **entonces** se muestra un estado vacío o
   aviso, nunca un número de minutos negativo enorme (CAMBIO autorizado
   por A-16: «manejo de vacío»; sustituye RN-46 en el cliente NUEVO).

### Casos límite

- ¿Acción justo en `t + 432 000`? → Prospera: frontera inclusiva (P11).
- ¿Acción en `t + 431 999`? → Revierte (P11).
- ¿Vendedor retira con la autorización del comprador (puerta 1)? →
  Prospera sin esperar el plazo (RN-29, SIN CAMBIO; `Marketplace.sol:352`).
- ¿Comprador recupera tras haber recibido la clave? → Revierte (RN-34,
  SIN CAMBIO; `Marketplace.sol:373`).
- ¿Deal rechazada? → El vendedor no cobra ni pasado el plazo (RN-37, SIN
  CAMBIO).
- ¿Custodia inexistente en el cliente nuevo? → Estado vacío, sin negativo
  gigante (A-16).
- ¿Fin de mes, bisiestos o zonas horarias? → No aplica: no hay lógica de
  calendario; el plazo es aritmética de 432 000 segundos (A-48, SIN
  CAMBIO).

## Requisitos *(obligatorio)*

Todos los requisitos describen el comportamiento DESTINO. Cada cambio
respecto de lo congelado cita su decisión autorizante; lo no citado se
preserva del comportamiento congelado.

### Requisitos funcionales

- **FR-001**: El sistema DEBE usar un periodo de espera de **5 días
  (432 000 segundos)** para AMBOS relojes (CAMBIO; P1/P1b, acta
  2026-11-18, RG; hoy 5 minutos, `Marketplace.sol:71`).
- **FR-002**: El sistema DEBE exponer el periodo de 5 días al consultarlo
  (CAMBIO; P1/P1b; hoy `getWithdrawalPeriod` devuelve 300,
  `Marketplace.sol:596`).
- **FR-003**: El sistema DEBE aplicar una frontera INCLUSIVA en ambos
  relojes: en `t + 432 000` la acción prospera y en `t + 431 999`
  revierte (CAMBIO; P11, acta 2026-11-18, RG; sustituye el `>` estricto de
  `Marketplace.sol:352, 373`; los tests de frontera de `c05-retiro` y
  `c06-recuperacion` cambian con P1/P11 citadas).
- **FR-004**: El sistema DEBE mantener la puerta 1: la autorización del
  comprador permite al vendedor retirar sin esperar el plazo (SIN CAMBIO;
  RN-29, `Marketplace.sol:352`).
- **FR-005**: El sistema DEBE mantener que una deal rechazada no permite al
  vendedor cobrar ni pasado el plazo (SIN CAMBIO; RN-37).
- **FR-006**: El sistema DEBE mantener que el comprador no recupera si la
  clave fue entregada (SIN CAMBIO; RN-34, `Marketplace.sol:373`).
- **FR-007**: El sistema DEBE seguir midiendo el tiempo como el instante
  del bloque (SIN CAMBIO; `getTime`, `Marketplace.sol:599`; test
  `c01-roles`).
- **FR-008**: El sistema NO DEBE introducir lógica de calendario: el plazo
  es aritmética fija de segundos (SIN CAMBIO; A-48).
- **FR-009**: La aplicación DEBE mostrar la cuenta atrás del cliente nuevo
  con el periodo de 5 días leído del contrato (CAMBIO; P1/P1b + A-16).
- **FR-010**: La aplicación DEBE actualizar la cuenta atrás del cliente
  nuevo de forma viva mientras la vista está abierta (CAMBIO; A-16,
  tratamiento «temporizador vivo», `registro-de-anomalias.md`).
- **FR-011**: La aplicación DEBE tratar la custodia inexistente (checkpoint
  0) como estado vacío o aviso, sin mostrar el negativo gigante (CAMBIO;
  A-16, tratamiento «manejo de vacío»).
- **FR-012**: El cliente legado `client/` y su test congelado
  `04-cuenta-atras` DEBEN permanecer intactos (SIN CAMBIO; estrangulamiento,
  Principio III).

### Impacto en el árbitro (tests congelados)

- **CAMBIAN citando P1/P11 en el commit**:
  - `c01-roles.test.js`: `getWithdrawalPeriod` de 300 a 432 000.
  - `c05-retiro.test.js`: fronteras del reloj del vendedor re-basadas de
    `t + 300` a `t + 432 000` y de estricta a inclusiva (6099/6100/6101 y
    demás escenarios con el periodo).
  - `c06-recuperacion.test.js`: fronteras del reloj del comprador
    re-basadas de `t + 300` a `t + 432 000` y de estricta a inclusiva
    (7300/7301, 7500/7501 y demás escenarios con el periodo).
  - `master-contrato/`: escenario y master on-chain REGENERADOS si el
    flujo fija timestamps alrededor del plazo (la rama de recuperación usa
    `t + 301`), con la autorización P1/P11 citada.
- **SIN CAMBIO y permanecen en verde**: `04-cuenta-atras` (congela el
  cliente LEGADO, que no se toca), `c01` en `getTime` y roles, `07`, `08`,
  y `c02-c04`/`c07` en sus áreas ajenas a los plazos.
- La batería completa DEBE quedar **235/235** en verde tras la fase (con
  las modificaciones citadas).

### Entidades clave

- **Instante del bloque**: la única medida de tiempo on-chain; base de
  toda la aritmética de plazos.
- **Periodo de custodia**: constante de negocio de 5 días (432 000 s)
  aplicada a los dos relojes.
- **Frontera inclusiva**: comparación que permite la acción en el segundo
  exacto del vencimiento.
- **Checkpoint**: instante de inicio del reloj (entrega para el vendedor,
  pago para el comprador); `0` cuando la custodia no existe.
- **Cuenta atrás**: representación viva del tiempo restante en el cliente
  nuevo, con estado vacío para custodia inexistente.

## Criterios de éxito *(obligatorio)*

- **SC-001**: La batería de caracterización completa está 235/235 en
  verde tras la fase, con las modificaciones de tests citando P1/P11 en el
  commit que las ejecute.
- **SC-002**: Ningún fichero del legado (`client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `server.js`, `build/`) cambia en
  la fase (verificable con `git diff main...HEAD` sobre esas rutas, vacío).
- **SC-003**: En la cadena local, con el contrato modernizado, el vendedor
  cobra y el comprador recupera en `t + 432 000` (inclusivo) y no en
  `t + 431 999`.
- **SC-004**: El cliente nuevo muestra la cuenta atrás de 5 días que
  avanza en vivo y un estado vacío ante custodia inexistente, sin
  negativos gigantes.
- **SC-005**: Los tests propios del cliente nuevo (Vitest) cubren la
  cuenta atrás viva y el manejo de vacío, en verde.

## Suposiciones

- **5 días = 432 000 segundos exactos**, sin calendario (A-48): no hay fin
  de mes, bisiestos ni zonas horarias que tratar.
- El destino es un DESPLIEGUE NUEVO (estrategia dos fases, decisión §2 del
  stack): no hay estado heredado con plazos de 300 s que migrar.
- P1/P1b y P11 están RATIFICADAS (acta 2026-11-18, RG) y su aplicación no
  requiere nueva ratificación; los detalles de diseño (constante exacta,
  operador de comparación) se fijan en el plan técnico de la fase.
- La corrección de la cuenta atrás (A-16) está autorizada por el
  tratamiento registrado «corregir en modernización (temporizador vivo y
  manejo de vacío)» y queda absorbida por S-08
  (`plan-de-modernizacion.md:134`).
- El cliente legado no consumirá el contrato modernizado (su ABI y su
  comportamiento temporal quedan congelados contra el artefacto histórico
  hasta el corte de la Fase 10).
- El material sensible no se menciona ni se reproduce (regla de secretos).
