# Registro de anomalías consolidado — Reconocimiento (000)

> Fase: documentación y protección (constitución v1.0.0,
> `.specify/memory/constitution.md`). Fecha: 2026-11-17. Este fichero
> consolida TODOS los hallazgos del reconocimiento sin dejar huérfanas.
> Nada se corrige (Principio III).

## 0. Fuentes correlacionadas y su estado

| Fuente | Estado | Cobertura |
|---|---|---|
| `reglas-de-negocio.md` (RN-01 a RN-51) | Leída íntegra | DUDOSAS/ACCIDENTALES y reglas protegidas: mapeadas en A-01 a A-34 |
| `contradiccion-01..14-*.md` | Leídas íntegras | Mapeadas en A-02, A-11, A-16, A-18 a A-28 |
| `registro-riesgos.md` (R1 a R23) | Leído íntegro | Mapeadas en A-01 a A-21, A-29, A-33, A-34 |
| `memoria-historica.md` (secciones 1-5) | Leída íntegra | Discrepancias y "no tocar": A-07, A-14, A-15, A-21, A-23, A-24, A-29 a A-40 |
| `entrevista-negocio.md` | **EXISTE desde 2026-11-18** (acta de la entrevista del 2026-11-18; conduce la actualización de este registro del mismo día) | Cerró 19 cuestiones, dejó 5 abiertas y descartó la arqueología de datos (ver «Actualización» de cada entrada y la sección «Estado tras la entrevista») |
| Arqueología de datos (consultas a Firebase/cadena) | **NO EJECUTADA** | No hay testigo DATOS en ninguna entrada |

Consecuencia de regla innegociable: solo se dispone del testigo CÓDIGO
(más los dos testimonios de sesión del 2026-11-17 ya documentados en
memoria-historica 2.2 y la constitución ratificada). **Ninguna anomalía
puede clasificarse INTENCIONAL salvo las que reúnan CÓDIGO + NEGOCIO**;
todas las candidatas a INTENCIONAL quedan PENDIENTES con su pregunta.

Leyenda de testigos: **CÓDIGO** (fichero:líneas), **DATOS** (consulta y
resultado; no disponible en todo el registro), **NEGOCIO** (quién y cuándo).

---

## A-01 — El comprador con contraseña inválida pierde el dinero: no puede rechazarla ni recuperar

- Descripción: la defensa del comprador ante una entrega inválida es
  inalcanzable (modal ligado a un flag que nunca se activa) y la
  recuperación exige que no se haya enviado contraseña, así que el
  vendedor cobra a los 5 minutos con entrega basura.
- Testigos: CÓDIGO — Buyer.js:32, 175, 362-365 (modal `invalid` muerto);
  Marketplace.sol:310 (recovery exige `passwordSent == false`);
  Marketplace.sol:288-292 (retiro del vendedor por mero plazo);
  contradiccion-01/flujo-aplicacion 5.2-5.3. DATOS: no disponible.
  NEGOCIO: no disponible.
- Clasificación: **BUG A SECAS** (la inaccesibilidad del rechazo es
  defecto inequívoco; la semántica de "enviar = cobrar" es DUDOSA y queda
  subsumida en A-33).
- Depende de: todo comprador real; el texto del Tutorial ya emitido
  (Tutorial.js:157-166) promete el flujo de rechazo que este bug anula.
- Tratamiento: corregir en fase de modernización (cablear el rechazo o
  rediseñar custodia), con precaución: es dinero en custodia — cualquier
  cambio de reglas de liberación afecta a deals abiertos; NO retroactivo
  para deals ya cerrados.
- Decisión pendiente: ¿quién decide la política de disputas (rechazo,
  arbitraje)? Responsable: negocio.
- **Actualización 2026-11-18** (acta entrevista-negocio.md, P2/P2a/P2b,
  testigo NEGOCIO: RG): decidido — política de disputas = sistema de
  validación del buen actor, automático primero y humano en apelación, con
  el dinero **congelado hasta el veredicto** (nadie cobra aunque venza el
  plazo). El sistema de validación nunca llegó a implementarse (testimonio
  del negocio; coincide con la promesa de Tutorial.js:211-213). La
  inaccesibilidad del rechazo sigue BUG A SECAS; la decisión de política
  queda CERRADA.
- **Actualización 2026-12-06** (decisión del negocio, titular del
  repositorio): el sistema de validación P2/P2b y la resolución de este A-01
  se ejecutan en la EVOLUCIÓN del proyecto, **no** en la modernización. La
  Fase 7 (S-05) se limita al comportamiento actual (c04/c06). Ver la enmienda
  en `plan-de-modernizacion.md` (Fase 7 y «Enmienda 2026-12-06»).

## A-02 — La compra por DICOM no registra la clave pública: deals sin entrega posible

- Descripción: los dos caminos de compra hacen lo mismo con código
  distinto; solo GENOMICS registra la clave pública ECIES del comprador,
  sin la cual el vendedor no puede entregar contraseña.
- Testigos: CÓDIGO — GenomicsForm.js:232-267 vs DicomForm.js:228-235;
  MyDeals.js:129, 149-151; Marketplace.sol:391-400, 638-643;
  contradiccion-01. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **BUG A SECAS** (divergencia de caminos equivalentes).
- Depende de: compradores del formulario DICOM; el vendedor (MyDeals).
- Tratamiento: corregir en modernización (portar el registro a DicomForm o
  unificar); no retroactivo: deals DICOM ya abiertos solo tienen salida por
  recuperación (A-01).
- Decisión pendiente: ¿DICOM es una vía de negocio viva o en desuso?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P4, NEGOCIO: RC): DICOM es **vía
  comercial viva** — hay que arreglar el registro de clave pública. CERRADA
  con prioridad elevada; los deals DICOM ya creados siguen sin salida más
  que la recuperación.

## A-03 — Un dataset retirado sigue comprable «gratis» y sin entrega

- Descripción: la baja borra el struct (precio→0) y la compra no verifica
  vigencia: el comprador paga según el índice, recupera todo y queda
  registrado como comprador de algo que nadie puede entregar.
- Testigos: CÓDIGO — Marketplace.sol:385 (delete) y 236-243 (compra sin
  check de vigencia + refund); Forms.js:185 (el índice nunca se depura);
  RN-12. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **BUG A SECAS**.
- Depende de: compradores que encuentren datasets retirados en el índice;
  historial on-chain (deals fantasma permanentes).
- Tratamiento: corregir en modernización (check de vigencia en
  `purchaseDataset` y limpieza del índice); los deals fantasma ya creados
  requieren limpieza retroactiva manual (decisión de negocio).
- Decisión pendiente: ¿se purgan los deals fantasma existentes?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P6 y P25, NEGOCIO: RG/RI): regla de
  negocio nueva confirmada — *un dataset retirado no debe estar disponible
  en el catálogo* (hoy el índice nunca se depura, Forms.js:185). La purga
  retroactiva queda DESCARTADA: «todos los datos se han perdido y no tenían
  valor» (P25, RI); no hay deals fantasma que cuantificar ni purgar.
- **Actualización 2026-12-05** (spec 014, P6/P8/P10): la baja exige que no
  haya compras en curso (`datasetOpenPurchases[id] == 0`,
  Marketplace.sol:448) y conserva la propiedad del primer registrante y su
  historial (Marketplace.sol:468-474); la compra de un dataset retirado
  revierte (Marketplace.sol:315). El primer registrante puede republicarlo
  (Marketplace.sol:246-258) y ningún otro vendedor puede reutilizar el
  identificador (P8). Se elimina así el deal fantasma descrito en A-03.

## A-04 — El pago se decide con el índice Firebase, que no está autenticado, y a un owner sin verificar propiedad

- Descripción: el comprador envía value, id y owner tal cual los devuelve
  el índice; el contrato solo exige `msg.value >= price` del owner
  indicado, sin comprobar que sea el propietario del dataset: un índice
  manipulado o desincronizado redirige el pago o lo congela.
- Testigos: CÓDIGO — GenomicsForm.js:232-235, DicomForm.js:232;
  Marketplace.sol:232-273 (sin check de propiedad), 284-286
  (`onlyDataOwner` al retirar); axios-orders.js:3-5; RN-15, RN-41.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (riesgo de integridad por dependencia de
  confianza no verificada).
- Depende de: Firebase (servicio externo), compradores y vendedores.
- Tratamiento: documentar sin especificar en esta fase; en modernización,
  verificación de propiedad on-chain antes de pagar.
- Decisión pendiente: ¿el índice Firebase es propiedad del negocio y debe
  seguir siendo fuente de pago? (mapa-sistema 5.3). Responsable: negocio.

## A-05 — Credenciales de despliegue versionadas en el repositorio

- Descripción: `secret.js` (mnemónico de cartera) está en git y el ID de
  proyecto de Infura está publicado en `truffle.js`.
- Testigos: CÓDIGO — truffle.js:1 y 23; secret.js en raíz (contenido no
  leído por política); R3. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (riesgo).
- Depende de: cualquier poseedor del repositorio; carteras de despliegue.
- Tratamiento: corregir en modernización (rotación de credenciales +
  retirada del versionado); la rotación no es retroactiva: el material ya
  publicado debe considerarse comprometido.
- Decisión pendiente: ¿rotar credenciales ya? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P3, NEGOCIO: RS): APLAZADA — «cuando
  el sistema vaya a producción, se pensará cómo gestionarlo». Información
  nueva: el negocio no considera el sistema en producción (primera
  evidencia del estado real de despliegue). La exposición del material
  versionado persiste mientras tanto (R3 sigue vivo).
- **Actualización 2026-12-07** (cierre de la Fase 11,
  `specs/022-gobernanza-corte-cierre/`): `secret.js` y `truffle.js` retirados
  del árbol (solo en historial git). El negocio (titular, 2026-12-07) declara
  que **ya no dispone del proyecto de Infura**: el ID publicado deja de ser una
  credencial activa y se redacta en la documentación (aquí y en
  `registro-riesgos.md` R3). El mnemónico de `secret.js` permanece solo en el
  historial; su rotación/valor es una cuestión de negocio independiente. T013
  de la Fase 11 queda cerrada con esta declaración.

## A-06 — La publicación toca dos sistemas sin atomicidad: contrato e índice pueden quedar a medias

- Descripción: `registerDataset` y el POST a Firebase no comparten
  transacción ni manejo de fallo: dataset registrado e invisible, o
  indexado e inexistente.
- Testigos: CÓDIGO — Forms.js:182-191 (sin catch ni verificación);
  Marketplace.sol:174-188; R5. DATOS: no disponible. NEGOCIO: no
  disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: vendedores (publicación), compradores (búsqueda).
- Tratamiento: corregir en modernización (reconciliación o outbox);
  sanitizar los ítems a medias ya existentes (DATOS pendiente de arqueología).
- Decisión pendiente: ¿arqueología de datos del índice vs cadena para
  cuantificar ítems a medias? Responsable: negocio/aporta datos.
- **Actualización 2026-11-18** (acta, P25, NEGOCIO: RI): DESCARTADA —
  «todos los datos se han perdido y no tenían valor»; no hay ítems a medias
  que cuantificar ni sanitizar. La corrección estructural (atomicidad
  contrato/índice) sigue en modernización.

## A-07 — El Tutorial promete garantías que el contrato no implementa (plazos de 4/5 días, reenvío tras rechazo, arbitraje, baneos, descentralización total)

- Descripción: la documentación pública emitida a usuarios describe una
  política (4 días, rechazo con reenvío, árbitro, baneos por 3 rechazos,
  red p2p pura) que el contrato no contiene; además la propia UI de compra
  dice «5 days» frente a los 5 minutos del contrato.
- Testigos: CÓDIGO — Tutorial.js:86, 148, 163-166, 174, 180, 194, 211-213,
  227-230; Home.js:42-44; GenomicsForm.js:244-245; Marketplace.sol:35,
  194, 306-311; ausencia de funciones de ban/arbitraje en
  contracts/Marketplace.sol (1-646); R23, R16; memoria-historica 1.6-1.8.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **BUG HISTÓRICO CON DEPENDIENTES** — dependiente principal:
  el documento Tutorial YA EMITIDO a usuarios.
- Depende de: expectativas de usuarios y reguladores; el propio flujo de
  soporte que se apoyaría en el Tutorial.
- Tratamiento: corregir en modernización (alinear documento y contrato,
  previa decisión de cuál de las dos políticas es la de negocio); el
  documento publicado no es retroactivamente corregible en manos de
  terceros.
- Decisión pendiente: ¿cuál es la política real de plazos y disputas:
  5 minutos, 4 días o 5 días? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P1/P1b y P2, NEGOCIO: RG): RESUELTA —
  plazo de negocio = **5 días**, aplicado a los DOS relojes (recuperación
  del comprador desde el pago; cobro del vendedor desde la entrega).
  El contrato (5 minutos, Marketplace.sol:35) y el Tutorial (4 días,
  Tutorial.js:86) quedan como desviaciones documentales; la cifra de la UI
  («up to 5 days», GenomicsForm.js:244-245) era la correcta. Política de
  disputas: validación automática + apelación humana + dinero congelado
  hasta veredicto (ver A-01).

## A-08 — El precio no tiene ninguna validación: 0 es un producto gratuito y NaN revierte en silencio

- Descripción: registro y cambio de precio aceptan cualquier entero
  (incluido 0); precio vacío produce NaN y revierte la publicación sin
  mensaje.
- Testigos: CÓDIGO — Marketplace.sol:174-188, 275-282 (sin require de
  precio); Forms.js:180, MyDatasets.js:74; RN-09; R8. DATOS: no
  disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: vendedores (publicaciones), compradores (pagos).
- Tratamiento: corregir en modernización (validación de precio mínimo);
  no retroactivo para precios ya fijados.
- Decisión pendiente: ¿existe precio mínimo de negocio? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P9, NEGOCIO: RC): NO existe precio
  mínimo — el precio 0 es funcionalidad legítima (datasets gratuitos de
  promoción). El precio 0 deja de ser hallazgo; solo el precio vacío→NaN
  con fallo silencioso (Forms.js:180) queda como defecto. CERRADA.

## A-09 — Dos vendedores pueden registrar el mismo CID; el precio global del id lo sobrescribe el último

- Descripción: la unicidad es por pareja (vendedor, id); el precio es
  global por id y cada registro lo pisa.
- Testigos: CÓDIGO — Marketplace.sol:178 (guard por-propietario) y 184-185
  (sobrescritura); RN-08; R15. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: catálogo del índice (colisiones de id visibles en búsqueda).
- Tratamiento: corregir en modernización (unicidad global); colisiones ya
  creadas requieren decisión manual.
- Decisión pendiente: ¿puede el mismo dataset venderse por varios
  propietarios? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P8 y P16, NEGOCIO: RC/RT): NO —
  unicidad GLOBAL: solo puede venderlo quien lo registró primero (regla de
  negocio decidida; el código actual solo la garantiza por vendedor,
  Marketplace.sol:178). Matiz: la seed, cumpliendo su función declarada
  (variar el identificador, P16), mitiga de facto el choque de
  identificadores entre vendedores con el mismo fichero de origen. CERRADA.
- **Actualización 2026-12-05** (spec 014, P8): la unicidad global se
  materializa en el contrato modernizado. El primer registrante conserva el
  identificador de forma permanente, también tras la baja, y es el único
  que puede republicarlo; otro vendedor revierte tanto con el dataset
  activo como retirado (Marketplace.sol:246-248). El historial del vendedor
  es append-only y no duplica el id (Marketplace.sol:253-256). Evidencia
  ejecutable: `blockchain/test/catalogo.test.ts` y
  `test/caracterizacion/contrato/c02-catalogo.test.js` (P8/P25).

## A-10 — El reparto 95/5 trunca por separado y deja wei sin atribuir

- Descripción: `balance*95/100` y `balance*5/100` con división entera
  suman menos que el balance para importes no múltiplos de 20 wei; el
  resto queda bloqueado en el contrato (el propietario solo retira `fees`).
- Testigos: CÓDIGO — Marketplace.sol:294-297 y 223-230; dato real
  calculado (99 wei → 94+4=98); RN-30. DATOS: no disponible (pendiente:
  consultar balances reales de deals cerrados). NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: el propietario del contrato (pérdida ínfima acumulable).
- Tratamiento: documentar sin especificar; en modernización, recalcular el
  reparto con un solo truncado.
- Decisión pendiente: — (requiere DATOS, no decisión).
- **Actualización 2026-11-18** (acta, P25, NEGOCIO: RI): sin objeto — los
  datos de operativa pasada se han perdido y no tenían valor; no hay
  balances reales que consultar. La corrección del reparto sigue en
  modernización.

## A-11 — La concesión de vendedores opera por índice desfasado, admite duplicadas zombis y desincroniza UI y contrato

- Descripción: el admin aprueba/rechaza «la posición N» calculada en su
  navegador; el contrato confía en N; la UI muta su copia
  incondicionalmente; una cuenta puede apilarse en la lista y las
  duplicadas quedan zombis.
- Testigos: CÓDIGO — Admin.js:13, 56-65, 87-99, 102-112 (índice local +
  mutación incondicional, código duplicado); Marketplace.sol:129-141,
  153-159, 161-170 (borrado por índice duplicado; sin guard de duplicados
  en la lista); contradiccion-07; RN-04, RN-06; R9. DATOS: no disponible.
  NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** — la desincronización y las zombis son
  ACCIDENTAL claras; el diseño «aprobación por posición» es DUDOSA.
  Pregunta que la desbloquea: ¿la aprobación por posición es un diseño
  aceptado o un descuido? ¿Debe la aprobación ir por dirección?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P13, NEGOCIO: RG): RESUELTA — la
  aprobación y el rechazo deben operar **por identidad** (dirección
  concreta). El diseño actual «por posición» queda clasificado como
  **descuido** (no diseño aceptado): la parte DUDOSA se cierra como
  ACCIDENTAL; desincronización y zombis siguen ACCIDENTAL. Corrección en
  modernización.

## A-12 — El proyecto no tiene ninguna prueba automatizada viva

- Descripción: los tests de contratos están íntegramente comentados y
  desactualizados (firma antigua, periodo de 10 s) y el test de humo del
  cliente renderiza App fuera del router.
- Testigos: CÓDIGO — test/TestMarketplace.js:8-707 (comentado, con API
  `storeOwner` antigua en 58-82 y «10 seconds» en 337, 419, 492, 569,
  644); test/TestMarketplace.sol:20-24 (API muerta); App.test.js:5-8;
  R4; memoria-historica 1.4. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: cualquier evolución futura del contrato o del cliente.
- Tratamiento: corregir en modernización (tests de caracterización primero,
  como marca la constitución); no retroactivo.
- Decisión pendiente: —.

## A-13 — Deuda de dependencias: avisos públicos conocidos, stack sin soporte, dependencias muertas, una transitiva importada directamente y node_modules en git

- Descripción: axios 0.18 (avisos conocidos en <0.21.1, pendiente de
  verificación con audit), web3 beta, node-sass/React/CRA EOL; jquery y
  cuatro paquetes raíz sin uso; `@cubbit/web-file-stream` importada sin
  estar declarada; node_modules y builds versionados.
- Testigos: CÓDIGO — client/package.json:6-25, 47-51; package.json:13-26
  (raíz); Forms.js:15; client/package-lock.json:919-923; R7, R14, R19,
  R20, R21; mapa-sistema 5.1.8, 5.2.17-18. DATOS: no disponible
  (pendiente: `npm audit`). NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: cualquier build/instalación futura; superficie de ataque del
  navegador del usuario.
- Tratamiento: corregir en modernización (upgrade controlado con tests de
  caracterización previos); no retroactivo.
- Decisión pendiente: —.
- **Actualización 2026-12-07** (Fase 11, `npm audit`):
  - Raíz: 104 vulnerabilidades (5 low, 18 moderate, 40 high, 41 critical).
  - `client-v2`: 10 vulnerabilidades (4 moderate, 4 high, 2 critical; vía
    `ethers`→`ws`).
  - Criterio: no se aplica `npm audit fix --force` (introduce cambios
    mayores rompientes y no hay despliegue a redes nuevas, constitution:115-117).
    Se registra como deuda; el legado se retira en el cutover (Fase 11).
  - **Cerrada 2026-12-07** (Fase 11, `specs/022-gobernanza-corte-cierre/tasks.md`
    T005): auditoría ejecutada y registrada. La deuda restante del stack
    moderno (avisos de `ethers`→`ws` y similares) queda como deuda conocida
    para la fase de evolución; no se aplica `npm audit fix --force`.

## A-14 — La clave simétrica se muestra en claro y se gestiona a mano entre pantallas

- Descripción: tras publicar, key e IV se muestran en texto plano para
  copiarlas y se reintroducen a mano en MyDeals; un error activa A-01 y
  una pérdida deja el dataset irrecuperable.
- Testigos: CÓDIGO — Forms.js:578-589 (render deliberado en claro);
  MyDeals.js:198-214 (reintroducción); R13. DATOS: no disponible.
  NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (candidata INTENCIONAL: el render es
  deliberado, pero solo hay un testigo). Pregunta: ¿el flujo manual
  copiar/reintroducir es una decisión de diseño aceptada o un pendiente de
  automatizar? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P14, NEGOCIO: RG): flujo manual
  aceptado de momento; **sustituirlo es prioridad en modernización**.
  Requisito nuevo de negocio: **las claves solo deben ser accesibles por el
  vendedor, para nadie más** — el render en claro (Forms.js:578-589)
  contradice ese requisito. Clasificación cerrada: deuda confirmada con
  requisito de seguridad añadido (refuerza R13).

## A-15 — La «seed» que el Tutorial documenta como paso obligatorio no interviene en el cifrado

- Descripción: se pide una seed alfanumérica al vendedor y la clave AES se
  genera aleatoria: la seed no se usa en ningún punto posterior.
- Testigos: CÓDIGO — Tutorial.js:111; Forms.js:274-283 (recogida),
  355-359 (clave e IV aleatorias, sin uso de seed); RN-44;
  memoria-historica 1.9. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (DUDOSA). Pregunta: ¿para qué se diseñó la
  seed (¿debía derivar la clave?) y debe mantenerse en la UI?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P16/P16b, NEGOCIO: RT, marcado como
  creencia): la seed se diseñó **para variar el hash final y evitar
  identificadores repetidos del mismo dataset** (no para derivar la clave).
  Se MANTIENE en la UI pero cumpliendo esa función (tarea de modernización:
  hoy no interviene en nada; la variación ocurre de facto por la clave
  aleatoria, Forms.js:355). Discrepancia intención/implementación
  documentada. CERRADA.

## A-16 — Los plazos que ve el usuario están congelados y pueden salir negativos

- Descripción: el tiempo se lee una vez al montar y la cuenta atrás no
  avanza; con custodia inexistente el cálculo produce minutos negativos
  enormes; la fórmula existe duplicada (con variante en horas comentada).
- Testigos: CÓDIGO — Buyer.js:54-55, 390; MyDeals.js:44, 63-65, 219-220;
  Marketplace.sol:548-560 (checkpoint 0 sin tratar); dato real calculado
  (−16666661 mins); contradiccion-06; RN-45, RN-46; R10. DATOS: no
  disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: decisiones de compradores y vendedores basadas en el plazo
  mostrado.
- Tratamiento: corregir en modernización (temporizador vivo y manejo de
  vacío); cosmético, sin retroactividad.
- Decisión pendiente: —.

## A-17 — La subida de ficheros no tiene temporizadores: un fallo de IPFS cuelga la UI sin diagnóstico

- Descripción: si la suba de una parte falla (solo console.log) el flujo
  espera indefinidamente los flags `upload`/`finished`.
- Testigos: CÓDIGO — Forms.js:442-447, 470-479, 484-500; R11.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: vendedores (inventario nuevo) y soporte.
- Tratamiento: corregir en modernización (timeouts y estados de error);
  sin retroactividad.
- Decisión pendiente: —.

## A-18 — La conexión de cartera no gestiona sus fallos y no verifica la red

- Descripción: el rechazo del permiso de MetaMask deja la app muda
  (promesa rechazada sin captura) y ninguna rama valida red/chainId; tres
  ramas con semánticas distintas para el mismo paso.
- Testigos: CÓDIGO — getWeb3.js:8-33 (tres ramas; rechazo 15-17 sin
  captura en App.js:32-59); App.js:40-43; contradiccion-13.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **BUG A SECAS** (fallo de usuario no gestionado).
- Depende de: todos los usuarios (primer contacto con la app).
- Tratamiento: corregir en modernización (mensajes de error y validación
  de red); sin retroactividad.
- Decisión pendiente: —.

## A-19 — El botón «Download» de los deals cerrados apunta a un href vacío

- Descripción: el enlace usa `state.dataFile`, que nunca se asigna; la
  descarga real es el streaming Enigma (otra implementación del mismo
  concepto).
- Testigos: CÓDIGO — Buyer.js:29, 418 vs 171-317; contradiccion-10.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **BUG A SECAS** (promesa de UI muerta).
- Depende de: compradores de deals cerrados.
- Tratamiento: corregir en modernización (retirar el enlace o cablearlo);
  sin retroactividad.
- Decisión pendiente: —.

## A-20 — El buscador tiene dos semánticas enfrentadas: unión (parcial) vs intersección (total)

- Descripción: la misma entrada de búsqueda devuelve conjuntos distintos
  según la casilla; coinciden con 0-1 criterios y divergen con 2+.
- Testigos: CÓDIGO — GenomicsForm.js:98-127 (unión) vs 131-165
  (intersección); idéntico en DicomForm.js:94-123 vs 127-161; ejemplo
  calculado (R1/R2/R3: parcial → 3 resultados, total → 0);
  contradiccion-02; RN-40. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (candidata INTENCIONAL: la casilla conmuta
  deliberadamente, pero falta el segundo testigo). Pregunta: ¿es correcta
  la semántica de negocio de cada modo y sus nombres para el usuario?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P15, NEGOCIO: RG): confirmados los
  DOS modos con sus nombres actuales («partial» = al menos un criterio;
  «total» = todos). Reclasificada: **INTENCIONAL** (dos testigos: CÓDIGO +
  NEGOCIO). La divergencia unión/intersección es diseño aceptado. CERRADA.

## A-21 — server.js está roto por dependencia ausente y su rol productivo nunca se definió

- Descripción: requiere `ipfs-cluster-api` no declarada (no arranca) y su
  único endpoint ancla un CID fijo y responde un json de prueba; la web no
  lo llama.
- Testigos: CÓDIGO — server.js:5-6, 18-29; package.json:13-26 (ausente);
  flujo-aplicacion sección 0 (sin referencias a 3001/api en client/src);
  contradiccion-09; R12; memoria-historica 2.3. DATOS: no disponible.
  NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (el fallo de build es ACCIDENTAL; el rol
  previsto es DUDOSA). Pregunta: ¿cuál era el rol productivo previsto de
  server.js y se conserva? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P17, NEGOCIO: RT, marcado como
  creencia): server.js fue **banco de pruebas**, sin papel productivo;
  «creo que montaba (fuera de este repositorio) un clúster IPFS para hacer
  las pruebas». CERRADA: el fallo de build sigue ACCIDENTAL; el rol
  previsto queda documentado como pruebas (ver memoria-historica 7).

## A-22 — Los módulos de búsqueda y de publicación están duplicados (fork completo y ramas internas)

- Descripción: DicomForm es un fork de GenomicsForm con una omisión
  (clave pública); dentro de Forms cada handler está escrito dos veces por
  rama genomics/dicom.
- Testigos: CÓDIGO — contradiccion-03 y contradiccion-14 (comparaciones
  paso a paso); GenomicsForm.js/DicomForm.js; Forms.js:162-176, 219-244,
  246-272, 546-562. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: futuras correcciones (cada cambio debe aplicarse ×2; la
  omisión de A-02 demuestra que ya falló una vez).
- Tratamiento: corregir en modernización (unificación tras decidir A-02);
  sin retroactividad.
- Decisión pendiente: —.

## A-23 — La conversión ETH↔wei multiplica en float antes de nada y puede desviarse del decimal escrito

- Descripción: `10^18 * precio` en coma flotante produce desviaciones de
  hasta ~10³ wei (autosconsistentes entre vendedor y comprador); hay tres
  implementaciones del mismo concepto.
- Testigos: CÓDIGO — Forms.js:180, MyDatasets.js:74, GenomicsForm.js:233,
  DicomForm.js:232; divisiones de muestra (MyDatasets.js:43, MyDeals.js:74,
  Buyer.js:82, 91); datos reales calculados («0.07» → 70000000000000010
  wei); contradiccion-04; RN-23. DATOS: no disponible. NEGOCIO: no
  disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: precios publicados y pagos (todos).
- Tratamiento: corregir en modernización (conversión exacta por string);
  los precios ya fijados requieren verificación retroactiva con DATOS.
- Decisión pendiente: —.
- **Actualización 2026-11-18** (acta, P25, NEGOCIO: RI): la verificación
  retroactiva de precios queda SIN OBJETO — datos perdidos y sin valor.
  La corrección de la conversión sigue en modernización.

## A-24 — Un comentario cita un contrato MyERC721 que no existe en el proyecto

- Descripción: el formato del precio se justifica «so that it is
  acceptable to MyERC721 contract»: rastro de un plan de tokenización sin
  rastro en el repo.
- Testigos: CÓDIGO — Forms.js:180; ausencia de MyERC721 en contracts/ y
  client/src (búsqueda sin resultados); memoria-historica 1.10.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (DUDOSA). Pregunta: ¿existió o está
  planificado MyERC721? ¿La tokenización sigue en la hoja de ruta?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P19, NEGOCIO: DIR): SIN RESPUESTA
  CONCLUYENTE — no está decidido si existió o sigue en hoja de ruta. Sigue
  ABIERTA; pasa a la agenda de la próxima ronda (acta, sección «Pendiente
  para próxima ronda»).
- **Cierre 2026-12-01** (acta `acta-cierre-pendientes.md`, NEGOCIO: DIR):
  «No lo sé. Igual a día de hoy no tiene ni sentido lo del MyERC721.» —
  La tokenización NO está en la hoja de ruta; el comentario de Forms.js:180
  queda como rastro histórico sin objeto. Reclasificada: **rastro
  histórico** (fuera de alcance de la modernización salvo decisión
  futura). CERRADA.

## A-25 — El roundtrip de identificador bytes32↔base58 está copiado en diez puntos

- Descripción: la misma transformación (prefijo «1220», slice(2), bs58)
  replicada sin utilidad común en cinco contenedores.
- Testigos: CÓDIGO — MyDatasets.js:34-38, 73, 82; MyDeals.js:49-53, 144,
  155; Buyer.js:64-68, 111, 118, 125, 150; Forms.js:335; contradiccion-05.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: cualquier cambio de formato futuro (riesgo de divergencia
  entre pantallas).
- Tratamiento: corregir en modernización (utilidad única).
- Decisión pendiente: —.

## A-26 — El Marketplace monta los formularios dos veces cada uno y conserva handlers muertos

- Descripción: render condicional sin cablear + acordeón estático: 4
  instancias vivas y 4 descargas del índice por visita.
- Testigos: CÓDIGO — Marketplace.js:7-20, 24-39, 48-83; contradiccion-11;
  memoria-historica 4.9. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: rendimiento y claridad de la página de compra.
- Tratamiento: corregir en modernización; sin retroactividad.
- Decisión pendiente: —.

## A-27 — El modal de clave privada está duplicado y sus dos copias obedecen a condiciones distintas

- Descripción: misma UI y handlers en deals activos (protegido por
  pwdStatus) y cerrados (true hardcodeado).
- Testigos: CÓDIGO — Buyer.js:371-383 vs 423-441, 132-137; contradiccion-12.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: flujo de descifrado del comprador.
- Tratamiento: corregir en modernización (componente único).
- Decisión pendiente: —.

## A-28 — La lectura del índice existe tres veces y una de ellas es un componente huérfano roto

- Descripción: IndexDB encapsula la carga del catálogo pero nadie lo usa y
  su render es un objeto; GenomicsForm y DicomForm la repiten inline (dos
  GET por visita al montar las 4 instancias).
- Testigos: CÓDIGO — IndexDB.js:4-30 (render roto en 26); GenomicsForm.js:12
  (import comentado), 78-91; DicomForm.js:74-87; contradiccion-08;
  memoria-historica 4.4. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (código muerto).
- Depende de: consumo de red del Marketplace.
- Tratamiento: documentar sin especificar; decisión de borrado en
  modernización.
- Decisión pendiente: —.

## A-29 — Nueve trabajos abandonados quedan enterrados en el árbol (workers, streams de tutorial, vías alternativas de IPFS, getter comentado, logs)

- Descripción: infraestructura de workers viva sin cliente (worker-loader +
  MySomething.worker), cinco ejemplos de tutoriales en duplexExample, dos
  vías de subida alternativas comentadas, getTransactionInfo comentado y
  logs de depuración muertos.
- Testigos: CÓDIGO — MySomething.worker.js:1-12; client/config-overrides.js:4-54;
  duplexExample.js:1-196; Forms.js:505-536; Marketplace.sol:613-622;
  Buyer.js:70-72; memoria-historica 4.1-4.8. DATOS: no disponible.
  NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda).
- Depende de: nadie identificado (peso y confusión para auditoría).
- Tratamiento: documentar sin especificar; borrado en modernización.
- Decisión pendiente: —.

## A-30 — Bootstrap se abandonó sin retirar su uso: los acordeones dependen de un JS que no está

- Descripción: los imports de bootstrap.css/js/Popper están comentados
  mientras todo el JSX usa clases y `data-toggle` de Bootstrap.
- Testigos: CÓDIGO — index.js:7-9 (imports comentados); uso vivo de
  clases/toggles en Marketplace.js:48-83, Tutorial.js:44, Forms.js:663-695;
  memoria-historica 1.12. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (deuda de UI).
- Depende de: navegación de las páginas con acordeón (Tutorial,
  Marketplace, Forms).
- Tratamiento: corregir en modernización (importar o migrar componentes);
  sin retroactividad.
- Decisión pendiente: —.

## A-31 — El test Solidity está congelado sobre una API que ya no existe

- Descripción: TestMarketplace.sol llama a `requestStoreOwner` y compañía,
  funciones que el contrato actual no tiene; compilarlo rompería.
- Testigos: CÓDIGO — test/TestMarketplace.sol:20-24 vs
  contracts/Marketplace.sol:153-170; memoria-historica 1.1, 2.4.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (resto histórico).
- Depende de: nadie identificado (no se ejecuta).
- Tratamiento: documentar sin especificar; decisión de retirada en
  modernización.
- Decisión pendiente: ¿conservar como referencia histórica? Responsable:
  negocio.
- **Actualización 2026-11-18** (acta, P23, NEGOCIO: RT): conservar tal
  cual como referencia histórica (comentados, sin ejecutar). CERRADA.
- **Actualización 2026-12-07** (Fase 11, NEGOCIO: titular del repositorio):
  se deroga P23 y se RETIRAN `test/TestMarketplace.sol` y
  `test/TestMarketplace.js` del árbol. No los usa la app nueva ni el
  árbitro de caracterización; el material sigue accesible en el historial
  git. CERRADA.

## A-32 — [Anomalía positiva] Reglas protegidas de permisos y catálogo

- Descripción: conjunto de reglas con señales de deliberación que deben
  preservarse en modernización: desplegador = admin+propietario; asimetría
  alta/baja de admins; sin admins duplicados; baja de vendedor con
  inventario vacío; solo vendedores publican; precio congelado en la
  compra; baja solo sin historial; swap-delete sistemático.
- Testigos: CÓDIGO — Marketplace.sol:39-42, 111-118, 120-127, 143-151,
  174-188, 236-247, 275-282, 361; testigos históricos
  test/TestMarketplace.js:8-56, 202-270; RN-01, RN-02, RN-03, RN-05,
  RN-07, RN-10, RN-11, RN-13; reglas de índice y búsqueda deliberadas:
  RN-38 (taxonomías cerradas) y RN-39 (intersección). DATOS: no
  disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (candidatas INTENCIONAL; la regla del
  registro exige dos testigos). Pregunta: ¿confirmáis estas reglas como
  reglas de negocio a preservar tal cual? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P10/P10b, NEGOCIO: RG): CONFIRMADAS
  las siete con dos testigos → reclasificables como **INTENCIONAL**. Matiz
  de la regla 6: formulación del negocio = «retirable solo sin compras en
  curso» (las compras cerradas o recuperadas no bloquean), que coincide
  con el comportamiento del código. CERRADA.

## A-33 — [Anomalía positiva] Reglas protegidas de dinero y custodia

- Descripción: pago >= precio con devolución del sobrante; unicidad de
  compra por trío; custodia = precio; derecho de acceso al pagar;
  reloj de recuperación desde el pago; entrega única (con la excepción
  DUDOSA del reenvío tras rechazo, RN-20); reloj del vendedor desde la
  entrega; comisión 5 % solo en retiro; cierre irreversible; recuperación
  íntegra con deshacer compra; orden transfer-antes-de-estado en el refund
  (R22, observación, no regla).
- Testigos: CÓDIGO — Marketplace.sol:236-273, 190-200, 214-221, 284-304,
  306-354, 223-230; test/TestMarketplace.js:120-200, 272-352, 431-506;
  RN-14, 16-19, 21, 25-27, 29, 31-34, 36. DATOS: no disponible. NEGOCIO:
  no disponible.
- Clasificación: **PENDIENTE** (candidatas INTENCIONAL). Preguntas:
  (1) ¿confirmáis estas reglas tal cual? (2) ¿la entrega debe poder
  reenviarse tras rechazo (RN-20)? (3) ¿el orden transfer/refund es
  aceptable? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P7/P7b/P7c, NEGOCIO: RG):
  (1) CONFIRMADAS las seis reglas tal cual (con aclaración registrada:
  gas ≠ sobrante — el gas va al minero y no es devoluble; el sobrante es
  dinero del precio que vuelve al comprador) → reclasificables como
  **INTENCIONAL** (dos testigos). (2) RN-20 (reenvío tras rechazo) queda
  ABSORBIDA por la política de validación de disputas (P2): el rechazo
  deja de ser el mecanismo; diseño futuro. (3) El orden
  transfer-antes-de-estado (R22) queda como observación técnica, sin
  decisión de negocio. CERRADA.

## A-34 — [Anomalía positiva] Reglas protegidas de identidad, plazos, cliente y emergencia

- Descripción: identidad bytes32↔base58 con prefijo «1220»; receta física
  del dataset (directorio base, chunk 30 MB, nombres por umbrales); frontera
  estricta de plazos (`>`); rol comprador por negación con lectura única;
  pausa total de operativa con lecturas vivas; capacidad de destrucción del
  propietario (con la salvedad de reputación de R16/A-07).
- Testigos: CÓDIGO — Forms.js:301, 313-317, 335-342, 363, 414-440;
  MyDatasets.js:34-38; Marketplace.sol:35, 290, 311, 548-560;
  App.js:44-49; Pausable/Destructible (zeppelin);
  cuandoNotPaused sistemático (Marketplace.sol:111-400); RN-42, 43, 47,
  48, 50, 51. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (candidatas INTENCIONAL). Preguntas:
  (1) ¿confirmáis estas reglas y constantes tal cual? (2) ¿debe
  conservarse la capacidad destroy/destroyAndSend? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P11/P11c y P12, NEGOCIO: RG/RS):
  (1) reglas y constantes CONFIRMADAS (receta física; interruptor de
  emergencia: «siempre tiene que haber un mecanismo de seguridad»;
  conversión de identidad, con deseo de unificarla en un punto;
  refresco de roles deseado — ambos como tareas de modernización), SALVO
  la frontera de plazos: pasa a **inclusiva** («5 días o más»: en el
  segundo exacto del vencimiento ya se puede cobrar/recuperar), en
  contradicción con el `>` estricto actual (Marketplace.sol:290, 311).
  (2) destroy/destroyAndSend: **SE RETIRA** (R17 queda con decisión de
  mitigación). CERRADA.

## A-35 — La red de despliegue objetivo está sin decidir en el código (Rinkeby escrita y comentada)

- Descripción: existe una configuración rinkeby completa comentada y el
  despliegue vivo es development; Rinkeby como testnet ya no existe.
- Testigos: CÓDIGO — truffle.js:21-35 vs 6-13; memoria-historica 1.13.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE**. Pregunta: ¿cuál es la red de destino real
  del negocio (mainnet, otra testnet, L2)? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P20, NEGOCIO: DIR): SIN RESPUESTA
  CONCLUYENTE — «tenemos que investigar» (mainnet vs red de bajo coste vs
  local). Sigue ABIERTA; agenda de la próxima ronda, ligada al camino a
  producción (misma condición que A-05).
- **Cierre 2026-12-01** (acta `acta-cierre-pendientes.md`, NEGOCIO: DIR):
  estrategia acordada — primero una blockchain SIN DINERO REAL, y mainnet
  una vez validado. La red concreta de la fase de pruebas queda como
  decisión de diseño de modernización. Reclasificada: **decisión de
  diseño pendiente de modernización** (ya no requiere negocio). CERRADA
  como cuestión de negocio.

## A-36 — El nodo IPFS remoto (209.250.245.197) fue desactivado sin constancia

- Descripción: ipfs.js tiene comentada una IP pública como host y usa
  localhost; no consta si ese nodo fue producción y qué datasets contiene.
- Testigos: CÓDIGO — ipfs.js:5 (host comentado) vs 6-11; memoria-historica
  1.11. DATOS: no disponible (pendiente: ¿responde ese nodo? ¿qué CID
  contiene?). NEGOCIO: no disponible.
- Clasificación: **PENDIENTE**. Pregunta: ¿fue producción? ¿hay datasets
  reales allí? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P18, NEGOCIO: RI): nunca fue
  producción — solo pruebas o nada. CERRADA (queda pendiente de
  verificación con DATOS solo si se quisiera confirmar que no queda nada
  accesible; la P25 indica que los datos se perdieron).

## A-37 — Las advertencias «no tocar» no tienen responsable ni ubicación en la documentación viva

- Descripción: cuatro avisos operativos (copiar api/config al .ipfs del
  nodo; globalObject de workers; «iv = contraseña simétrica»; la letra
  pequeña de la compra) viven solo como comentarios dispersos.
- Testigos: CÓDIGO — ipfs-config/leeme:1; client/config-overrides.js:4,
  53-54; MyDeals.js:133; GenomicsForm.js:242-245; memoria-historica 3.1-3.4.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE** (candidatas INTENCIONAL: son avisos
  deliberados). Pregunta: ¿quién es el responsable operativo de cada
  advertencia (nodo IPFS, workers, soporte)? Responsable: negocio.
- **Actualización 2026-11-18** (acta, P21, NEGOCIO: DIR): SIN RESPUESTA
  CONCLUYENTE — no está decidido quién responde de las advertencias. Sigue
  ABIERTA; agenda de la próxima ronda.
- **Cierre 2026-12-01** (acta `acta-cierre-pendientes.md`, NEGOCIO: DIR
  delega; decisión del agente): responsable operativo de TODAS las
  advertencias «no tocar» = el TITULAR DEL REPOSITORIO; toda modificación
  de ficheros marcados exige su aprobación explícita (acta o commit).
  Criterio: sin autoría atribuible (A-38) no hay reparto posible. CERRADA.

## A-38 — El proyecto carece de autoría, fechas e historial: nace de un snapshot único

- Descripción: ningún comentario firma ni fecha nada; el primer commit es
  un snapshot monolítico («Project snapshot»), así que la cronología
  interna es reconstrucción.
- Testigos: CÓDIGO — git log (bbc383e4, 2026-11-16, único commit de
  código); búsqueda de autoría/fechas en comentarios: vacía;
  memoria-historica 5.1, 5.2. DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **PENDIENTE**. Preguntas: ¿quién fue el equipo original?
  ¿Existe un repositorio anterior con el historial real? Responsable:
  negocio.
- **Actualización 2026-11-18** (acta, P22, NEGOCIO: DIR): no existe
  repositorio ni historial anterior — el snapshot (bbc383e4) es todo lo
  que hay; la cronología reconstruida en memoria-historica es la única
  memoria del sistema. La mitad restante (quién fue el equipo original)
  queda SIN RESPUESTA: el proyecto queda formalmente sin autoría
  atribuible. CERRADA parcialmente.
- **Cierre 2026-12-01** (acta `acta-cierre-pendientes.md`, NEGOCIO: DIR):
  mitad humana cerrada — «Yo. No pongas nombre»: el equipo original se
  identifica con el titular actual del proyecto; sin nombre en la
  documentación viva. CERRADA.

## A-39 — El bilingüismo es deliberado: comentarios históricos en inglés, contenido nuevo en español

- Descripción: el código y la UI están en inglés y la constitución obliga
  a español solo para contenido nuevo, conservando los comentarios
  históricos tal cual.
- Testigos: CÓDIGO — comentarios en inglés en todo client/src y
  contracts/Marketplace.sol; NEGOCIO — constitución v1.0.0 ratificada por
  el negocio el 2026-11-17, Principio V
  (.specify/memory/constitution.md:60-65). DATOS: no disponible.
- Clasificación: **INTENCIONAL** (dos testigos: CÓDIGO + NEGOCIO).
- Depende de: toda la documentación futura y el equipo de modernización.
- Tratamiento: especificar tal cual en las specs formales.
- Decisión pendiente: —.

## A-40 — [Proceso] El negocio retiró el registro de anomalías el 2026-11-17 con compromiso de retomarlo

- Descripción: decisión documental de la sesión: borrar el registro y
  retomarlo «más adelante»; este fichero es esa reanudación.
- Testigos: NEGOCIO — interlocutor de la sesión, 2026-11-17 («lo haremos
  más adelante»); CÓDIGO — git 71331e2d (baja) y memoria-historica 2.2.
  DATOS: no disponible.
- Clasificación: **INTENCIONAL** (dos testigos: NEGOCIO + CÓDIGO).
- Depende de: este mismo registro y el guion de entrevista.
- Tratamiento: especificar tal cual (este documento cumple el compromiso).
- Decisión pendiente: —.

## A-41 — Precedencia accidental de vistas en Profile: una cuenta admin+vendedor solo ve su faceta de vendedor

- Descripción: los tres `if` de Profile asignan la misma variable y el
  último gana; la vista Admin es inalcanzable para una cuenta con ambos
  roles.
- Testigos: CÓDIGO — Profile.js:13-32; App.js:46-49; RN-49;
  flujo-aplicacion sección 3 (caso C). DATOS: no disponible. NEGOCIO: no
  disponible.
- Clasificación: **ACCIDENTAL**.
- Depende de: cuentas con doble rol (posibles por diseño: RN-01 permite
  nombrar vendedor a un admin).
- Tratamiento: corregir en modernización (render de ambas vistas o
  conmutador).
- Decisión pendiente: ¿deben poder coexistir ambos roles visibles?
  Responsable: negocio.
- **Actualización 2026-11-18** (acta, P24/P24a, NEGOCIO: RG): RESUELTA por
  vía indirecta — regla de negocio nueva: **un admin nunca puede ser
  vendedor** («no tiene sentido que sea vendedor»); si una cuenta tiene
  ambos roles, se quita uno. El caso de doble rol desaparece y con él la
  pregunta de visibilidad. Contradice que el código lo permita (el
  contrato acepta nombrar data owner a cualquier cuenta). CERRADA.

## A-42 — El precio vacío NO produce NaN: publica un dataset gratuito de 0 wei (corrección del dato de RN-09/A-08)

- Descripción: ejecución real de la expresión de producción
  (Forms.js:180, MyDatasets.js:74, GenomicsForm.js:233, DicomForm.js:232;
  testigo CÓDIGO ejecutado en Node v20.12.2, 2026-12-01):
  `Math.pow(10, 18) * ""` es **0**, no NaN. Con el campo de precio vacío,
  `new BigNumber(0)` produce 0 wei y la publicación NO revierte: queda
  registrado un dataset gratuito. La afirmación de RN-09 y A-08 («precio
  vacío produce NaN y revierte la publicación») era una SUPOSICIÓN
  errónea. Solo con el campo inexistente (undefined) `bignumber.js 8.0.1`
  produce la instancia "NaN" (cadena) sin lanzar.
- Testigos: CÓDIGO ejecutado — test/caracterizacion/01-conversion-eth-wei.test.js
  («CONGELA comportamiento actual (A-42)»); Forms.js:180; MyDatasets.js:74.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (defecto de la documentación de
  reconocimiento + fallo silencioso real: el precio vacío publica
  gratuitamente sin aviso).
- Depende de: vendedores que publiquen sin rellenar el precio.
- Tratamiento: corregir en modernización (validación de precio vacío); el
  comportamiento de 0 wei está congelado en la red de caracterización.
- Decisión pendiente: — (el precio 0 explícito ya es legítimo según el
  negocio, acta P9; el precio VACÍO que publica gratis sin aviso es el
  defecto).
- Congelado en: test/caracterizacion/01-conversion-eth-wei.test.js y
  caso C5 del golden master (test/caracterizacion/master/).

## A-43 — La mutación local del Admin sin selección (index null) borra la última solicitud real de la lista

- Descripción: ejecución real de la transcripción de Admin.js:94-99 /
  107-112 con `index` en su valor inicial `null` (Admin.js:13): 
  `newArr[null] = newArr[newArr.length-1]` NO añade un índice, sino una
  propiedad NO índice llamada "null"; el `delete newArr[newArr.length-1]`
  y el recorte eliminan la ÚLTIMA solicitud real de la lista (y la copia
  del último queda en la propiedad oculta "null"). La SUPOSICIÓN del
  reconocimiento («añade una entrada null y después recorta, con
  resultado dependiente del motor», flujo-aplicacion 4.3 variante A) era
  incorrecta.
- Testigos: CÓDIGO ejecutado — test/caracterizacion/07-mutacion-lista-solicitudes.test.js
  («CONGELA comportamiento actual (A-43)»); Admin.js:13, 94-99, 107-112.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **BUG A SECAS** (un clic sin selección corrompe la lista
  local: pierde la última entrada aunque nada se haya enviado on-chain).
- Depende de: admins que usen los botones sin seleccionar solicitud.
- Tratamiento: corregir en modernización (guard de selección y aprobación
  por identidad, ya decidido en A-11); comportamiento congelado.
- Decisión pendiente: — (A-11 ya decidió aprobación por identidad).
- Congelado en: test/caracterizacion/07-mutacion-lista-solicitudes.test.js.

## A-44 — getBalance() NO devuelve las fees: devuelve TODO el balance del contrato (custodias incluidas), y las fees no tienen getter público

- Descripción: hallazgo de la ejecución real del bytecode en la red de
  caracterización on-chain (testigo CÓDIGO ejecutado en la EVM
  ethereumjs-vm 2.4.0, 2026-12-01). `getBalance()` (Marketplace.sol:625-631)
  devuelve `address(this).balance`: el ETH físico del contrato, que incluye
  las custodias abiertas de las deals, las fees acumuladas y los wei
  huérfanos del reparto 95/5 (A-10). Las fees de la variable `fees`
  (Marketplace.sol:36, declarada sin `public`) NO tienen getter: su único
 _manifestación observable_ es la transferencia de `ownerWithdrawal`
  (Marketplace.sol:223-230). Cualquiera que lea `getBalance()` como «fees
  del mercado» obtiene una cifra desfasada e inflada (con custodias de 2 ETH
  abiertas, `getBalance()` devolvió 4.2 ETH cuando las fees reales eran
  4 wei).
- Testigos: CÓDIGO ejecutado — test/caracterizacion/contrato/c05-retiro.test.js
  (aritmética exacta de custodias, fees y huérfanos) y
  c07-emergencia.test.js; Marketplace.sol:36, 223-230, 294-297, 625-631.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (semántica engañosa del getter + opacidad
  de las fees).
- Depende de: cualquier lector del contrato (UI, dashboards, auditorías)
  que interprete getBalance() como fees.
- Tratamiento: registrar tal cual (no corregir en esta fase); en
  modernización, exponer getter de fees o renombrar getBalance().
- Decisión pendiente: —
- Congelado en: test/caracterizacion/contrato/c05-retiro.test.js
  (balances wei a wei) y caso del golden master on-chain
  (test/caracterizacion/contrato/master-contrato/).

## A-45 — El retiro del VENDEDOR escribe la autorización del COMPRADOR (allowWithdrawalbyDataPurchaser = true en withdrawTransactionBalance)

- Descripción: hallazgo de la lectura + ejecución real (2026-12-01).
  `withdrawTransactionBalance` (Marketplace.sol:298) pone
  `allowWithdrawalbyDataPurchaser[buyer][id] = true` cuando retira el
  VENDEDOR. La autorización es conceptualmente del comprador
  (allowWithdrawal, Marketplace.sol:214-221); el retiro del vendedor la
  escribe por él. Efecto observable: una deal retirada por puerta 2 (los 5
  minutos, sin autorización) queda con el flag de autorización a true, y el
  estado on-chain ya no distingue una deal autorizada por el comprador de
  una retirada unilateralmente por el vendedor.
- Testigos: CÓDIGO — Marketplace.sol:298 (dentro de
  withdrawTransactionBalance); CÓDIGO ejecutado —
  test/caracterizacion/contrato/c05-retiro.test.js (puerta 2) y
  c04-entrega.test.js (idempotencia del flag).
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (escritura cruzada de estado; sin daño
  directo hoy porque el flag solo habilita la puerta 1 del propio vendedor,
  que ya retiró).
- Depende de: cualquier lógica futura que lea el flag como «el comprador
  aprobó» (p. ej. disputas, analítica, migraciones).
- Tratamiento: registrar tal cual; revisar en modernización al tocar el
  flujo de retiro.
- Decisión pendiente: —
- Congelado en: test/caracterizacion/contrato/c05-retiro.test.js y
  c04-entrega.test.js.

## A-46 — allowWithdrawal es idempotente: reautorizar prospera (reescritura del mismo valor)

- Descripción: hallazgo de la ejecución real (2026-12-01). Llamar
  `allowWithdrawal` dos veces NO revierte la segunda vez: el require solo
  exige `passwordSentbyDataOwner == true` (Marketplace.sol:218), que sigue
  cumplido; la segunda llamada reescribe `true` y emite el evento de nuevo.
  (Cotejo: `passwordUpload` SÍ revierte en el segundo envío,
  Marketplace.sol:197.)
- Testigos: CÓDIGO ejecutado — test/caracterizacion/contrato/c04-entrega.test.js
  («segunda autorización prospera (reescritura idempotente)»);
  Marketplace.sol:214-221.
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **INFORMATIVA** (asimetría menor con passwordUpload; sin
  daño observable).
- Depende de: —
- Tratamiento: congelado tal cual; sin acción prevista.
- Decisión pendiente: —
- Congelado en: test/caracterizacion/contrato/c04-entrega.test.js.

## A-47 — Tras destroyAndSend, TODAS las llamadas al contrato «prosperan» como no-ops silenciosos y las custodias son irrecuperables

- Descripción: hallazgo de la ejecución real (2026-12-01). Tras
  `destroyAndSend` (selfdestruct, Destructible.sol), la cuenta del contrato
  queda sin código y sin balance; cualquier llamada posterior —lectura o
  escritura, de quien sea— devuelve ÉXITO con retorno vacío sin hacer nada
  (la EVM ejecuta una cuenta vacía). La UI y cualquier integración seguirán
  obteniendo «éxito» de un contrato muerto, y los ETH en custodia que se
  drenaron no son reclamables por ningún procedimiento del sistema.
  Complementa la decisión de negocio del 2026-11-18 (A-34: retirar el
  freezer en modernización).
- Testigos: CÓDIGO ejecutado — test/caracterizacion/contrato/c07-emergencia.test.js
  («CONGELA comportamiento actual (A-47)»); Destructible.sol
  (installed_contracts/zeppelin/contracts/lifecycle/).
  DATOS: no disponible. NEGOCIO: no disponible (A-34 ya decidió retirarlo).
- Clasificación: **ACCIDENTAL** (semántica EVM post-destrucción con
  superfície de engaño para la UI).
- Depende de: que alguien llame al contrato después de su destrucción.
- Tratamiento: registrar tal cual; en modernización, al retirar el freezer
  (A-34), considerar una estrategia de aviso en la UI.
- Decisión pendiente: — (A-34).
- Congelado en: test/caracterizacion/contrato/c07-emergencia.test.js.

## A-48 — No existe lógica de calendario en el sistema: los plazos son segundos de bloque; no hay tratamiento de fin de mes ni bisiestos

- Descripción: verificación de cierre de la red de caracterización
  (2026-12-01). El sistema no contiene ningún código de calendario: los
  plazos on-chain son aritmética de segundos sobre `now` (timestamp de
  bloque; Marketplace.sol:35, 290, 310-311) y los plazos mostrados al
  usuario son divisiones enteras de milisegundos de época (Buyer.js:390,
  MyDeals.js:220). No existe tratamiento de fechas de calendario (fin de
  mes, bisiestos, zonas horarias) porque no hay ningún cálculo de fechas de
  calendario en el sistema. Se registra para cerrar la cuestión «¿qué pasa
  con las fechas fin de mes/bisiesto?» planteada en el reconocimiento: no
  hay superficie donde pueda ocurrir.
- Testigos: CÓDIGO — Marketplace.sol:35, 290, 310-311; Buyer.js:390;
  MyDeals.js:220; CÓDIGO ejecutado —
  test/caracterizacion/contrato/c01-roles.test.js (getTime = timestamp del
  bloque) y 04-cuenta-atras.test.js (divisiones enteras de época).
  DATOS: no disponible. NEGOCIO: no disponible.
- Clasificación: **INFORMATIVA** (ausencia, no defecto).
- Depende de: —
- Tratamiento: registrar tal cual; si modernización introduce plazos
  calendario, habrá que diseñarlo desde cero.
- Decisión pendiente: —
- Congelado en: test/caracterizacion/contrato/c01-roles.test.js y
  04-cuenta-atras.test.js.

## A-49 — La documentación fundacional promete más de lo que el sistema implementa

- Descripción: hallazgo de 2026-12-01 al incorporar al paquete los dos
  documentos fundacionales (whitepaper `CypherDream_v3.pdf` y complemento
  `CurrentState_and_Limitations_v3.pdf`, transcritos en
  `whitepaper.md` y `estado-y-limitaciones.md`). El whitepaper promete
  «tokens in custody are given automatically to the corresponding good
  actor» ante conflictos (§3.1) y pago «in exchange of Ether (ETH) or any
  other created ERC20 token» (Abstract). El sistema real no implementa
  ninguna de las dos: con clave errónea el comprador pierde el dinero
  (A-01) y solo se paga en ETH. MATIZACIÓN del propio fundador: su
  complemento ya reconocía los límites — «the smart contract reach is
  limited against some situations», con reputación, ban y verificación de
  validez como trabajo pendiente (Limitaciones §6) — y la resolución
  automática era aspiración, no conducta. La hoja de ruta fundacional
  (servicios científicos, ERC-20, ICO, testnet) llevó ~8 años sin
  ejecutarse (testimonio del titular, 2026-12-01: «era el vigente cuando
  se desarrolló el proyecto, hace 8 años. No se ha vuelto a desarrollar
  nada desde entonces»). Dato histórico de rendimiento registrado por el
  fundador: cifrado+subida de un fasta de 33 GB en 6 h y descarga en 3 h
  30 min en hardware de ~2010 (CurrentState §Testing); respalda la receta
  de troceado congelada en S-07. Testimonio adicional del fundador sobre
  los formularios: «Genomics and DICOM (and they probably don't have much
  sense)» (Limitaciones §4) — contexto para S-02/S-06.
- Testigos: DOCUMENTO — whitepaper §3.1 y Abstract (transcripción
  specs/000-reconocimiento/whitepaper.md); CurrentState_and_Limitations
  §5.2, §Limitaciones 1/4/6/7 y §Testing, §Further developments
  (transcripción specs/000-reconocimiento/estado-y-limitaciones.md);
  CÓDIGO — A-01 ( Buyer.js:32, 175, 362-365; Marketplace.sol:310),
  A-24 (MyERC721 no usado), S-03 FR-010 (solo ETH, precio en wei).
  DATOS: no disponible. NEGOCIO: titular, 2026-12-01 (validez histórica
  del whitepaper; servicios científicos fuera de la modernización).
- Clasificación: **INFORMATIVA** (divergencia documental fundacional, ya
  reconocida en parte por el propio fundador; sin conducta a corregir
  más allá de las anomalías ya registradas).
- Depende de: A-01 (rechazo inalcanzable), A-24 (tokenización cerrada),
  P2 (sistema de validación, diseño pendiente).
- Tratamiento: registrar tal cual. Cierres cruzados: ERC-20/ICO → A-24
  (fuera de hoja de ruta); testnet → estrategia en dos fases (acta de
  cierre §1.2); servicios científicos → DECISIÓN DEL NEGOCIO
  (testimonio del titular, 2026-12-01): descrito pero no implementado,
  NO va en la modernización; solo en una ampliación futura del proyecto;
  resolución automática «buen actor» → sistema de validación P2, sin
  diseño aún.
- Decisión pendiente: — (todas cerradas; la de servicios científicos se
  cerró con esta entrada).
- Congelado en: — (documento; sin comportamiento ejecutable).

## A-50 — El cliente nuevo no reacciona al cambio de cuenta de la cartera

- Descripción: hallazgo del 2026-12-03 durante la demo manual de la
  Fase 1 (checklist de specs/012-acceso-roles-personal/demo-fase-1.md
  §4). Con MetaMask conectada al sitio y la sesión iniciada con la
  cuenta #0, al cambiar la cuenta activa a la #1 y recargar la página,
  la app sigue mostrando «Connected as 0xf39f…» (sesión del admin): la
  sesión se ancla a accounts[0] de eth_requestAccounts y no escucha el
  evento accountsChanged; cuenta y roles solo se leen al cargar la
  página. Además, MetaMask concede el permiso por sitio+cuenta: si la
  primera conexión fue con #0, recargar no vuelve a preguntar y la app
  recibe #0 aunque la cuenta activa sea otra. Superable sin tocar
  código: en MetaMask, sitios conectados → localhost:5173 → desconectar
  el sitio (o dejar marcada solo la cuenta deseada) y recargar. Con ese
  ajuste se completó la verificación del flujo comprador→vendedor.
- Testigos: CÓDIGO — client-v2/src/lib/web3.ts:45 (eth_requestAccounts),
  web3.ts:60 (account: accounts[0]); client-v2/src/session.tsx:32-40
  (conexión única al montar, sin listener), session.tsx:44-54 (sesión
  construida una vez). REPRODUCCIÓN — 2026-12-03: cuenta activa de
  MetaMask #1 (0x70997970…79C8) tras recargar, la página sigue en
  «Connected as 0xf39f…92266». DATOS: no disponible. NEGOCIO: titular,
  2026-12-03 (reprodujo el caso, aplicó el ajuste de permisos y
  confirmó el flujo).
- Clasificación: **BUG A SECAS** (descuido de UX del cliente nuevo; el
  cambio de cuenta en caliente no estaba definido en la spec de destino
  specs/012-acceso-roles-personal).
- Depende de: —
- Tratamiento: corrección en modernización (listener accountsChanged y
  gestión de permisos por cuenta). La Fase 1 está cerrada y la
  corrección no estaba en su spec: exige decisión de alcance en el
  módulo de cliente que corresponda. No bloquea la demo (superable
  ajustando permisos).
- Decisión pendiente: — (corrección técnica clara; alcance por decidir).
- Congelado en: — (comportamiento del cliente nuevo; el árbitro de
  caracterización no cubre client-v2).
- **Actualización 2026-12-07 (Fase 12, `specs/023-deuda-cliente-nuevo/`)**:
  CORREGIDA. La sesión escucha `accountsChanged`/`chainChanged` y se refresca
  con `eth_accounts` sin volver a pedir permiso
  (`client-v2/src/lib/web3.ts`, `client-v2/src/session.tsx`); si no hay cuenta
  permitida queda en solo lectura. Tests: `web3.test.ts`, `session.test.tsx`.

---

## A-51 — El badge «Failed» del outbox persiste tras una mutación rechazada

- Descripción: hallazgo del 2026-12-05 durante la validación manual de
  S-02 (T5.2). Al intentar retirar un dataset con una compra abierta, la
  transacción revierte (P10) y `useCatalogMutations` marca como `failed`
  la entrada del outbox de ese dataset. `useSellerDatasets` toma la
  entrada del outbox más reciente para pintar el badge y `useOutboxSync`
  ignora las entradas `failed`, de modo que el dataset sigue mostrando
  «Failed» indefinidamente aunque la cadena y el índice estén
  sincronizados. No hay acción de descarte ni de reintento en la UI,
  aunque `pruebas-ui.md` §5 afirma que «se puede reintentar». Se
  reproduce con el dataset `0x1111…` de #1 tras T5.2: fila *Active* y
  precio on-chain correctos, índice al día (4 eventos aplicados) y badge
  `Failed`.
- Testigos: CÓDIGO — client-v2/src/hooks/useCatalogMutations.ts:107-110
  (`markFailure` ante cualquier error, incluido el revert de
  `estimateGas`); client-v2/src/lib/outbox.ts:249 (estado `failed`);
  client-v2/src/hooks/useOutboxSync.ts:142 (las entradas `failed` se
  saltan); client-v2/src/hooks/useSellerDatasets.ts:62-92 (la entrada más
  reciente del outbox decide el badge); pruebas-ui.md §5. REPRODUCCIÓN —
  2026-12-05, T5.2 con #1 y compra abierta: `Remove` revierte; la fila
  sigue *Active* y aparece `Failed` con el índice sincronizado. DATOS: no
  disponible. NEGOCIO: no disponible (hallazgo técnico de la validación
  manual de S-02, 2026-12-05).
- Clasificación: **BUG A SECAS** (UX del cliente nuevo; no afecta a la
  cadena ni al índice).
- Depende de: —
- Tratamiento: corregir en modernización (no adjuntar al dataset las
  entradas de mutaciones que no llegaron a enviarse, o añadir
  descarte/reintento explícito). Mientras tanto, se limpia borrando
  `cypherdream.catalog.outbox.v1` en `localStorage`.
- Decisión pendiente: — (corrección técnica clara; alcance por decidir).
- Congelado en: — (comportamiento del cliente nuevo; el árbitro de
  caracterización no cubre client-v2).
- **Actualización 2026-12-07 (Fase 12, `specs/023-deuda-cliente-nuevo/`)**:
  CORREGIDA. Si la transacción no llega a enviarse (rechazo de la cartera o
  `estimateGas` revertido), el draft del outbox se descarta
  (`client-v2/src/hooks/useCatalogMutations.ts`,
  `client-v2/src/lib/outbox.ts`); solo una tx emitida y fallida queda como
  `failed`. Tests: `useCatalogMutations.test.tsx`, `outbox.test.ts`.

---

## A-52 — El badge «Pending index» no distingue un dataset que va a sincronizarse de uno que nunca podrá

- Descripción: hallazgo del 2026-12-06 durante la validación manual de
  S-07 (T5). El catálogo de S-02 es un índice derivado que solo recibe
  los eventos firmados que emite este cliente (outbox). Un dataset
  registrado on-chain fuera de ese flujo (o cuyo outbox se borró) no
  tiene entrada en el outbox y nunca se enviará al catálogo. Aun así, la
  UI lo etiqueta igual que un pendiente real: con `entry` indefinido e
  `indexed=false`, `resolveIndexSyncState` cae a «pending», de modo que
  *My datasets* muestra «Pending index» indefinidamente. En la demo, la
  cuenta vendedora 0x7099…79C8 tenía 11 datasets on-chain
  (`getOwnerDatasetsList`) y la tabla `datasets` del catálogo solo
  contenía 3 filas (dos IDs sintéticos de pruebas, 0x1111… y 0x3333…, y
  la recién publicada 0x7edc…); los 10 datasets on-chain restantes
  aparecieron como «Pending index» sin que exista ningún mecanismo que
  vaya a indexarlos.
- Testigos: CÓDIGO — client-v2/src/lib/outbox.ts:247-262
  (`indexSyncState` devuelve `null` si no hay entrada;
  `resolveIndexSyncState` cae a `"pending"` cuando no está indexado);
  client-v2/src/hooks/useSellerDatasets.ts:88-93
  (`indexState: resolveIndexSyncState(entry, indexed)`). DATOS —
  2026-12-06: `getOwnerDatasetsList(0x7099…)` = 11 IDs; tabla `datasets`
  = 3 IDs (0x1111…, 0x3333…, 0x7edc…). NEGOCIO: no disponible (hallazgo
  técnico de la validación manual de S-07, 2026-12-06).
- Clasificación: **BUG A SECAS** (UX del cliente nuevo; no afecta a la
  cadena ni al índice).
- Depende de: —
- Tratamiento: corregir en modernización (un estado distinto para
  datasets sin entrada en el outbox, p. ej. «Not indexed / External», o
  un *backfill* cadena→catálogo si el negocio lo decide). Mientras
  tanto, se documenta en la validación que esos datasets previos no
  forman parte del flujo de catálogo.
- Decisión pendiente: — (la corrección de la etiqueta es técnica; un
  indexador de *backfill* sería decisión de negocio).
- Congelado en: — (comportamiento del cliente nuevo; el árbitro de
  caracterización no cubre client-v2).
- **Actualización 2026-12-07 (Fase 12, `specs/023-deuda-cliente-nuevo/`)**:
  CORREGIDA (etiqueta). Un dataset sin entrada de outbox y sin fila en el
  índice muestra «Not indexed» (`client-v2/src/lib/outbox.ts`,
  `IndexSyncBadge.tsx`); si el índice no responde se conserva «Pending index»
  (estado desconocido). Un *backfill* cadena→catálogo sigue siendo decisión de
  negocio y no se implementa. Tests: `outbox.test.ts`,
  `useSellerDatasets.test.tsx`, `IndexSyncBadge.test.tsx`.

---

## A-53 — Cancelar una subida deja el directorio MFS parcial en Kubo

- Descripción: hallazgo del 2026-12-06 durante la validación manual de
  S-07 (T8). Al cancelar un job en curso, el pipeline marca `cancelled`
  y borra el registro del job en IndexedDB, pero **no** elimina el
  directorio de trabajo MFS `/dataset-<id>`: las partes ya escritas
  quedan huérfanas en Kubo (sin referencia y no reanudables). En la
  finalización normal sí se limpia tras el pin.
- Testigos: CÓDIGO — client-v2/src/lib/dataset-pipeline.ts:409-415 (el
  catch de cancelación hace `store.delete` sin `removeDirectory`);
  client-v2/src/lib/dataset-pipeline.ts:383-392 (limpieza solo tras el
  pin). DATOS — 2026-12-06, T8.1: cancelado con 5 partes escritas; MFS
  `/dataset-86c2f578…` persistió con 5 ficheros (~150 MB) y hubo 0
  peticiones `files/rm` tras la cancelación. NEGOCIO: no disponible
  (hallazgo técnico de la validación de S-07).
- Clasificación: **BUG A SECAS** (fuga de almacenamiento del cliente
  nuevo; no afecta a la cadena).
- Depende de: —
- Tratamiento: corregir en modernización con un `removeDirectory`
  *best-effort* en el catch de cancelación (ignorando errores si Kubo no
  responde).
- Decisión pendiente: — (corrección técnica clara).
- Congelado en: — (cliente nuevo; el árbitro no cubre client-v2).
- **Actualización 2026-12-07 (Fase 12, `specs/023-deuda-cliente-nuevo/`)**:
  CORREGIDA. El `catch` de cancelación hace `removeDirectory` *best-effort*
  (timeout y sin la señal ya abortada), de modo que un fallo de Kubo no
  enmascara la cancelación (`client-v2/src/lib/dataset-pipeline.ts`). Test:
  `dataset-pipeline.test.ts`.

---

## A-54 — Cortar Kubo a mitad de una parte cuelga la petición en el proxy de desarrollo

- Descripción: hallazgo del 2026-12-06 durante T6. Si Kubo se detiene
  mientras el proxy de Vite reenvía una parte, el navegador no recibe un
  error rápido: la petición queda pendiente hasta
  `PART_UPLOAD_TIMEOUT_MS` (120 s) y la UI mantiene el botón bloqueado.
  Una petición **nueva** con Kubo ya caído sí falla rápido (el proxy
  devuelve 500 vacío en ~9 ms). Es un artefacto del proxy de desarrollo;
  no aplica al despliegue de producción (mismo-origen servido por el
  frontend, sin proxy de Vite).
- Testigos: CÓDIGO — client-v2/src/lib/dataset-config.ts:6
  (`PART_UPLOAD_TIMEOUT_MS = 120_000`). DATOS — 2026-12-06: parada de
  `cd2-kubo` a mitad de parte; UI bloqueada ~2 min; petición posterior
  con Kubo caído devolvió 500 en 8,6 ms. NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (entorno de desarrollo).
- Depende de: —
- Tratamiento: documentar; si se quiere robustez en dev, abortar la
  petición cuando el proxy detecte `ECONNREFUSED`/`ECONNRESET` en lugar
  de esperar al timeout.
- Decisión pendiente: —
- Congelado en: — (proxy de desarrollo; el árbitro no lo cubre).
- **Actualización 2026-12-07 (Fase 12, `specs/023-deuda-cliente-nuevo/`)**:
  DOCUMENTADA, sin cambio de código. Es un artefacto del proxy de desarrollo de
  Vite; en producción no hay proxy y la petición falla directamente. Si se
  quiere robustez en desarrollo, se puede abortar al detectar
  `ECONNREFUSED`/`ECONNRESET` (fuera de alcance de la Fase 12).

---

## A-55 — `passwordUpload` no liga el IV ni la clave al dataset: acepta cualquier secreto para cualquier compra

- Descripción: hallazgo del 2026-12-06 durante la validación manual de
  S-05 (T1/T4). `passwordUpload` guarda las cadenas `IV`/`key` que envía
  el vendedor **sin comprobar que descifran el dataset** ni que
  correspondan a esa compra: los únicos requisitos son `onlyDataOwner`,
  que no se haya entregado ya y que no esté rechazada. Un vendedor puede
  entregar el secreto equivocado (o el de otro dataset) y el comprador
  paga y recibe material inservible. Además, `rejectPassword` fija
  `rejected=true` de forma permanente y borra las cadenas almacenadas, de
  modo que una compra rechazada no puede volver a entregarse (enlaza con
  A-01; el cliente nuevo no expone `rejectPassword`).
- Testigos: CÓDIGO — blockchain/contracts/Marketplace.sol:269-279
  (`passwordUpload`: solo `onlyDataOwner`/no entregado/no rechazado; guarda
  `IV`/`key` tal cual); blockchain/contracts/Marketplace.sol:281-290
  (`rejectPassword` fija `rejected=true` y borra `encryptedIV`/
  `encryptedKey`); client-v2/src/hooks/useDeliverKeys.ts:66-84 (el cliente
  cifra lo que teclea el vendedor y lo sube sin verificar que descifra el
  dataset); specs/018-entrega-claves-recuperacion/contracts/delivery-format.md
  §7 (dos entregas del mismo secreto producen sobres distintos). DATOS —
  2026-12-06, bloques 61 y 62: el bloque 61 (tx
  `0xbbe43f…c26147e`) entregó a la compra `0x2654…eeee` las claves
  correctas de **otro** dataset (`0xd67f…79e5`, entregada en el bloque 62,
  tx `0x6156a2…f48629c`); el contrato aceptó ambos sobres (`encIV` 148,
  `encKey` 168) pese a que en el bloque 61 el IV/clave no descifraban ese
  dataset. NEGOCIO: no disponible (hallazgo técnico de la validación de
  S-05).
- Clasificación: **PENDIENTE** (coincide con A-14; requiere decisión de
  negocio sobre el compromiso verificable del secreto).
- Depende de: A-01, A-14.
- Tratamiento: documentar (el comportamiento contractual está congelado en
  c04-entrega/c06-recuperación). En evolución: publicar un compromiso
  verificable del secreto en la entrega (hash del IV/clave o del
  ciphertext) y/o exponer `rejectPassword`, validando que el secreto
  descifra el dataset antes de darlo por entregado.
- Decisión pendiente: ¿se exige un compromiso verificable del secreto en la
  entrega? (negocio).
- Congelado en: c04-entrega (RN-22/24/25/26) y c06-recuperación (RN-35) —
  el árbitro fija que `passwordUpload` guarda el secreto sin validarlo.

---

## A-56 — La clave pública se registra desde un hash sin `chainId`: la entrega cifra a una clave que nadie controla

- Descripción: hallazgo del 2026-12-06 durante T4 de S-05. Al comprar, el
  cliente nuevo auto-registra la clave pública recuperándola de la firma
  de la propia transacción de compra. En el navegador, `tx.chainId` llegó
  nulo y la reconstrucción omitió el `chainId`, de modo que el hash sin
  firmar (EIP-155) era distinto y se recuperó una clave pública
  **válida pero equivocada**: la entrega (S-05) cifra el IV y la clave a
  esa clave, que no corresponde a la cartera del comprador, y el
  descifrado falla siempre ("wrong key or corrupted data"). Afecta a todo
  comprador que se auto-registra desde el navegador. Como
  `registerPublicKey` es de un solo uso, las cuentas ya registradas con la
  clave errónea quedan inservibles en este despliegue.
- Testigos: CÓDIGO — client-v2/src/lib/purchase.ts:88-105 (reconstrucción
  con `chainId: tx.chainId ?? undefined`); client-v2/src/lib/purchase.test.ts:76-96
  (el test solo cubría `Transaction.from`, que siempre trae `chainId`).
  DATOS — 2026-12-06: #3 (compra `0x95ee95df…25ce`, bloque 59) → recuperando
  con `chainId=31337` da `0420b871…` (la real), sin `chainId` da
  `04a09f37…` = la registrada (bloque 60, tx `0x5798f1b0…a2f`); #4
  (compra `0x4c88a0e6…710a`, bloque 63) → con `chainId` da `04bf6ee6…`,
  sin `chainId` da `0460f0af…` = la registrada (bloque 64, tx
  `0x4c7ac7e9…a5b`). NEGOCIO: no disponible (hallazgo técnico de la
  validación de S-05).
- Clasificación: **BUG A SECAS** (rompe por completo la entrega de claves
  del cliente nuevo).
- Depende de: A-02.
- Tratamiento: **corregido 2026-12-06** (aprobado por el usuario, "esto
  tiene que funcionar"): `publicKeyFromSignedTransaction` recibe un
  `fallbackChainId` y falla en voz alta si no hay `chainId`; la compra
  usa `tx.chainId ?? provider.getNetwork().chainId`. Tests de regresión
  añadidos (client-v2/src/lib/purchase.test.ts:98-158). Suite client-v2
  311/311; `tsc -b` limpio.
- Decisión pendiente: — (corrección técnica clara y aprobada).
- Congelado en: — (cliente nuevo; el árbitro no cubre client-v2).

---

## A-57 — «Collecting…» se marca en todas las ventas a la vez al pulsar *Collect* en una

- Descripción: hallazgo del 2026-12-06 durante T2 de S-05. `SellerSalesList`
  llamaba a `useWithdrawSale()` una sola vez y compartía su mutación entre
  todas las filas, así que al pulsar *Collect* en una venta **todas** las
  filas cobrables mostraban «Collecting…» (y el aviso de éxito/error salía
  una sola vez al pie). El cobro real sólo afectaba a la fila pulsada; era
  un fallo de estado de la UI que confundía sobre qué venta se estaba
  cobrando.
- Testigos: CÓDIGO — client-v2/src/components/catalog/SellerSalesList.tsx
  (antes: `useWithdrawSale()` a nivel de lista; ahora: una mutación por
  fila en `SellerSaleRow`, :23-24). DATOS — 2026-12-06: con dos filas de #3
  (`0xe1a16671…` y `0xac017b27…`, ambas «Authorized by buyer», 0.02 ETH)
  el operador pulsó *Collect* en una y ambas pasaron a «Collecting…».
  NEGOCIO: no disponible (hallazgo técnico de la validación de S-05).
- Clasificación: **BUG A SECAS** (estado de UI; no afecta a la cadena).
- Depende de: —
- Tratamiento: **corregido 2026-12-06**: cada `SellerSaleRow` crea su propia
  mutación, de modo que «Collecting…» y los avisos quedan aislados por fila.
  Test de regresión en client-v2/src/components/catalog/SellerSalesList.test.tsx:184
  (dos filas, sólo una «Collecting…»). Suite client-v2 312/312; `tsc -b`
  limpio.
- Decisión pendiente: — (corrección técnica clara).
- Congelado en: — (cliente nuevo; el árbitro no cubre client-v2).

---

## A-58 — Búsqueda sin criterios: el cliente nuevo navega el catálogo activo con paginación en vez de devolver vacío

- Descripción: la spec inversa S-06 (`specs/006-busqueda-indice-catalogo/spec.md`,
  RN-39/40) congela que con **cero criterios** los dos modos devuelven vacío
  (test `02-busqueda`). El Marketplace moderno es «búsqueda y navegación de
  catálogo»; con el formulario vacío el usuario espera ver el catálogo, no una
  página en blanco. Decisión de negocio: en el **cliente NUEVO**, sin criterios
  se muestran los datasets **activos** del tipo elegido, **paginados**, y al
  introducir criterios se van filtrando los resultados. La propiedad de RN-40
  (convergen con ≤1 criterio, divergen con 2+) se CONSERVA: con 0 y con 1 los
  dos modos coinciden; el único cambio es el valor absoluto del caso «0
  criterios» (de vacío a catálogo paginado), y solo en el cliente moderno.
- Testigos: CÓDIGO — test/caracterizacion/02-busqueda-parcial-total.test.js:55-66
  (0 criterios ⇒ parcial y total devuelven `[]`);
  specs/006-busqueda-indice-catalogo/spec.md:32,87 (criterio de convergencia con
  0-1 y «0 criterios → vacío»); specs/019-busqueda-indice-catalogo/spec.md
  (S-06, FR de navegación paginada). NEGOCIO — titular del repositorio,
  decisión del **2026-12-06** en la sesión de arranque de S-06: «Mostrar los
  registros, con paginación es posible? Y cuando ponga criterios, que se vayan
  filtrando los resultados».
- Clasificación: **INTENCIONAL** (decisión de negocio; navegación de catálogo).
- Depende de: RN-39/40 (semántica de los dos modos de búsqueda), A-20 (cerrada:
  los dos modos son correctos).
- Tratamiento: implementar en el cliente NUEVO con paginación; el test
  `02-busqueda` del LEGADO **no cambia** (sigue congelando «vacío») y el árbitro
  permanece **235/235**. La semántica total (intersección) / parcial (unión) y
  la igualdad exacta sin normalización se preservan para ≥1 criterio.
- Decisión: **2026-12-06**, titular del repositorio, confirmada en conversación
  de arranque de S-06 («continuar con la modernización de búsqueda»).
- Congelado en: — (cliente nuevo; el árbitro cubre el cliente legado).

---

## A-59 — Metadatos estándar ricos (Phenopackets/MIxS/LOINC) diferidos a la evolución del producto

- Descripción: la decisión de stack §5 fija que los metadatos del catálogo
  adoptan estándares del sector y menciona **Phenopackets/MIxS** para la
  genómica (`decisiones-de-diseno-stack.md:111`); el plan de modernización
  menciona **LOINC** en la Fase 8 (`plan-de-modernizacion.md:69`). La
  implementación de S-02/S-06 modela solo el subconjunto mínimo ya mapeado
  (GA4GH BAM/CRAM/VCF, FHIR AdministrativeGender/Device, DICOM XR/PET, SNOMED CT
  Leg/Pancreas; `client-v2/src/lib/catalog-metadata.ts:9-74`) y **no** incluye
  Phenopackets, MIxS ni LOINC. No hay spec, tarea, modelo de datos ni campo de
  búsqueda para ellos.
- Testigos: CÓDIGO — `client-v2/src/lib/catalog-metadata.ts:9-16` (genómica:
  `format`/`sex`/`age`/`country`) y `:64-74` (DICOM/SNOMED/Device);
  `specs/014-catalogo-publicacion-precio/research.md:100-107` (mapeo real sin
  LOINC/Phenopackets). DOCUMENTO — `decisiones-de-diseno-stack.md:111`
  (Phenopackets/MIxS objetivo), `:121-124` (los metadatos ricos viven dentro del
  dataset; el índice guarda campos de búsqueda + JSONB) y
  `plan-de-modernizacion.md:69` (LOINC en Fase 8). NEGOCIO — titular del
  repositorio, decisión del **2026-12-07**: incluir este tipo de esquemas o
  modelos estándar en la fase de evolución del producto, no en la modernización.
- Clasificación: **PENDIENTE** (alcance futuro; no es un defecto del
  comportamiento actual).
- Depende de: decisión de stack §5 (metadatos estándar), RN-38 (taxonomías
  cerradas), S-02 (publicación) y S-06 (búsqueda), ya cerrados con el subconjunto
  mínimo.
- Tratamiento: **diferir a la evolución del producto**. La modernización no
  cambia el modelo de metadatos; el índice sigue siendo un catálogo de venta
  (campos de búsqueda + JSONB). La adopción de Phenopackets/MIxS/LOINC (y el
  enriquecimiento FHIR ImagingStudy/Device) exigirá decisión de negocio y spec
  propia en el backlog de evolución, con su migración y, si aplica, campos de
  búsqueda. Ver `backlog-evolucion.md` §2.
- Decisión: **2026-12-07**, titular del repositorio (conversación de cierre de
  S-06): «pon este tipo de inclusión de esquemas o modelos estándar para la fase
  de evolución del producto».
- Congelado en: —

---

## A-60 — `npm run deploy` despliega en la red en proceso, no en el nodo local documentado

- Descripción: `blockchain/package.json:8` define `deploy` como
  `hardhat run scripts/deploy.ts` **sin `--network`**, y
  `blockchain/hardhat.config.ts:20-23` solo declara la red `hardhat` (en
  proceso). Hardhat usa por defecto esa red efímera, así que el comando
  presentado como despliegue local (`AGENTS.md:76`; quickstarts de 011 y 020)
  **no despliega en el `npx hardhat node`** de `127.0.0.1:8545`, sino en una
  cadena en memoria que desaparece al terminar el proceso. La dirección
  impresa coincide (`0x5FbDB…0aa3`) porque es el primer despliegue de una
  cadena limpia, lo que oculta la discrepancia.
- Testigos: CÓDIGO — `blockchain/package.json:8` (script sin `--network`) y
  `blockchain/hardhat.config.ts:20-23` (solo red `hardhat`). DOCUMENTO —
  `AGENTS.md:76` y `specs/020-emergencia-ciclo-vida/quickstart.md:60-64`
  presentan `npm run deploy` como despliegue en el nodo local; también
  `specs/011-entorno-modernizacion/quickstart.md:54`. DATOS — 2026-12-07: tras
  `npm run deploy`, `eth_getCode` del contrato en el nodo (`127.0.0.1:8545`)
  devolvió `0x` y `eth_blockNumber` `0x0`; con
  `npx hardhat run scripts/deploy.ts --network localhost` quedó bytecode en
  `8545` (bloque `0x1`). NEGOCIO: no disponible.
- Clasificación: **ACCIDENTAL** (herramienta/documentación).
- Depende de: —
- Tratamiento: registrar; no corregir en esta fase. La forma correcta de
  desplegar en el nodo es `npx hardhat run scripts/deploy.ts --network
  localhost` (o añadir `--network localhost` al script y/o corregir los
  quickstarts). Es una corrección técnica de herramienta/documentación, no un
  cambio de comportamiento; su alcance (script frente a quickstarts ya
  cerrados) queda por decidir.
- Decisión pendiente: — (corrección técnica; alcance por decidir).
- Congelado en: — (herramienta de despliegue; el árbitro no ejecuta
  `deploy.ts`).

---

## Tabla resumen

> **Nota 2026-11-18**: esta tabla refleja el estado ANTES de la entrevista
> del 2026-11-18 (se conserva como foto histórica). Las decisiones
> pendientes que muestra quedaron resueltas, aplazadas o descartadas en la
> entrevista; el estado vigente de cada entrada es el de su línea
> «Actualización 2026-11-18» y del acta `entrevista-negocio.md`.

| ID | Clasificación | Tratamiento | Decisión pendiente |
|----|---------------|-------------|--------------------|
| A-01 | BUG A SECAS | corregir en EVOLUCIÓN (custodia/disputas); fuera de la modernización (2026-12-06) | política de disputas (negocio) |
| A-02 | BUG A SECAS | corregir en modernización | ¿DICOM vivo o en desuso? (negocio) |
| A-03 | BUG A SECAS | corregir + limpieza retroactiva a decidir | purga de deals fantasma (negocio) |
| A-04 | ACCIDENTAL | documentar; verificar on-chain en modernización | ¿Firebase sigue siendo fuente de pago? (negocio) |
| A-05 | ACCIDENTAL | corregir en modernización | ¿rotar credenciales ya? (negocio) |
| A-06 | ACCIDENTAL | corregir en modernización | arqueología índice↔cadena (negocio/datos) |
| A-07 | BUG HISTÓRICO CON DEPENDIENTES | corregir (alinear doc y contrato) | política real de plazos y disputas (negocio) |
| A-08 | ACCIDENTAL | corregir en modernización | ¿precio mínimo? (negocio) |
| A-09 | ACCIDENTAL | corregir en modernización | ¿venta del mismo CID por varios? (negocio) |
| A-10 | ACCIDENTAL | documentar; recalcular en modernización | — |
| A-11 | PENDIENTE | documentar | ¿aprobación por posición o por dirección? (negocio) |
| A-12 | ACCIDENTAL | tests de caracterización en modernización | — |
| A-13 | ACCIDENTAL | cerrada en Fase 11 (audit registrado, 022 T005); deuda restante a evolución | — |
| A-14 | PENDIENTE | documentar | ¿flujo manual de claves aceptado? (negocio) |
| A-15 | PENDIENTE | documentar | ¿para qué era la seed? (negocio) |
| A-16 | ACCIDENTAL | corregir (cosmético) | — |
| A-17 | ACCIDENTAL | corregir en modernización | — |
| A-18 | BUG A SECAS | corregir (mensajes/red) | — |
| A-19 | BUG A SECAS | corregir (retirar o cablear) | — |
| A-20 | PENDIENTE | documentar | ¿semántica y nombres de cada modo? (negocio) |
| A-21 | PENDIENTE | documentar | ¿rol productivo de server.js? (negocio) |
| A-22 | ACCIDENTAL | unificar en modernización | — |
| A-23 | ACCIDENTAL | conversión exacta en modernización | — |
| A-24 | PENDIENTE | documentar | ¿MyERC721 y tokenización? (negocio) |
| A-25 | ACCIDENTAL | utilidad única en modernización | — |
| A-26 | ACCIDENTAL | corregir en modernización | — |
| A-27 | ACCIDENTAL | componente único en modernización | — |
| A-28 | ACCIDENTAL | documentar; borrado en modernización | — |
| A-29 | ACCIDENTAL | documentar; borrado en modernización | — |
| A-30 | ACCIDENTAL | corregir en modernización | — |
| A-31 | ACCIDENTAL | documentar; retirada a decidir | ¿conservar test histórico? (negocio) |
| A-32 | PENDIENTE | especificar tal cual si se confirma | confirmación de reglas (negocio) |
| A-33 | PENDIENTE | especificar tal cual si se confirma | confirmación + RN-20 + orden refund (negocio) |
| A-34 | PENDIENTE | especificar tal cual si se confirma | confirmación + ¿conservar destroy? (negocio) |
| A-35 | PENDIENTE | documentar | ¿red de destino? (negocio) |
| A-36 | PENDIENTE | documentar | ¿nodo 209.250.245.197 fue producción? (negocio) |
| A-37 | PENDIENTE | documentar; asignar responsables | responsables de las advertencias (negocio) |
| A-38 | PENDIENTE | documentar | ¿equipo original y repo previo? (negocio) |
| A-39 | INTENCIONAL | especificar tal cual | — |
| A-40 | INTENCIONAL | especificar tal cual | — |
| A-41 | ACCIDENTAL | corregir en modernización | ¿doble rol visible? (negocio) |

## Lista de clasificaciones PENDIENTES (agenda de la próxima conversación con el negocio)

> **Estado a 2026-12-01** (acta `acta-cierre-pendientes.md`): la lista
> queda **VACÍA**. Las cuatro entradas vigentes de la entrevista del
> 2026-11-18 (A-24, A-35, A-37 y la mitad humana de A-38) se cerraron en
> la conversación de cierre, junto con las cinco preguntas nuevas de la
> ronda anterior (índice Firebase extinto, clúster IPFS extinto, rotación
> de credenciales decidida como «rotación total en el corte»,
> apelación de disputas abierta para diseño, prohibición admin-vendedor
> decidida en la concesión). Las anomalías A-42 a A-48 quedaron
> ratificadas sin objeción.
>
> Lo que queda ya NO requiere negocio: son decisiones de DISEÑO de
> modernización (red de la fase de pruebas, base de datos índice nueva,
> sistema de validación y su apelación, almacenamiento IPFS) y tareas
> técnicas no bloqueantes. La tarea `npm audit` (A-13) se ejecutó y cerró
> en la Fase 11 (`specs/022-gobernanza-corte-cierre/tasks.md` T005).
>
> **Actualización 2026-12-01 (A-49)**: registrada la divergencia
> documental fundacional (whitepaper) sin pendiente de negocio nuevo;
> la cuestión de los servicios científicos quedó cerrada el mismo día
> (fuera de la modernización, solo en ampliación futura). La lista
> PENDIENTE sigue VACÍA.

---

**Historial de esta sección** (conservado por trazabilidad): la lista
estuvo vacía tras la constitución (2026-11-17), se pobló con 13
cuestiones, la entrevista del 2026-11-18 la dejó en 4 + 5 preguntas
nuevas, y la conversación de cierre del 2026-12-01 la dejó vacía.
