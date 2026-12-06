# Especificación de la feature: Cobro, comisiones y cierre (modernizado)

**Feature Branch**: `016-cobro-comisiones-cierre`

**Created**: 2026-12-06

**Status**: Draft

**Input**: Fase 5 del plan de modernización
(`plan-de-modernizacion.md:66`): S-04 Cobro, comisiones y cierre,
aterrizando las decisiones **A-10** (reparto 95/5 con un solo truncado, sin
wei huérfanos), **A-23** (conversión ETH↔wei exacta por string), **A-44**
(getter público de fees) y **A-45** (el retiro del vendedor no debe escribir
la autorización del comprador). El dominio lo delimita la spec inversa
`specs/004-cobro-comisiones-deals/spec.md`, que es su contrato de origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el
comportamiento MODERNIZADO del cobro. Cada cambio respecto de lo congelado
cita la decisión de negocio que lo autoriza (constitución, Principio I). El
comportamiento que no cambia se preserva tal cual y sigue congelado por el
árbitro (A-46 idempotencia, cierre irreversible, dos puertas y frontera
temporal inclusiva de S-08).

**Alcance**: el cobro del dinero por el vendedor (dos puertas), el reparto
95/5 sin pérdida de wei, el cierre irreversible de la deal, el retiro de
comisiones por el propietario con getter público, la autorización del
comprador como puerta de cobro y la conversión exacta del importe en el
cliente moderno.

**Fuera de alcance**: la compra y el pago (S-03), la entrega de claves, el
rechazo y la recuperación como flujo (S-05; aquí solo se preservan sus
efectos en el cobro), la frontera temporal como dominio (S-08; aquí se
preserva el `>=` inclusivo ya fijado), la descarga real de datasets (S-05/
S-07) y el cliente legado `client/`, que no se toca (estrangulamiento).

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — El vendedor cobra por dos puertas, con frontera temporal inclusiva (Prioridad: P1)

El vendedor cobra por dos caminos alternativos: si el comprador autorizó el
cobro, cobra inmediatamente; si no, cobra al cumplirse el plazo desde su
entrega. La frontera ya quedó fijada como INCLUSIVA en S-08 (`>=`): en el
segundo exacto del límite la retirada PROSPERA.

**Por qué esta prioridad**: es la puerta de salida del dinero y una frontera
temporal delicada, ya modernizada en S-08; S-04 la preserva.

**Prueba independiente**: retirar con autorización previa del comprador
(cobro inmediato) y, sin autorización, retirar en el segundo exacto del plazo
(prospera) y un segundo antes (revierte); congelado en `c05-retiro` (RN-29).

**Escenarios de aceptación**:

1. **Dado** una entrega realizada y el comprador que autoriza el cobro,
   **cuando** el vendedor retira, **entonces** cobra inmediatamente sin
   esperar plazo (SIN CAMBIO; RN-29; `c05-retiro.test.js:170`).
2. **Dado** una entrega sin autorización, **cuando** el vendedor retira en
   el segundo exacto del límite, **entonces** la retirada PROSPERA (SIN
   CAMBIO desde S-08; RN-29/RN-47; `c05-retiro.test.js:128`).
3. **Dado** la misma situación un segundo antes del límite, **cuando** el
   vendedor retira, **entonces** revierte (SIN CAMBIO; RN-29;
   `c05-retiro.test.js:116`).

---

### Historia de usuario 2 — Reparto 95/5 con un solo truncado y sin wei huérfanos (Prioridad: P1)

Al cobrar el vendedor, el saldo en custodia se reparte al 95 % para el
vendedor y 5 % de comisión. El reparto se calcula con UN SOLO truncado, de
modo que el pago al vendedor y la comisión suman EXACTAMENTE el saldo
custodiado: no queda ningún wei huérfano en el contrato. El caso 99 wei deja
de producir un wei sin dueño.

**Por qué esta prioridad**: es la aritmética económica exacta del mercado y
la corrección de A-10; afecta a los importes congelados de `c05-retiro` y
`06-reparto` (fronteras 19/20/21/99 wei).

**Prueba independiente**: cobrar deals con importes en las fronteras de la
división entera (19, 20, 21 y 99 wei) y comprobar que vendedor + comisión
suman el saldo y que no queda wei huérfano.

**Escenarios de aceptación**:

1. **Dado** una deal con 99 wei en custodia, **cuando** el vendedor cobra,
   **entonces** el vendedor recibe 94 wei, la comisión acumula 5 wei y quedan
   0 wei huérfanos (CAMBIO; A-10; hoy 94 + 4 con 1 huérfano,
   `c05-retiro.test.js:206`).
2. **Dado** deals con importes 19, 20 y 21 wei, **cuando** el vendedor
   cobra, **entonces** el reparto es 18/1, 19/1 y 19/2 wei
   (vendedor/comisión) con 0 huérfanos (CAMBIO; A-10;
   `c05-retiro.test.js:216`, `:224`, `:232`; `06-reparto`).
3. **Dado** una deal con importe múltiplo de 20 wei (20, 100, 2 ETH),
   **cuando** el vendedor cobra, **entonces** el reparto es idéntico al
   actual (SIN CAMBIO; A-10 solo afecta a los residuos).

---

### Historia de usuario 3 — El propietario consulta y retira las comisiones (Prioridad: P2)

El propietario puede consultar públicamente el acumulador de comisiones
(`fees`) mediante un getter, y retirarlo de una pieza: la retirada transfiere
el acumulador completo y lo pone a 0; repetirla transfiere 0 y no revierte.
`getBalance()` deja de ser la única vía de lectura y se documenta que NO son
las comisiones (devuelve el balance total, custodias incluidas).

**Por qué esta prioridad**: hoy las fees no tienen getter (A-44) y cualquier
lector de `getBalance()` obtiene una cifra inflada; es la única fuente de
ingresos del propietario.

**Prueba independiente**: leer las fees acumuladas por el getter, retirarlas
y comprobar la transferencia exacta y el reinicio a 0; comprobar que
`getBalance()` (balance total) es mayor que las fees cuando hay custodias
abiertas.

**Escenarios de aceptación**:

1. **Dado** comisiones acumuladas por cobros de vendedores, **cuando** se
   consulta el getter de fees, **entonces** devuelve el acumulador exacto
   (CAMBIO; A-44).
2. **Dado** comisiones acumuladas, **cuando** el propietario retira,
   **entonces** recibe el acumulador completo y este pasa a 0 (SIN CAMBIO;
   RN-33; `c05-retiro.test.js:253`).
3. **Dado** el acumulador a 0, **cuando** el propietario repite la retirada,
   **entonces** prospera transfiriendo 0 (SIN CAMBIO; RN-33;
   `c05-retiro.test.js:277`).
4. **Dado** custodias abiertas, **cuando** se compara `getBalance()` con el
   getter de fees, **entonces** `getBalance()` es mayor: devuelve el total,
   no las fees (CAMBIO documentado; A-44).

---

### Historia de usuario 4 — Cierre irreversible y autorización no escrita por el vendedor (Prioridad: P2)

La retirada del vendedor cierra la deal de forma irreversible: la custodia
pasa a 0 y un reintento se revierte. El retiro del vendedor **no** debe
escribir la marca de autorización del comprador: esa marca solo la escribe el
propio comprador (`allowWithdrawal`). La autorización sigue siendo
idempotente y el cierre sigue siendo definitivo.

**Por qué esta prioridad**: corrige la escritura cruzada de estado de A-45 y
preserva el cierre irreversible (RN-32) y la idempotencia (A-46).

**Prueba independiente**: retirar con la puerta 2 (plazo, sin autorización) y
comprobar que la marca del comprador sigue sin escribir; repetir el retiro y
comprobar que revierte; reautorizar y comprobar que prospera.

**Escenarios de aceptación**:

1. **Dado** una deal retirada por el vendedor por la puerta 2 (sin
   autorización del comprador), **cuando** se consulta la marca de
   autorización del comprador, **entonces** sigue sin escribir (CAMBIO;
   A-45; hoy queda a `true`, `Marketplace.sol:386`).
2. **Dado** una deal cobrada por el vendedor, **cuando** intenta retirar de
   nuevo, **entonces** revierte y la custodia queda a 0 (SIN CAMBIO; RN-32;
   `c05-retiro.test.js:143`).
3. **Dado** un comprador que ya autorizó, **cuando** autoriza otra vez,
   **entonces** prospera: la autorización es idempotente (SIN CAMBIO; A-46;
   `c04-entrega.test.js:198`).
4. **Dado** el retiro del vendedor con autorización previa (puerta 1),
   **cuando** se consulta la marca, **entonces** está escrita por el
   comprador, no por el vendedor (SIN CAMBIO en el valor observable de la
   puerta 1; `c04-entrega.test.js:198`).

---

### Historia de usuario 5 — Visibilidad del dinero (Prioridad: P2)

El balance público del contrato sigue devolviendo su balance TOTAL
(custodias incluidas), y ahora existe además un getter de fees que devuelve
solo las comisiones acumuladas. La distinción queda explícita para el
cliente y para cualquier lector.

**Por qué esta prioridad**: elimina la semántica engañosa del `getBalance()`
como «fees» (A-44) sin romper a los lectores existentes.

**Prueba independiente**: con custodias abiertas y fees acumuladas,
comprobar que `getBalance()` = total y `getFees()` = fees, y que suman de
forma coherente (total = custodias + fees, sin huérfanos tras A-10).

**Escenarios de aceptación**:

1. **Dado** el contrato con custodias y fees, **cuando** se lee
   `getBalance()`, **entonces** devuelve el total (custodias + fees) (SIN
   CAMBIO; A-44).
2. **Dado** el mismo estado, **cuando** se lee `getFees()`, **entonces**
   devuelve solo las fees (CAMBIO; A-44).
3. **Dado** el reparto sin huérfanos (A-10), **cuando** se suma custodia
   pendiente + fees, **entonces** cuadra con `getBalance()` (CAMBIO; A-10/
   A-44).

---

### Historia de usuario 6 — Conversión exacta del importe en el cliente moderno (Prioridad: P3)

El cliente moderno convierte el importe ETH↔wei por string con aritmética
entera exacta (`parseUnits`/`formatUnits`), tanto al publicar como al
comprar; nunca multiplica en coma flotante. La compra consume el
`price_wei` entero del índice (ya en S-02/S-03). El legado conserva su
conversión congelada (32 tests de `01-conversion`) porque no se toca.

**Por qué esta prioridad**: A-23 es la causa raíz de importes «casi
exactos»; en el cliente nuevo ya se resuelve con conversión exacta.

**Prueba independiente**: convertir `8.2`, `0.07` y `2.05` ETH y comprobar
que producen exactamente su valor decimal (no los valores desviados del
legado); congelado en `client-v2/src/lib/price.test.ts`.

**Escenarios de aceptación**:

1. **Dado** el importe «8.2» ETH, **cuando** el cliente moderno lo convierte,
   **entonces** produce exactamente `8200000000000000000` wei (CAMBIO; A-23;
   hoy el legado produce `8199999999999999000`).
2. **Dado** «0.07» ETH, **cuando** se convierte, **entonces** produce
   `70000000000000000` wei (CAMBIO; A-23; hoy el legado produce
   `70000000000000010`).
3. **Dado** el wei `2049999999999999700`, **cuando** se muestra, **entonces**
   se muestra el decimal correspondiente sin pérdida (SIN CAMBIO de formato;
   `price.ts`).

---

### Casos límite

- ¿Qué ocurre con 99 wei al cobrar? → 94 al vendedor + 5 de comisión = 99; 0
  huérfanos (CAMBIO; A-10).
- ¿Qué ocurre al retirar en el segundo exacto del plazo sin autorización? →
  Prospera: frontera inclusiva ya fijada en S-08 (RN-29/RN-47).
- ¿Qué ocurre al repetir el retiro del vendedor? → Revierte; custodia 0
  (RN-32).
- ¿Qué ocurre al reautorizar el comprador? → Prospera: idempotente (A-46).
- ¿Qué ocurre al retirar el vendedor sin autorización? → La marca del
  comprador NO se escribe (CAMBIO; A-45).
- ¿Qué devuelve `getBalance()` con custodias abiertas? → El total, no las
  fees (A-44); `getFees()` devuelve las fees (CAMBIO; A-44).
- ¿Qué ocurre con «8.2» ETH en el cliente moderno? → 8200000000000000000 wei
  exactos (CAMBIO; A-23).

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: El sistema DEBE permitir al vendedor cobrar por dos puertas: la
  autorización del comprador (cobro inmediato) o el plazo cumplido desde su
  entrega (SIN CAMBIO; RN-29; `c05-retiro.test.js`).
- **FR-002**: La comparación del plazo DEBE seguir siendo INCLUSIVA (`>=`),
  ya fijada en S-08: en el segundo exacto del límite prospera (SIN CAMBIO;
  RN-29/RN-47; `c05-retiro.test.js:116`–`:141`).
- **FR-003**: El reparto DEBE calcularse con UN SOLO truncado: el vendedor
  recibe `⌊saldo·95/100⌋` (igual que hoy) y la comisión recibe
  `saldo − vendedor`, de modo que ambos suman EXACTAMENTE el saldo en
  custodia y no queda ningún wei huérfano (CAMBIO; A-10; decisión
  2026-12-06: la comisión absorbe el redondeo).
- **FR-004**: El sistema DEBE exponer un getter público de las fees
  acumuladas; `getBalance()` DEBE seguir devolviendo el balance total
  (custodias incluidas) y documentarse que NO son las fees (CAMBIO; A-44).
- **FR-005**: El retiro del vendedor DEBE continuar cerrando la deal
  irreversiblemente: custodia a 0 y reintento revertido (SIN CAMBIO; RN-32;
  `c05-retiro.test.js:143`).
- **FR-006**: El retiro del vendedor NO DEBE escribir la marca de
  autorización del comprador; esa marca solo la escribe `allowWithdrawal`
  del comprador (CAMBIO; A-45; `Marketplace.sol:386`).
- **FR-007**: La autorización del comprador DEBE seguir siendo idempotente:
  reautorizar prospera (SIN CAMBIO; A-46; `c04-entrega.test.js:198`).
- **FR-008**: El retiro de comisiones del propietario DEBE transferir el
  acumulador completo y ponerlo a 0; repetirlo DEBE prosperar transfiriendo 0
  (SIN CAMBIO; RN-33; `c05-retiro.test.js:253`, `:277`).
- **FR-009**: La recuperación del comprador DEBE seguir devolviendo el 100 %
  y no generar comisión (SIN CAMBIO; RN-31; `c06-recuperacion.test.js`).
- **FR-010**: El cliente moderno DEBE convertir ETH↔wei por string con
  aritmética entera exacta (al publicar y al comprar) y NO DEBE usar coma
  flotante (CAMBIO; A-23; `client-v2/src/lib/price.ts`).
- **FR-011**: El cliente moderno DEBE permitir al vendedor cobrar (dos
  puertas) y al propietario retirar y consultar las fees, reflejando el
  estado de las deals (pendiente/cerrada/rechazada) (CAMBIO de cliente).
- **FR-012**: El legado `client/` NO DEBE tocarse: sus 32 tests de
  `01-conversion` y los 9 de `06-reparto` que replican su aritmética se
  preservan; los que replican el reparto del CONTRATO se actualizan con A-10.

### Impacto en el árbitro (tests congelados)

- **`06-reparto-95-5.test.js` (9 tests)**: replican la aritmética 95/5 del
  contrato; CAMBIAN los valores esperados de las fronteras 19/20/21/99 wei
  (y 0/1) al eliminar los huérfanos, citando **A-10**. Las fronteras
  múltiplas de 20 wei no cambian.
- **`c05-retiro.test.js`**: CAMBIAN los tests RN-30/A-10
  (`:206`, `:216`, `:224`, `:232`) y el de RN-33 (`:253`–`:275`) por el
  reparto sin huérfanos, citando **A-10**; los tests de las dos puertas
  (RN-29), cierre (RN-32) y recuperación (RN-31) se preservan. La marca del
  comprador tras retiro por puerta 2 pasa a `false` (**A-45**), si algún test
  la observa.
- **Master on-chain** (`master-contrato.json`): las cantidades son múltiplos
  exactos (2 ETH y 1 ETH), así que los importes económicos NO cambian, pero
  el `gasUsed` de despliegue y de retiro varía (nuevo getter y aritmética);
  se regenera citando **A-10/A-44/A-45**.
- **`01-conversion-eth-wei.test.js`**: NO cambia (congela el legado, que no
  se toca). La conversión exacta del cliente moderno se cubre en
  `client-v2/src/lib/price.test.ts` y en los tests nuevos de S-04.
- **Propiedad del resto de la suite**: los 235 tests deben quedar en verde;
  cualquier `CONGELA` en rojo fuera de los cambios citados obliga a revertir
  (constitución, Principio II).

### Entidades clave

- **Puerta de cobro**: autorización del comprador O plazo cumplido
  (comparación inclusiva); habilita el retiro del vendedor.
- **Reparto**: 95/5 con un solo truncado; vendedor + comisión = saldo; sin
  wei huérfanos.
- **Comisión (fees)**: acumulador del propietario; getter público; solo
  crece con el cobro del vendedor; se retira de una pieza y a 0.
- **Deal cerrada**: operación liquidada irreversiblemente; custodia 0;
  reintento revertido.
- **Marca de autorización**: la escribe solo el comprador; idempotente; el
  retiro del vendedor NO la escribe.
- **Conversión exacta**: ETH↔wei por string con aritmética entera en el
  cliente moderno.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: La suite de caracterización sigue en **235/235 en verde**, con
  los cambios citados de A-10 en `06-reparto` y `c05-retiro` y el master
  regenerado; ningún otro `CONGELA` cambia.
- **SC-002**: El reparto de las fronteras 19/20/21/99 wei deja 0 wei
  huérfanos (vendedor + comisión = saldo exacto).
- **SC-003**: Existe un getter público de fees y `getBalance()` sigue
  devolviendo el total; con custodias abiertas, `getBalance()` > `getFees()`.
- **SC-004**: Tras un retiro del vendedor por la puerta 2, la marca de
  autorización del comprador sigue sin escribir; el cierre y la idempotencia
  se preservan.
- **SC-005**: El cliente moderno convierte «8.2», «0.07» y «2.05» ETH a sus
  valores decimales exactos, sin coma flotante.

## Suposiciones

- Esta es una spec de DESTINO: moderniza el dominio descrito por la spec
  inversa 004; el comportamiento congelado sigue siendo el contrato de
  origen salvo lo autorizado por A-10/A-23/A-44/A-45.
- La frontera temporal inclusiva ya está modernizada en S-08; aquí se
  preserva.
- La recuperación del comprador (S-05) se cita solo como efecto en el cobro
  (100 % sin comisión); su flujo completo es S-05.
- La conversión exacta del cliente moderno ya se usa desde S-02/S-03; S-04 la
  verifica y la cubre con tests, sin reescribir el camino de compra.
- El getter de fees se añadirá con nombre nuevo y se conservará
  `getBalance()` para no romper lectores existentes; el nombre concreto se
  decide en el plan técnico.
- El material sensible del repositorio no se menciona ni se reproduce.
