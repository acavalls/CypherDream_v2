# Acta de cierre de pendientes — Reconocimiento (000)

> Fecha: 2026-12-01. Participantes: negocio (DIR) y agente (consultor).
> Propósito: dejar VACÍA la lista PENDIENTE del registro de anomalías,
> precondición declarada para la partición del sistema en specs formales
> (`propuesta-particion-specs.md`).
>
> Método: las nueve cuestiones abiertas (4 de la agenda + 5 de la ronda
> anterior) se plantearon juntas; el negocio respondió textualmente y
> DELEGÓ expresamente en el agente tres de ellas («decídelo tú»). Las
> respuestas se registran verbatim; las decisiones delegadas quedan
> marcadas como tales y son revisables por el negocio en cualquier
> momento sin costo (basta contraorden documentada).

---

## 1. Cuestiones de la agenda (respuestas verbatim del negocio)

**1. A-24 — MyERC721 / tokenización** (acta 2026-11-18 P19)
- Respuesta: «No lo sé. Igual a día de hoy no tiene ni sentido lo del
  MyERC721.»
- CIERRE: la tokenización MyERC721 NO está en la hoja de ruta. El
  comentario de Forms.js:180 queda como rastro histórico sin objeto; se
  documenta tal cual. La tokenización queda fuera del alcance de la
  modernización salvo decisión futura expresa.

**2. A-35 — Red de destino** (P20)
- Respuesta: «No lo sé. ¿Qué deberíamos hacer? Lo primero sería usar una
  blockchain sin dinero real y una vez validado usar la mainnet.»
- CIERRE con estrategia acordada: camino a producción en DOS FASES —
  (a) red de prueba sin dinero real, (b) mainnet una vez validado. La red
  concreta de la fase (a) queda como decisión de diseño de modernización
  (no bloquea ninguna spec).

**3. A-37 — Responsables de las advertencias «no tocar»** (P21)
- Respuesta: «Decídelo tú.»
- DECISIÓN DELEGADA, tomada por el agente: el responsable operativo de
  TODAS las advertencias «no tocar» es el TITULAR DEL REPOSITORIO (el
  negocio). Ninguna modificación de los ficheros marcados procede sin su
  aprobación explícita, registrada en acta o en el mensaje del commit que
  la porte. Criterio: con un proyecto sin autoría atribuible (A-38) no
  hay reparto posible entre responsables históricos; un responsable único
  y nombrable es la única asignación verificable.

**4. A-38 (mitad humana) — Equipo original** (P22b)
- Respuesta: «Yo. No pongas nombre.»
- CIERRE: el equipo original se identifica con el titular actual del
  proyecto; en la documentación viva no se registra nombre (coherente con
  la práctica sin autoría del proyecto, memoria-historica 5.1).

## 2. Preguntas de la ronda anterior (respuestas verbatim del negocio)

**5. Estado del índice Firebase** (acta 2026-11-18, 6.2 pregunta 7)
- Respuesta: «Vamos a cambiar de base de datos en el futuro. Firebase ya
  no lo tenemos.»
- CIERRE: el índice Firebase está EXTINTO (no existe como servicio en
  uso). Las specs documentan su comportamiento histórico como contrato de
  reemplazo (axios-orders.js, lecturas y escrituras); la elección de la
  base de datos nueva es decisión de diseño de modernización (absorbe la
  P5 aplazada, que ahora es OBLIGATORIA: no hay índice vigente que
  mantener).

**6. Clúster IPFS de pruebas** (6.2 pregunta 8)
- Respuesta: «Era local. Lo mismo, ya no lo tenemos.»
- CIERRE: el clúster de pruebas ya no existe. El almacenamiento actual
  (nodo local 5001 + clúster 9094 + server.js pin) se documenta como
  comportamiento histórico; la infraestructura de almacenamiento de la
  modernización se diseñará desde cero.

**7. Rotación de credenciales** (P3/6.2 pregunta 11)
- Respuesta: «No sé, ¿a qué te refieres? Responde tú.»
- DECISIÓN DELEGADA, tomada por el agente: ROTACIÓN TOTAL EN EL CORTE de
  modernización. Todo el material secreto del estado actual (secret.js,
  claves de Infura publicadas en truffle.js, y las credenciales de
  Firebase e IPFS ya extintas) se considera comprometido y se retira; el
  sistema nuevo arranca con credenciales generadas de novo y fuera del
  repositorio; el material antiguo no se reutiliza jamás. Criterio: no
  hay operativa en producción (acta 2026-11-18 P3) ni servicios vivos que
  proteger, así que la rotación no tiene coste de coordinación y el corte
  de modernización es el momento natural. Esto CIERRA el aplazamiento de
  A-05 con condición explícita.

**8. Apelación humana del sistema de validación de disputas** (6.2
pregunta 9)
- Respuesta: «No decidido. Debería ser soporte. Que tampoco tenemos a día
  de hoy. O un agente de IA.»
- CIERRE: queda ABIERTA para el diseño del sistema de validación en
  modernización, con DOS candidatas registradas: un rol humano de
  soporte (que hoy no existe) o un agente de IA. No hay apelación posible
  hoy porque no hay sistema de disputas operativo. No bloquea specs: el
  comportamiento actual (sin disputas) es lo que se documenta.

**9. Punto de la prohibición admin-vendedor** (P24/6.2 pregunta 10)
- Respuesta: «No lo sé. Responde tú.»
- DECISIÓN DELEGADA, tomada por el agente: la prohibición se impone en la
  CONCESIÓN (on-chain): `addDataOwnerStatus` revierte si la dirección
  objetivo es admin, y `addAdmin` revierte si es vendedor. La solicitud
  recibe además validación de UI como feedback temprano, sin valor de
  garantía. Criterio: el contrato es el punto de cumplimiento de la regla
  P24 («un admin nunca puede ser vendedor»); bloquear solo la solicitud
  dejaría la ventana abierta a quien pida ser vendedor y devenga admin
  antes de la concesión (o viceversa). Es decisión de DISEÑO de
  modernización; el comportamiento actual (sin prohibición) se documenta
  tal cual en las specs.

## 3. Ratificación de las anomalías A-42 a A-48

Las siete anomalías registradas durante la caracterización
(A-42, A-43, A-44, A-45, A-46, A-47, A-48) fueron presentadas al negocio
en esta misma conversación con su clasificación y tratamiento. El negocio
no objetó ninguna; quedan RATIFICADAS tal como están registradas.

## 4. Estado resultante

- La lista PENDIENTE del registro de anomalías queda **VACÍA** a
  2026-12-01.
- Quedan como decisiones de DISEÑO de modernización (no pendientes de
  negocio, no bloquean specs): red concreta de la fase de pruebas (A-35),
  elección de la base de datos índice (P5, ahora obligatoria), diseño del
  sistema de validación y su apelación, infraestructura de almacenamiento
  IPFS.
- Quedan como tareas técnicas no bloqueantes: `npm audit` (A-13).

---

**Firma metodológica**: conversación de cierre conducida por el agente;
respuestas del negocio verbatim; tres cuestiones delegadas expresamente
(«decídelo tú») y resueltas con criterio documentado. 2026-12-01.
