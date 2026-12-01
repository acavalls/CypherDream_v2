# Especificación de la feature: Cobro, comisiones y cierre de deals

**Feature Branch**: `004-cobro-comisiones-deals`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Descripción de la feature: "Spec de ingeniería inversa S-04 (propuesta-particion-specs.md): documenta el comportamiento EXISTENTE de «cobro, comisiones y cierre de deals» del marketplace de datos biológicos. No es una feature nueva: es la especificación formal de lo que el sistema YA hace, para que sirva de contrato en la modernización."

**Naturaleza de esta spec**: ES UNA SPEC INVERSA. Todo requisito documenta comportamiento actual verificado. Ningún requisito expresa comportamiento deseado. La constitución v1.0.0 (Principio I) prohíbe cambiar el comportamiento descrito aquí.

**Alcance**: el cobro del dinero por el vendedor (dos puertas de retiro), el reparto 95/5 con comisión, el cierre irreversible de la deal, el retiro de comisiones del propietario, la autorización del comprador como puerta de cobro y la conversión del importe en el cliente.

**Fuera de alcance**: la compra y el pago (S-03), la entrega de claves y la recuperación (S-05), la frontera temporal como dominio (S-08).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — El vendedor cobra por dos puertas, con reloj estricto en la segunda (Prioridad: P1)

El vendedor puede retirar su dinero por dos caminos alternativos: si el comprador lo autoriza, cobra inmediatamente; si no, cobra al cumplirse el plazo desde su entrega. La comparación del plazo es ESTRICTA: en el segundo exacto del límite la retirada AÚN se rechaza; un segundo después, prospera.

**Por qué esta prioridad**: es la puerta de salida del dinero del sistema; la frontera estricta del segundo exacto es uno de los comportamientos congelados más delicados (un cobro «a tiempo» falla por un segundo).

**Prueba independiente**: retirar con autorización previa del comprador y comprobar el cobro inmediato; sin autorización, retirar en el segundo exacto del plazo (revertido) y un segundo después (prospera); verificable con c05-retiro (13 tests).

**Escenarios de aceptación**:

1. **Dado** una entrega realizada y el comprador que autoriza el cobro, **cuando** el vendedor retira, **entonces** el cobro prospera inmediatamente sin esperar plazo alguno (test c05-retiro, RN-29).
2. **Dado** una entrega realizada sin autorización del comprador, **cuando** el vendedor retira en el segundo exacto del límite (t+300), **entonces** la retirada se REVIERTE (test c05-retiro: 6099 y 6100 revierten, RN-29/RN-47).
3. **Dado** la misma situación un segundo después del límite (t+301), **cuando** el vendedor retira, **entonces** la retirada PROSPERA (test c05-retiro, RN-29/RN-47; frontera documentada también en S-08).

---

### Historia de usuario 2 — El reparto es 95/5 con división entera y wei huérfanos (Prioridad: P1)

Al cobrar el vendedor, el dinero se reparte con división entera por separado: el 95 % al vendedor y el 5 % a la comisión, calculados cada uno por su cuenta. El residuo de la división entera queda en el contrato como wei huérfanos que nadie reclama: con 99 wei, el vendedor recibe 94, la comisión acumula 4, y 1 wei queda huérfano.

**Por qué esta prioridad**: define la aritmética económica exacta del mercado; las fronteras 19/20/21 wei están congeladas y el residuo huérfano es un comportamiento tal cual.

**Prueba independiente**: cobrar deals con importes en las fronteras de la división entera (19, 20, 21 wei y 99 wei) y contabilizar el reparto exacto en wei del vendedor, la comisión acumulada y los wei huérfanos.

**Escenarios de aceptación**:

1. **Dado** una deal con 99 wei en custodia, **cuando** el vendedor cobra, **entonces** recibe 94 wei, la comisión acumula 4 wei y queda 1 wei huérfano en el contrato (test c05-retiro y 06-reparto, RN-30/A-10).
2. **Dado** deals con importes en las fronteras de la división entera (19, 20 y 21 wei), **cuando** el vendedor cobra, **entonces** el reparto vendedor/comisión/huérfanos coincide con los valores congelados de la frontera (test 06-reparto, RN-30/A-10).

---

### Historia de usuario 3 — Retirar cierra la deal para siempre (Prioridad: P2)

La retirada del vendedor cierra la operación de forma irreversible: la custodia pasa a cero, un reintento de retirada se revierte y la operación pasa al estado de «cerradas». En la vista de cerradas, el botón de descarga apunta a un enlace vacío.

**Por qué esta prioridad**: define el ciclo de vida final de la operación económica; el estado cerrado sin descarga funcional es un comportamiento tal cual visible al usuario.

**Prueba independiente**: retirar una deal y comprobar que la custodia queda a cero, que un segundo retiro se revierte y que la deal aparece como cerrada con el enlace de descarga vacío.

**Escenarios de aceptación**:

1. **Dado** una deal cobrada por el vendedor, **cuando** se consulta la custodia, **entonces** vale 0 (test c05-retiro, RN-32).
2. **Dado** una deal ya cobrada, **cuando** el vendedor intenta retirar de nuevo, **entonces** la operación se revierte: el cobro cierra la deal irreversiblemente (test c05-retiro, RN-32).
3. **Dado** una deal cerrada vista en la aplicación (Buyer.js / MyDeals.js), **cuando** el usuario usa el botón de descarga de la cerrada, **entonces** el enlace está vacío: no descarga nada (anomalía A-19).

---

### Historia de usuario 4 — Comisiones: solo el cobro del vendedor las genera (Prioridad: P2)

La comisión del mercado se genera ÚNICAMENTE en el cobro del vendedor. La recuperación del comprador devuelve el 100 % del dinero y no genera comisión alguna. El propietario retira el acumulador de comisiones de una sola pieza: la retirada lo transfiere y lo pone a 0; repetirla transfiere 0 y no se revierte. Los wei huérfanos no tienen dueño: nadie puede reclamarlos.

**Por qué esta prioridad**: delimita la única fuente de ingresos del propietario y el destino de los residuos; ambos comportamientos están congelados con saldos exactos.

**Prueba independiente**: recuperar una compra y comprobar que la comisión no aumenta; cobrar varias deals y retirar comisiones dos veces, comprobando la transferencia exacta, el reinicio a 0 y la segunda transferencia de 0.

**Escenarios de aceptación**:

1. **Dado** una recuperación de compra que prospera, **cuando** se consulta el acumulador de comisiones, **entonces** no ha aumentado: la recuperación devuelve el 100 % y no genera fees (test c06-recuperacion, RN-31; test c05-retiro, ownerWithdrawal exacto).
2. **Dado** comisiones acumuladas por cobros de vendedores, **cuando** el propietario ejecuta su retirada, **entonces** recibe el acumulador completo y este pasa a 0 (test c05-retiro, RN-33/A-10).
3. **Dado** el acumulador a 0 tras una retirada de comisiones, **cuando** el propietario repite la retirada, **entonces** la operación PROSPERA transfiriendo 0 (test c05-retiro, RN-33/A-10).
4. **Dado** wei huérfanos en el contrato tras varios cobros, **cuando** cualquier cuenta intenta reclamarlos, **entonces** no existe camino para ello: los huérfanos quedan sin dueño (test c05-retiro: exacto 3 wei huérfanos más la custodia de una deal rechazada, RN-33/A-10).

---

### Historia de usuario 5 — Visibilidad del dinero y autorización como puerta (Prioridad: P2)

El balance público del contrato devuelve su balance TOTAL (custodias incluidas), no las comisiones; las comisiones no tienen consulta pública. La autorización del comprador es una puerta de cobro inmediata, sin retractación e idempotente: reautorizar prospera. Y el retiro del vendedor escribe esa autorización del comprador por su cuenta.

**Por qué esta prioridad**: define qué puede saber cada actor del dinero y la interacción cruzada entre retiro y autorización; ambas rarezas están congeladas como anomalías.

**Prueba independiente**: consultar el balance del contrato con custodias abiertas y compararlo con las comisiones acumuladas; autorizar el cobro dos veces y comprobar que la segunda prospera; retirar el vendedor y comprobar que la marca de autorización del comprador queda escrita.

**Escenarios de aceptación**:

1. **Dado** el contrato con custodias abiertas y comisiones acumuladas, **cuando** se consulta su balance público, **entonces** devuelve el balance TOTAL (custodias incluidas), no las comisiones (test c05-retiro; anomalía A-44).
2. **Dado** el mismo contrato, **cuando** se busca una consulta pública del acumulador de comisiones, **entonces** no existe: las fees solo son observables por el efecto de la retirada del propietario (anomalía A-44; test c05-retiro).
3. **Dado** un comprador que ya autorizó el cobro, **cuando** autoriza de nuevo, **entonces** la operación PROSPERA: la autorización es idempotente (test c04-entrega/c05-retiro; anomalía A-46).
4. **Dado** una deal cuya retirada del vendedor prosperó, **cuando** se consulta la marca de autorización del comprador, **entonces** queda escrita como verdadera: el retiro del vendedor la escribe por su cuenta (Marketplace.sol:298; anomalía A-45).

---

### Historia de usuario 6 — La conversión del importe en el cliente (Prioridad: P3)

La aplicación convierte el importe en texto a unidades mínimas multiplicando por la potencia de la unidad en coma flotante ANTES de cualquier otra cosa. El resultado no es el valor nominal: «8.2» produce 8199999999999999000, «0.07» produce 70000000000000010 y «2.05» produce 2049999999999999700. Existen tres implementaciones de esta conversión (dos con librería de números grandes, la de la compra sin ella), autosconsistentes entre sí en los datos congelados.

**Por qué esta prioridad**: es la causa raíz de que el cliente envíe importes «casi exactos» (y por tanto de las devoluciones de sobrante de S-03); su comportamiento está congelado con 32 tests.

**Prueba independiente**: convertir los tres importes congelados en cada una de las tres implementaciones y comprobar que producen los mismos valores exactos.

**Escenarios de aceptación**:

1. **Dado** el importe «8.2» en la interfaz, **cuando** el cliente lo convierte a unidades mínimas, **entonces** produce 8199999999999999000 (test 01-conversion, RN-23/A-23).
2. **Dado** el importe «0.07» en la interfaz, **cuando** el cliente lo convierte, **entonces** produce 70000000000000010 (test 01-conversion, RN-23/A-23).
3. **Dado** el importe «2.05» en la interfaz, **cuando** el cliente lo convierte, **entonces** produce 2049999999999999700 (test 01-conversion, RN-23/A-23; dato de frontera citado en S-03).
4. **Dado** las tres implementaciones de conversión de la aplicación (formularios de publicación y mis-datasets con librería de números grandes; compra sin ella), **cuando** se comparan sobre los importes congelados, **entonces** son autosconsistentes: las tres producen los mismos valores (test 01-conversion, RN-23/A-23).

---

### Casos límite

- ¿Qué ocurre cuando el vendedor retira en el segundo exacto del plazo sin autorización? → La retirada se revierte: la comparación es estricta (RN-29/RN-47).
- ¿Qué ocurre cuando retira con autorización del comprador? → Cobra inmediatamente, sin plazo (RN-29).
- ¿Qué ocurre con 99 wei en custodia al cobrar? → 94 al vendedor, 4 a comisión, 1 huérfano (RN-30/A-10).
- ¿Qué ocurre cuando el propietario retira comisiones dos veces seguidas? → La primera transfiere el acumulador y lo pone a 0; la segunda prospera transfiriendo 0 (RN-33/A-10).
- ¿Qué ocurre cuando el comprador recupera su dinero? → Devolución del 100 %, cero comisión (RN-31).
- ¿Qué ocurre cuando se reautoriza un cobro ya autorizado? → Prospera: idempotente (A-46).
- ¿Qué ocurre cuando se reintenta el cobro de una deal ya cerrada? → Se revierte; la custodia quedó a 0 (RN-32).
- ¿Qué devuelve la consulta pública del balance del contrato con custodias abiertas? → El balance total, custodias incluidas; las fees no tienen consulta (A-44).

## Requisitos *(obligatorio)*

### Requisitos funcionales

Todos los requisitos describen el comportamiento ACTUAL del sistema, verificado con tests de caracterización en verde. Cada requisito cita su evidencia.

- **FR-001**: El sistema DEBE permitir al vendedor retirar su dinero por dos puertas en O: la autorización del comprador (cobro inmediato) o el cumplimiento del plazo desde su entrega (test c05-retiro, RN-29).
- **FR-002**: El sistema DEBE aplicar la comparación del plazo de forma ESTRICTA: en el segundo exacto del límite (t+300) la retirada se revierte; en t+301 prospera (test c05-retiro: 6099 y 6100 revierten, 6101 prospera; RN-29/RN-47; frontera también especificada en S-08).
- **FR-003**: El sistema DEBE repartir el cobro al 95 % vendedor y 5 % comisión con división entera calculada por separado para cada parte (test c05-retiro y 06-reparto, RN-30/A-10).
- **FR-004**: El sistema DEBE dejar el residuo de la división entera en el contrato como wei huérfanos que NADIE puede reclamar: 99 wei → 94 al vendedor, 4 de comisión, 1 huérfano (test c05-retiro y 06-reparto, RN-30/A-10; fronteras 19/20/21 congeladas).
- **FR-005**: El sistema DEBE generar comisión ÚNICAMENTE en el cobro del vendedor; la recuperación del comprador DEBE devolver el 100 % sin generar comisión (test c06-recuperacion, RN-31; test c05-retiro).
- **FR-006**: El sistema DEBE cerrar la deal irreversiblemente al cobrar: custodia a 0, reintento de retiro revertido y operación pasada al estado de «cerradas» (test c05-retiro, RN-32).
- **FR-007**: La vista de deals cerradas DEBE mostrar un botón de descarga con enlace vacío: no descarga nada (anomalía A-19; Buyer.js / MyDeals.js).
- **FR-008**: La retirada de comisiones del propietario DEBE transferir el acumulador completo y ponerlo a 0; repetirla DEBE prosperar transfiriendo 0 (test c05-retiro, RN-33/A-10).
- **FR-009**: La consulta pública del balance del contrato DEBE devolver el balance TOTAL (custodias incluidas), y NO las comisiones; las comisiones NO tienen consulta pública (test c05-retiro; anomalía A-44).
- **FR-010**: La retirada del vendedor DEBE escribir la marca de autorización del comprador como verdadera (Marketplace.sol:298; anomalía A-45).
- **FR-011**: La autorización del comprador DEBE ser idempotente: reautorizar prospera (test c04-entrega/c05-retiro; anomalía A-46; también citada en S-05).
- **FR-012**: El cliente DEBE convertir el importe multiplicando por la potencia de la unidad en coma flotante ANTES de nada, produciendo valores no nominales: «8.2» → 8199999999999999000, «0.07» → 70000000000000010, «2.05» → 2049999999999999700; las tres implementaciones existentes (dos con librería de números grandes, la de la compra sin ella) DEBE ser autosconsistentes en estos datos (test 01-conversion, 32 tests, RN-23/A-23).

### Anomalías especificadas tal cual

Esta spec congela en sus requisitos las siguientes anomalías del registro (specs/000-reconocimiento/registro-de-anomalias.md): A-10, A-19, A-23, A-33 (mitad de cobro; su otra mitad, la de la compra, vive en S-03), A-44, A-45 y A-46. Ninguna se corrige en esta fase (constitución, Principio III).

### Entidades clave

- **Puerta de cobro**: condición que habilita la retirada del vendedor: autorización del comprador O plazo cumplido desde su entrega (comparación estricta).
- **Reparto**: 95 % vendedor / 5 % comisión, división entera por separado, residuo huérfano sin dueño.
- **Comisión (fees)**: acumulador del propietario; solo crece con el cobro del vendedor; sin consulta pública; se retira de una pieza y a 0.
- **Deal cerrada**: operación liquidada irreversiblemente; custodia 0; visible en «cerradas» con descarga rota.
- **Autorización del comprador**: puerta de cobro inmediata; sin retractación; idempotente; escrita también por el retiro del vendedor.
- **Conversión del importe**: texto a unidades mínimas en coma flotante, con valores no nominales congelados; tres implementaciones autosconsistentes.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Los 32 tests de 01-conversion permanecen en verde sin modificación de código de producción.
- **SC-002**: Los 9 tests de 06-reparto permanecen en verde sin modificación de código de producción.
- **SC-003**: Los 13 tests de c05-retiro permanecen en verde sin modificación de código de producción.
- **SC-004**: Los saldos del golden master on-chain coinciden exactos wei a wei (incluidos los 3 wei huérfanos y la custodia de la deal rechazada) sin modificación de código de producción.
- **SC-005**: Ningún requisito de esta spec contradice un test de caracterización congelado: la suite completa sigue en 235/235.

## Suposiciones

- Esta es una spec INVERSA de reconocimiento: describe el sistema existente como contrato para la modernización; no pide construir nada nuevo.
- La suite de caracterización completa (235 tests) es la referencia de verdad del comportamiento; los números de tests citados corresponden a la ejecución de 2026-12-01.
- La frontera temporal del plazo (relojes, t+300/t+301) se especifica como dominio en S-08; aquí se cita como dato de frontera de la puerta de cobro.
- La autorización y su irreversibilidad como flujo de usuario se especifica en S-05; aquí se congela su efecto en el cobro (FR-010, FR-011).
- El material sensible del repositorio no se menciona ni se reproduce en esta spec ni en sus verificadores (regla de secretos de la constitución y AGENTS.md).
