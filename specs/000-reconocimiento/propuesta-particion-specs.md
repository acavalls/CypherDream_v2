# Propuesta de partición del sistema en specs formales — Reconocimiento (000)

> Fecha: 2026-12-01. Estado: **APROBADA por el negocio (titular del
> repositorio) el 2026-12-02**, como primer hito de la Fase 0 del plan de
> modernización (`plan-de-modernizacion.md`).
>
> Precondición verificada: la lista PENDIENTE del registro de anomalías
> está **VACÍA** a 2026-12-01 (acta `acta-cierre-pendientes.md`: se
> cerraron A-24, A-35, A-37, la mitad humana de A-38 y las cinco preguntas
> de la ronda anterior; A-42..A-48 ratificadas sin objeción).
>
> Fuentes: los nueve artefactos de `specs/000-reconocimiento/` (mapa,
> reglas, flujo, anomalías, riesgos, memoria, entrevista, acta de cierre,
> contradicciones 01–14) y la red de caracterización `test/caracterizacion/`
> (235 tests, 2 golden masters). Notación: las decisiones de negocio se
> citan por acta (documento, pregunta, rol, fecha). Roles del acta:
> RG (reglas del mercado), RC (comercial), RS (seguridad), RT (técnico),
> RI (infraestructura/datos), DIR (dirección).
>
> Nota de numeración: **RN-28 no existe** en `reglas-de-negocio.md`
> (salto de RN-27 a RN-29): es un hueco de numeración, no una regla
> perdida. El total de reglas es 50, todas asignadas.

---

# PARTE 1 — La partición

Criterio aplicado: dominio de negocio = conjunto de reglas que el negocio
decide JUNTO y que puede evolucionar sin arrastrar a los demás. Nunca por
fichero ni por capa. Verificación de completitud: 50 reglas RN asignadas,
48 anomalías A asignadas (tres de ellas, A-32/A-33/A-34, son listas de
«reglas protegidas» que se reparten entre los dominios de sus reglas).

## S-01 — Acceso, roles y personal del mercado

- **Alcance**: quién entra en la aplicación, con qué rol (deducido por
  negación, leído una vez por carga), y quién gobierna el mercado: admins
  (alta/baja), vendedores (solicitud, aprobación, rechazo, baja) y la
  prohibición de doble rol. La cartera web3 es la puerta de entrada.
- **Módulos**: Marketplace.sol:39-170 (roles y personal), App.js:32-59,
  Profile.js:13-32, Admin.js (toda la operativa), getWeb3.js.
- **Reglas**: RN-01 (desplegador = admin+owner), RN-02 (alta de admins
  por cualquier admin; baja solo owner), RN-03 (sin admins duplicados),
  RN-04 (solicitudes apilables y zombis), RN-05 (baja de vendedor exige
  inventario vacío), RN-06 (aprobación/rechazo por POSICIÓN), RN-48
  (comprador = negación de los otros roles; roles leídos una vez),
  RN-49 (precedencia de vistas: vendedor > admin > comprador).
- **Anomalías**: A-11 (aprobación por índice desfasado + zombis; P13:
  decidido POR IDENTIDAD, la actual es descuido), A-32 (mitad permisos:
  reglas protegidas confirmadas, P10), A-41 (doble rol solo ve vendedor;
  P24: prohibirlo — decisión de diseño en la CONCESIÓN, acta de cierre
  2026-12-01 §2.9), A-43 (mutación con index null borra la última real),
  A-18 (cartera sin gestión de fallos), A-24 (rastro histórico MyERC721,
  cerrado 2026-12-01).
- **Contradicciones**: 07 (mutación local vs on-chain de la lista de
  solicitudes → convención on-chain, divergencia local = A-43), 13
  (obtención de web3: dos caminos, MetaMask y nodo local).
- **Tests**: c01-roles.test.js (12), 07-mutacion-lista-solicitudes.test.js
  (7), 08-roles-cliente.test.js (8), 09-formularios (lectura del select
  del Admin, 4), contrato/c02 (solicitudes y zombis, 3).
- **Dueño natural**: RG (P13, P24; dirigió toda la operativa de personal).

## S-02 — Catálogo: publicación, precio y baja

- **Alcance**: cómo un dataset entra en el mercado (registro on-chain del
  id y precio), qué precios son posibles, cómo se cambia el precio y cómo
  sale del catálogo (baja con guardas). El catálogo on-chain, no el
  buscador (S-06).
- **Módulos**: Marketplace.sol:174-188, 275-282, 356-389 (y 129-170 por
  la condición de vendedor), Forms.js:180-191 (registro), MyDatasets.js
  (precio y baja).
- **Reglas**: RN-07 (publicar = registrar hash+precio), RN-08 (unicidad
  por pareja; precio global pisado por el último), RN-09 (precio sin
  validación: 0 legítimo, P9), RN-10 (cambio de precio no afecta custodias),
  RN-11 (baja solo sin historial), RN-12 (tras la baja sigue comprable
  «gratis»), RN-13 (swap-delete en las bajas).
- **Anomalías**: A-03 (retirado comprable «gratis»; P6: regla nueva — no
  debe estar disponible), A-06 (publicación sin atomicidad contrato/índice),
  A-08 (precio sin validación; P9 cerró la mitad del precio 0), A-09 (CID
  duplicado; P8: unicidad GLOBAL decidida), A-42 (precio vacío → 0 wei
  gratis, corregido dato de A-08), A-24 (comentario MyERC721, cerrado).
- **Contradicciones**: 14 (manejo del formulario de publicación: ramas
  genomics/dicom conmutables, congeladas por separado).
- **Tests**: contrato/c02-catalogo.test.js (20), contrato/c03 (frontera de
  precio), 01-conversion (construcción del precio), 09-formularios
  (formData), 05-receta (la receta física es S-07). Golden master on-chain:
  pasos de publicación y baja de Z (deal fantasma).
- **Dueño natural**: RC (P8, P9) con RG (P10, regla P6).

## S-03 — Compra, custodia y pago

- **Alcance**: el momento en que entra dinero: qué se paga, a quién, con
  qué límites, qué queda en custodia y qué derechos adquiere el comprador
  al pagar (incluido el registro de su clave pública). No incluye el cobro
  del vendedor (S-04) ni la entrega (S-05).
- **Módulos**: Marketplace.sol:232-273 (purchaseDataset), 391-400
  (registerPublicKey), GenomicsForm.js:228-267 y DicomForm.js:228-235
  (los dos caminos de compra).
- **Reglas**: RN-14 (precio exacto o más; sobrante devuelto; dato real:
  «2.05» → 2049999999999999700 wei, refund 49999999999999700), RN-15
  (pago liga al owner que diga el índice sin verificar propiedad), RN-16
  (compra única por trío; recompra exige recuperar), RN-17 (custodia =
  precio, no lo pagado), RN-18 (pagar confiere acceso inmediato), RN-19
  (custodia del comprador arranca en el pago), RN-21 (clave pública
  deducida de la firma, única en la vida), RN-41 (el importe lo fija el
  índice, no el contrato).
- **Anomalías**: A-02 (el camino DICOM no registra clave pública; P4: vía
  viva, prioridad alta), A-04 (el índice no está autenticado; P5: Firebase
  extinto — acta de cierre §2.5 —, la base nueva es decisión de diseño),
  A-33 (mitad dinero/custodia: reglas protegidas confirmadas, P7).
- **Contradicciones**: 01 (registro de clave pública: convención = camino
  GENOMICS; divergencia DICOM = A-02), 04 (conversión de pago sin
  BigNumber vs con BigNumber: ver S-04/RN-23).
- **Tests**: contrato/c03-compra.test.js (14), contrato/c02 (precio pisado
  y compra del retirado), 01-conversion (frontera 2.05). Golden master
  on-chain: compra de X (2.05) y de Y (exacto).
- **Dueño natural**: RG (P7 confirmó las seis reglas de dinero).

## S-04 — Cobro, comisiones y cierre de deals

- **Alcance**: cómo sale el dinero de la custodia: las dos puertas de
  retiro del vendedor, el reparto 95/5 con sus wei huérfanos, el cobro de
  comisiones por el propietario, la conversión ETH↔wei del cliente que
  hace posible todo lo anterior, y la vista de deals cerradas.
- **Módulos**: Marketplace.sol:284-304 (withdraw), 223-230
  (ownerWithdrawal), 294-297 (reparto), Forms.js:180 / MyDatasets.js:74 /
  GenomicsForm.js:233 / DicomForm.js:232 (conversión), Buyer.js:358-374 y
  MyDeals.js:59-94 (deals cerradas).
- **Reglas**: RN-23 (conversión float primero: «8.2» → 8199999999999999000,
  «0.07» → 70000000000000010), RN-29 (dos puertas en OR; frontera ESTRICTA:
  t+300 revierte, t+301 prospera), RN-30 (95/5 con división entera
  separada: 99 → 94+4, 1 wei huérfano; 19/20/21 congelados), RN-31 (la
  comisión solo en el cobro del vendedor; la recuperación no genera),
  RN-32 (retirar cierra la deal irreversiblemente), RN-33 (ownerWithdrawal
  repetido transfiere 0 y no revierte).
- **Anomalías**: A-10 (wei huérfanos bloqueados), A-19 (Download de deals
  cerradas con href vacío), A-23 (conversión float, misma que RN-23),
  A-33 (mitad cobro: reglas protegidas confirmadas, P7), A-44 (getBalance()
  no son las fees; fees sin getter), A-45 (el retiro escribe la
  autorización del comprador), A-46 (allowWithdrawal idempotente).
- **Contradicciones**: 04 (conversión ETH-wei: tres implementaciones
  congeladas por separado).
- **Tests**: contrato/c05-retiro.test.js (13: fronteras 6099/6100/6101,
  95/5 con huérfanos, ownerWithdrawal), 01-conversion-eth-wei.test.js (32),
  06-reparto-95-5.test.js (9). Golden master on-chain: retiro de X y cobro
  de fees.
- **Dueño natural**: RG (P7) y RT (conversión, P11 deseo de unificar).

## S-05 — Entrega de claves, rechazo y recuperación

- **Alcance**: la promesa de valor: cómo el vendedor entrega la IV y la
  clave cifradas, qué puede hacer el comprador con ellas (aceptar,
  rechazar —vía no cableada—, autorizar, recuperar), y la política de
  disputas decidida para modernización. Incluye el flujo de descarga y
  descifrado del comprador.
- **Módulos**: Marketplace.sol:190-212 (passwordUpload/rejectPassword),
  214-221 (allowWithdrawal), 306-355 (recoverTransactionBalance), 506-525
  (lecturas de secretos), MyDeals.js:127-214 (entrega), Buyer.js:110-418
  (descifrado y descarga), Tutorial.js (promesas).
- **Reglas**: RN-20 (la recompra es la única vía de desbloqueo de un
  rechazo), RN-22 (sin clave pública nadie puede entregar: guard en la
  UI), RN-24 (entrega única e irrevocable), RN-25 (reloj del vendedor
  arranca al enviar), RN-26 (IV/clave públicas pero cifradas), RN-27
  (autorizar exige contraseña enviada; irreversible), RN-34 (recuperación
  íntegra solo sin contraseña enviada y tras 5 min ESTRICTOS), RN-35
  (entrega, aunque basura, basta para cobrar), RN-36 (la recuperación
  deshace la compra: swap-delete incluido), RN-37 (rechazo: borra
  IV/clave; no cableado en UI).
- **Anomalías**: A-01 (comprador con contraseña inválida pierde el dinero;
  P2: sistema de validación + dinero congelado hasta veredicto), A-07 (el
  Tutorial promete otra política: 4 días, reenvío, arbitraje; P1: plazo de
  negocio 5 días en ambos relojes), A-14 (claves en claro y a mano; P14:
  aceptado de momento, prioridad de sustitución, claves solo del
  vendedor), A-27 (modal de clave privada duplicado con condiciones
  distintas).
- **Contradicciones**: 10 (descarga del dataset por el comprador: dos
  vías), 12 (modal de clave privada activo vs cerrado).
- **Tests**: contrato/c04-entrega.test.js (10), contrato/c06-recuperacion
  .test.js (11: fronteras 7300/7301 y 7500/7501), 04-cuenta-atras
  (parcial). Golden master on-chain: entrega, autorización y recuperación
  de Y.
- **Dueño natural**: RG (P1, P2, P14 — dirigió disputas y claves).

## S-06 — Búsqueda e índice de catálogo

- **Alcance**: cómo el comprador encuentra datasets: el índice externo
  (hoy extinto, documentado como contrato de reemplazo), las dos
  semánticas de búsqueda (parcial=unión, total=intersección), las
  taxonomías cerradas y las duplicaciones de código del buscador.
- **Módulos**: GenomicsForm.js y DicomForm.js (búsqueda), axios-orders.js,
  SearchResults.js, Marketplace.js (montaje), IndexDB.js (huérfano).
- **Reglas**: RN-38 (taxonomías cerradas hardcodeadas: BAM-FILE/VCF,
  Male/Female, XR/PET, Shimadzu/LG Biocare, Leg/Pancreas), RN-39 (total =
  intersección exacta sin normalizar), RN-40 (parcial = unión con
  deduplicación).
- **Anomalías**: A-20 (dos semánticas enfrentadas; P15: las dos correctas
  con sus nombres actuales, reclasificable INTENCIONAL), A-22 (fork
  completo Genomics/Dicom), A-26 (doble render + handlers muertos),
  A-28 (lectura del índice tres veces, una rota), A-30 (bootstrap
  abandonado del que dependen los acordeones).
- **Contradicciones**: 02 (parcial vs total: hoy dos modos conmutables
  INTENCIONALES), 03 (búsqueda duplicada), 08 (lectura del índice), 11
  (doble render).
- **Tests**: 02-busqueda-parcial-total.test.js (17), 09-formularios
  (taxonomías y campos, 9). (Sin cobertura on-chain: el índice es externo.)
- **Dueño natural**: RC (P15, P4) con RT (duplicaciones).

## S-07 — Dataset físico: cifrado, troceado e identificación

- **Alcance**: qué ES físicamente un dataset publicado: cifrado AES en el
  navegador, troceado a 30 MB, nombres de partes, directorio base, y el
  roundtrip de identificación bytes32↔base58. Lo comparten publicación
  (S-02) y descarga (S-05).
- **Módulos**: Forms.js:298-500 (receta e IPFS), ipfs.js, bs58 en los
  cinco contenedores, server.js (anclaje por el servidor, banco de pruebas
  P17).
- **Reglas**: RN-42 (roundtrip exacto con prefijo «1220»), RN-43 (receta
  física: chunk 30000000, part_0000.txt con umbrales 10/100/1000,
  directorio QmUNLLs...A3Nn, size: 37), RN-44 (AES con clave aleatoria de
  32 bytes e IV de 16; la seed no interviene).
- **Anomalías**: A-15 (seed sin función; P16: debía variar el
  identificador — se mantiene cumpliendo esa función en modernización),
  A-17 (subida sin temporizadores: fallo de IPFS cuelga la UI), A-25
  (roundtrip copiado en diez puntos; P11: deseo de unificar).
- **Contradicciones**: 05 (identificador: convención única congelada),
  09 (anclaje: cliente = convención operativa; server.js = banco de
  pruebas).
- **Tests**: 03-identificador-roundtrip.test.js (7), 05-receta-dataset
  .test.js (19), 09-formularios (seed, A-15).
- **Dueño natural**: RT (P16, P17, P23).

## S-08 — Tiempos y plazos

- **Alcance**: cómo el sistema mide y muestra el tiempo: `now` de bloque,
  plazos de 5 minutos con frontera estricta, cuenta atrás congelada del
  cliente y sus números negativos. Dominio propio porque S-03, S-04 y
  S-05 lo citan a la vez.
- **Módulos**: Marketplace.sol:35, 267, 290, 310-311, 534-546; Buyer.js:55,
  390; MyDeals.js:44, 220.
- **Reglas**: RN-45 (tiempo de bloque; foto congelada en el cliente),
  RN-46 (custodia inexistente = instante cero: -16666661 mins), RN-47
  (fronteras ESTRICTAS en los dos relojes).
- **Anomalías**: A-16 (cuenta atrás congelada y negativa), A-48 (no existe
  lógica de calendario; INFORMATIVA).
- **Contradicciones**: 06 (cuenta atrás: dos copias congeladas por
  separado, Buyer y MyDeals).
- **Tests**: 04-cuenta-atras.test.js (14), contrato/c01 (getTime,
  checkpoint 0), contrato/c05 y c06 (fronteras 6099/6100/6101 y
  7300/7301/7500/7501).
- **Dueño natural**: RG (P1: plazo de negocio 5 días para ambos relojes;
  P11: frontera deseada INCLUSIVA — diverge del `>` estricto actual).

## S-09 — Emergencia y ciclo de vida del mercado

- **Alcance**: los poderes de último recurso del propietario: el
  interruptor de pausa (todo se congela, las lecturas siguen) y la
  autodestrucción con drenaje (decidida su retirada en modernización).
- **Módulos**: Marketplace.sol (herencia Pausable/Destructible y
  whenNotPaused en 17 funciones), zeppelin Pausable.sol/Destructible.sol.
- **Reglas**: RN-50 (pausa congela mutaciones, lecturas viven), RN-51
  (destrucción transfiere TODO incluidas custodias).
- **Anomalías**: A-34 (mitad emergencia: interruptor confirmado P11;
  destroy RETIRADO P12), A-47 (tras destroy, no-ops silenciosos).
- **Tests**: contrato/c07-emergencia.test.js (9). Golden master on-chain:
  el contrato vivo (la destrucción no entra en el master por ser terminal).
- **Dueño natural**: RS (P12) con RG (P11: «siempre tiene que haber un
  mecanismo de seguridad»).

## S-10 — Gobernanza, infraestructura y deuda técnica del repositorio

- **Alcance**: todo lo que condiciona el repo y el camino a producción
  pero no es comportamiento de negocio observable: credenciales,
  dependencias, servidor de prueba, trabajos abandonados, red de destino,
  advertencias «no tocar», autoría y proceso. Las specs S-01..S-09 la
  citan; ella no cita a ninguna en su mitad.
- **Módulos**: package.json(s), secret.js (no leído), truffle.js,
  server.js, ipfs-config/, installed_contracts (vendido a mano), test/
  históricos, ficheros huérfanos.
- **Reglas**: ninguna RN (justificación de su existencia en la tabla
  resumen).
- **Anomalías**: A-05 (credenciales versionadas; cierre 2026-12-01:
  ROTACIÓN TOTAL EN EL CORTE), A-12 (sin tests vivos — HOY cubierta por la
  red de caracterización), A-13 (deuda de dependencias + npm audit
  pendiente), A-21 (server.js: banco de pruebas, P17; roto por
  dependencia ausente), A-29 (nueve trabajos abandonados), A-31 (test
  Solidity congelado; P23: conservar tal cual), A-35 (red destino:
  estrategia dos fases, cierre 2026-12-01), A-36 (nodo 209.250.245.197
  nunca fue producción, P18), A-37 (responsable único: titular del repo,
  cierre 2026-12-01), A-38 (sin autoría; cierre 2026-12-01), A-39
  (bilingüismo deliberado: inglés histórico, español nuevo), A-40
  (proceso: registro retirado y retomado).
- **Tests**: ninguno de comportamiento (el corredor y los LEEME de
  test/caracterizacion son su evidencia de trabajo).
- **Dueño natural**: RS (P3, P12), DIR (P19-P22), RT (P17, P23).

## Casos frontera decididos (con criterio)

| Caso | Podía ir a | Decisión | Criterio |
|---|---|---|---|
| RN-21 (registro de clave pública) | S-03 o S-05 | **S-03** | Ocurre EN el pago y lo ejecuta el comprador al comprar; S-05 solo lo consume (guard de entrega). |
| RN-34/RN-36 (recuperación) | S-03 o S-05 | **S-05** | Es la DEFENSA del comprador ante la entrega fallida (P2 la liga a disputas); el dinero ya vive en S-03. La frontera estricta es S-08. |
| RN-42/RN-43 (identidad y receta física) | S-02 o S-07 | **S-07** | Es el dominio «cómo es físicamente un dataset», compartido por publicar Y descargar; en S-02 quedaría prisionero de la publicación. |
| RN-45..47 (plazos) | S-03/S-04/S-05 o S-08 | **S-08** | Tres dominios los citan a la vez; dominio propio evita citar S-03↔S-05 en más de la mitad de requisitos (regla de fusión). |
| RN-23 (conversión ETH-wei) | S-03 o S-04 | **S-04** | La conversión produce el value del pago pero es la MISMA fórmula del precio publicado (S-02 la referencia); su defecto (A-23) es de formato de dinero. |
| A-02 (DICOM sin clave pública) | S-03 o S-06 | **S-03** | El defecto es del camino de COMPRA (no registra la clave); S-06 documenta el fork como deuda (A-22). |
| A-24 (MyERC721) | S-02 o S-10 | **S-02** (referenciada) | Vive en el comentario del precio (Forms.js:180); su cierre (historia) se refleja también en S-10. |
| A-32/A-33/A-34 (reglas protegidas) | un dominio | **Repartidas** | Son LISTAS de reglas de varios dominios: cada mitad va al dominio de sus reglas (permisos→S-01, catálogo→S-02, dinero→S-03/S-04, emergencia→S-09). |
| server.js (A-21) | S-06/S-07 o S-10 | **S-10** | P17: banco de pruebas sin papel productivo; no hay comportamiento de negocio que congelar. |

## Exclusiones justificadas

- **Riesgos R1-R23** (`registro-riesgos.md`): no son reglas ni anomalías;
  son probabilidades. Cada riesgo YA está mapeado a anomalías de las specs
  (R1→A-01/S-05, R2→A-03/S-02, R3→A-05/S-10, R6→A-04/S-03, R9→A-11/S-01,
  R17→A-34/S-09, etc.). Quedan fuera como documento de entrada de la
  modernización, no como specs.
- **Contradicciones como documentos**: no son requisitos; su convención
  vigente se convierte en regla de la spec del dominio (citada arriba) y
  su implementación divergente en anomalía de la spec del camino que la
  usa, según la convención pedida.
- **`memoria-historica.md` y cronología**: entrada histórica, no
  comportamiento; S-10 la referencia como contexto de A-29/A-31/A-38.

---

# PARTE 2 — Descripciones listas para `/speckit.specify`

> Plantilla común: cada bloque es el texto de lanzamiento. Los criterios
> de aceptación citan tests de `test/caracterizacion/` (ruta relativa
> desde la raíz del repo). Cuando no hay test, el criterio exige
> transcripción ejecutada nueva ANTES de aprobar la spec (regla de oro:
> primero ejecutar, después escribir).

## S-01 — Acceso, roles y personal del mercado

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«acceso, roles y personal». No es una feature nueva: es la especificación
formal de lo que el sistema YA hace, para que sirva de contrato en la
modernización.

Reglas de la spec:
1. El desplegador del contrato nace admin y propietario a la vez;
   `checkMKOwnerStatus` y `checkAdminStatus` devuelven 1 para él desde el
   minuto cero (Marketplace.sol:39-42). Verificable: test
   `test/caracterizacion/contrato/c01-roles.test.js` («checkAdminStatus
   (owner) es true desde el minuto cero»).
2. La alta de admins es potestad de cualquier admin; la baja, SOLO del
   propietario (Marketplace.sol:111-127). Un admin no-propietario que
   intenta removeAdmin obtiene revert (c01-roles, «removeAdmin desde un
   admin que NO es propietario revierte»).
3. No existen admins duplicados: addAdmin sobre un ya-admin revierte
   (Marketplace.sol:115; c01-roles, RN-03).
4. Ser vendedor se solicita sin guard de lista: una cuenta puede apilarse
   tres veces (`[B, B, B]`, c02-catalogo RN-04) y las duplicadas quedan
   zombis que solo pueden rechazarse una a una por índice.
5. La baja de vendedor exige inventario vacío (Marketplace.sol:148;
   c02-catalogo RN-05).
6. La aprobación y el rechazo operan por POSICIÓN enviada desde el
   navegador, con mutación local de la lista; con `index: null` la
   mutación local borra la ÚLTIMA entrada real (A-43,
   07-mutacion-lista-solicitudes.test.js).
7. Las bajas reordenan con mover-el-último-al-hueco: rechazar el índice 0
   de [admin, comprador, owner] deja [owner, comprador]
   (c02-catalogo, RN-13).
8. «Comprador» es cualquier cuenta que no sea admin ni vendedor, deducida
   una vez por carga (App.js:46-49; 08-roles-cliente).
9. Si una cuenta es admin y vendedor, solo ve su faceta de vendedor
   (Profile.js:13-32; 08-roles-cliente, A-41).
10. La conexión de cartera acepta MetaMask o nodo local 127.0.0.1:9545 sin
    gestión de fallos ni verificación de red (A-18; contradiccion-13).
11. DECISIÓN DE NEGOCIO VIGENTE (acta 2026-11-18 P13, RG): la aprobación
    debe operar POR IDENTIDAD; la actual por posición es descuido. Y
    (P24 + acta de cierre 2026-12-01 §2.9): la prohibición admin-vendedor
    se impondrá en la CONCESIÓN on-chain. Ambas son decisiones de diseño
    de modernización: esta spec documenta el comportamiento por posición
    TAL CUAL.
Anomalías especificadas tal cual: A-11, A-18, A-32 (mitad permisos),
A-41, A-43, A-24 (rastro histórico).
Criterios de aceptación: los 12 tests de c01-roles, 7 de
07-mutacion-lista-solicitudes, 8 de 08-roles-cliente y los 3 de
solicitudes de c02-catalogo siguen en verde; ningún requisito de esta
spec contradice un test congelado.
Fuera de alcance: la operativa de catálogo del vendedor aprobado (S-02),
el cobro de comisiones del admin (S-04), las vistas de comprador (S-05).

## S-02 — Catálogo: publicación, precio y baja

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE del
«catálogo» (registro on-chain, precio y baja). No es una feature nueva: es
la especificación formal de lo que el sistema YA hace, para que sirva de
contrato en la modernización.

Reglas de la spec:
1. Publicar = `registerDataset(bytes32 id, uint price)`; el id es el hash
   del directorio IPFS de partes cifradas (Marketplace.sol:174-188; receta
   física en S-07).
2. Unicidad por pareja (vendedor, id): el mismo vendedor no duplica
   (Marketplace.sol:178); OTRO vendedor SÍ puede registrar el mismo id y
   su registro PISA el precio global (c02-catalogo, A-09/RN-08). DECISIÓN
   DE NEGOCIO (P8, RC): unicidad GLOBAL — la actual diverge; se documenta
   tal cual.
3. El precio no tiene validación: 0 es legítimo (P9, RC: datasets
   gratuitos de promoción) y el precio VACÍO publica 0 wei sin aviso
   (A-42: `Math.pow(10,18) * ""` es 0, ejecutado y congelado en
   01-conversion).
4. Cambiar el precio es posible con compras en custodia y no las afecta
   (RN-10; c02-catalogo y c05-retiro: el retiro paga el 95 % del precio
   de compra).
5. La baja exige historial vacío (Marketplace.sol:361; RN-11) y reordena
   el catálogo del vendedor con swap-delete (c02-catalogo, [W3, W1]).
6. Tras la baja el dataset sigue comprable: struct borrado → precio 0 →
   compra con refund íntegro → deal fantasma sin entrega posible
   (RN-12/A-03; c02-catalogo, tres tests congelados). DECISIÓN DE NEGOCIO
   (P6, RG): un dataset retirado NO debe estar disponible en el catálogo
   (hoy el índice nunca se depura, Forms.js:185).
7. La publicación toca contrato e índice sin atomicidad ni manejo de
   fallo (A-06; Forms.js:182-191). El índice Firebase está EXTINTO (acta
   de cierre 2026-12-01 §2.5): el comportamiento se documenta como
   contrato de reemplazo.
Anomalías especificadas tal cual: A-03, A-06, A-08, A-09, A-42, A-24.
Criterios de aceptación: los 20 tests de c02-catalogo y los de frontera de
precio de c03 en verde; el caso C5 del golden master del cliente y los
pasos de publicación/baja del master on-chain se reproducen byte a byte.
Fuera de alcance: la receta física y el cifrado (S-07), el buscador (S-06),
la compra (S-03).

## S-03 — Compra, custodia y pago

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«compra, custodia y pago». No es una feature nueva: es la especificación
formal de lo que el sistema YA hace, para que sirva de contrato en la
modernización.

Reglas de la spec:
1. Límite de pago `msg.value >= price`: exacto no devuelve nada; menor
   revierte sin mover dinero; mayor devuelve el sobrante en la misma TX
   (Marketplace.sol:236-243). Datos reales congelados: pagar 1.9999 ETH
   revierte y cuesta solo gas; pagar 2 ETH exactos deja al comprador en
   `antes - 2e18 - gasUsed`; pagar 2049999999999999700 (lo que el cliente
   envía por «2.05») devuelve 49999999999999700 de sobrante (c03-compra,
   RN-14).
2. La custodia registra el PRECIO, no lo pagado (RN-17; c03-compra: 2.5
   pagados → custodia 2 ETH).
3. El pago liga al owner que diga el índice SIN verificar propiedad: la
   compra a un owner erróneo prospera, su retiro revierte y el propietario
   real retira 0: dinero congelado (RN-15/A-04; c03-compra, tres tests).
4. La compra es única por trío (vendedor, dataset, comprador); tras
   recuperar se puede recomprar (RN-16; c03 y c06).
5. Pagar confiere acceso inmediato: isDataBuyer=1 y el id entra en
   datasetsByBuyer en el mismo bloque (RN-18; c03-compra).
6. El reloj de recuperación del comprador arranca EN EL PAGO: checkpoint =
   timestamp del bloque del pago (RN-19; c03-compra: pago en t=3200 →
   checkpoint 3200).
7. La clave pública se deduce de la firma de la TX de compra y solo se
   registra una vez en la vida; sin compra previa el registro revierte y
   la clave no es rotable (RN-21, R18; c03-compra).
8. El importe que se ofrece lo fija el índice, no el contrato; el contrato
   solo valida que alcance su precio (RN-41/A-04). El índice Firebase está
   extinto (acta de cierre §2.5): la fuente de pago nueva es decisión de
   diseño de modernización.
9. El camino GENOMICS registra la clave pública del comprador al comprar;
   el camino DICOM NO (A-02; contradiccion-01). DECISIÓN DE NEGOCIO (P4,
   RC): DICOM es vía viva y hay que arreglarlo — diseño de modernización;
   el comportamiento actual se documenta tal cual.
Anomalías especificadas tal cual: A-02, A-04, A-33 (mitad dinero).
Criterios de aceptación: los 14 tests de c03-compra en verde; los pasos de
compra del master on-chain (X a 2.05, Y exacto, Z fantasma) byte a byte.
Fuera de alcance: el cobro del dinero (S-04), la entrega (S-05), la
búsqueda que produce id/owner/precio (S-06).

## S-04 — Cobro, comisiones y cierre de deals

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«cobro, comisiones y cierre de deals». No es una feature nueva: es la
especificación formal de lo que el sistema YA hace, para que sirva de
contrato en la modernización.

Reglas de la spec:
1. Conversión ETH↔wei del cliente: `Math.pow(10,18) * precio` en coma
   flotante ANTES de nada; datos reales congelados: «8.2» →
   8199999999999999000, «0.07» → 70000000000000010, «2.05» →
   2049999999999999700; tres implementaciones (Forms/MyDatasets con
   BigNumber; compra sin BigNumber) autosconsistentes (RN-23/A-23;
   01-conversion, 32 tests).
2. Dos puertas de retiro del vendedor en OR: (a) autorización del
   comprador —inmediata—; (b) 5 minutos desde su entrega con comparación
   ESTRICTA: en el segundo exacto t+300 AÚN revierte; en t+301 prospera
   (RN-29/RN-47; c05-retiro: 6099 y 6100 revierten, 6101 prospera).
3. El reparto es 95/5 con división entera por separado: 99 wei → 94 al
   vendedor + 4 de fees + 1 wei huérfano; fronteras 19/20/21 congeladas
   (RN-30/A-10; c05-retiro y 06-reparto).
4. La comisión solo se genera en el cobro del vendedor; la recuperación
   del comprador devuelve el 100 % y no genera fees (RN-31; c06: fees 0
   tras recuperaciones; c05: ownerWithdrawal exacto).
5. Retirar cierra la deal irreversiblemente: reintento revierte, custodia
   a 0, la deal pasa a «cerradas» (RN-32; c05-retiro; vista en Buyer.js /
   MyDeals.js, con el Download de cerradas apuntando a href vacío, A-19).
6. ownerWithdrawal transfiere el acumulador `fees` y lo pone a 0; repetir
   transfiere 0 y no revierte; los wei huérfanos NADIE los reclama
   (RN-33/A-10; c05-retiro: exacto 3 wei huérfanos + custodia de deal
   rechazada).
7. `getBalance()` devuelve el balance TOTAL del contrato (custodias
   incluidas), no las fees; las fees no tienen getter público (A-44;
   c05-retiro).
8. El retiro del vendedor escribe la autorización del comprador
   (`allowWithdrawalbyDataPurchaser = true`, Marketplace.sol:298; A-45).
9. `allowWithdrawal` es idempotente: reautorizar prospera (A-46; c04).
Anomalías especificadas tal cual: A-10, A-19, A-23, A-33 (mitad cobro),
A-44, A-45, A-46.
Criterios de aceptación: 32 tests de 01-conversion, 9 de 06-reparto, 13 de
c05-retiro en verde; saldos del master on-chain exactos wei a wei.
Fuera de alcance: la compra (S-03), la entrega/autorización (S-05), la
frontera temporal (S-08).

## S-05 — Entrega de claves, rechazo y recuperación

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«entrega de claves, rechazo y recuperación». No es una feature nueva: es
la especificación formal de lo que el sistema YA hace, para que sirva de
contrato en la modernización.

Reglas de la spec:
1. La entrega (`passwordUpload`) es única e irrevocable por deal: el
   segundo intento revierte y la primera queda intacta (RN-24; c04).
2. El reloj del vendedor arranca al ENVIAR: checkpoint = timestamp del
   bloque del passwordUpload (RN-25; c04).
3. El contrato PERMITE entregar aunque el comprador no haya registrado
   clave pública: el guard vive en la UI de MyDeals (RN-22/A-02;
   c04-entrega: entrega sin clave pública prospera).
4. La IV y la clave cifradas son legibles por CUALQUIER cuenta
   (RN-26/A-06 del mapa; c04: un tercero lee IV y clave).
5. Antes de la entrega la IV y la clave leen «» (c04).
6. Autorizar (`allowWithdrawal`) exige contraseña enviada; es
   irreversible (sin retractación) e idempotente (RN-27/A-46; c04).
7. La recuperación (`recoverTransactionBalance`) exige no-contraseña-
   enviada y 5 minutos ESTRICTOS desde el pago: en el segundo exacto
   revierte; en t+301 devuelve el 100 % (RN-34/RN-47; c06: 7300 revierte,
   7301 recupera 2 ETH completos).
8. Con contraseña enviada —aunque sea basura— la recuperación es
   imposible para siempre y el vendedor cobra a los 5 minutos (RN-35;
   c06: R2 nunca se recupera).
9. Tras el rechazo del comprador (`rejectPassword`, onlyBuyer) la IV y la
   clave quedan «», el vendedor no puede reenviar, y la recuperación
   vuelve a ser posible al cumplirse el plazo (RN-37/RN-20; c06:
   7500 revierte, 7501 recupera).
10. La recuperación deshace la compra: isDataBuyer→false, localizador
    borrado, historial y lista del comprador con swap-delete, recompra
    posible (RN-36/RN-13/RN-16; c06).
11. Solo el comprador puede recuperar (onlyBuyer; c06).
12. La descarga del comprador usa streamsaver y el roundtrip de
    identificación (S-07); el botón Download de cerradas apunta a href
    vacío (A-19).
13. DECISIONES DE NEGOCIO VIGENTES (acta 2026-11-18): plazo de negocio 5
    DÍAS en ambos relojes (P1); sistema de validación con dinero congelado
    hasta veredicto (P2); claves solo del vendedor (P14). El Tutorial
    promete 4 días, reenvío y arbitraje que no existen (A-07): la
    documentación emitida queda registrada como divergencia documental.
Anomalías especificadas tal cual: A-01, A-07, A-14, A-27.
Criterios de aceptación: 10 tests de c04-entrega y 11 de c06-recuperacion
en verde; pasos de entrega/autorización/recuperación del master on-chain
byte a byte.
Fuera de alcance: la compra y el pago (S-03), las puertas y comisiones del
cobro (S-04), la frontera temporal (S-08), la criptografía (S-07).

## S-06 — Búsqueda e índice de catálogo

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«búsqueda e índice». No es una feature nueva: es la especificación formal
de lo que el sistema YA hace, para que sirva de contrato en la
modernización.

Reglas de la spec:
1. Taxonomías cerradas hardcodeadas, idénticas en publicar y buscar:
   BAM-FILE/VCF, Male/Female, XR/PET, Shimadzu/LG Biocare, Leg/Pancreas,
   en ese orden (RN-38; 09-formularios).
2. Búsqueda «total» (sin casilla): intersección exacta, sin normalizar
   mayúsculas; el vacío no filtra (RN-39; 02-busqueda: converge en ≤1
   criterio).
3. Búsqueda «parcial» (casilla): unión con deduplicación; con ≥2 criterios
   diverge de la total para la misma entrada (RN-40; 02-busqueda).
4. DECISIÓN DE NEGOCIO (P15, RG): los DOS modos son correctos y se quedan
   con sus nombres.
5. El índice es un servicio externo público sin autenticación
   (axios-orders.js:3-5); Firebase está EXTINTO (acta de cierre §2.5):
   los endpoints se documentan como contrato de reemplazo.
6. El módulo de búsqueda está duplicado (GenomicsForm/DicomForm) con tres
   lecturas del índice (una en un componente huérfano roto) y doble render
   de formularios con handlers muertos (A-22, A-26, A-28; contradicciones
   03/08/11).
Anomalías especificadas tal cual: A-20, A-22, A-26, A-28, A-30.
Criterios de aceptación: 17 tests de 02-busqueda y los de taxonomías de
09-formularios en verde. Nota: NO hay cobertura on-chain (el índice es
externo); si la spec exige más, se transcribe y congela antes de aprobar.
Fuera de alcance: la compra que lanza la búsqueda (S-03), las taxonomías
como datos de publicación (S-02 las referencia).

## S-07 — Dataset físico: cifrado, troceado e identificación

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE del
«dataset físico» (cifrado, troceado, identificación y anclaje). No es una
feature nueva: es la especificación formal de lo que el sistema YA hace,
para que sirva de contrato en la modernización.

Reglas de la spec:
1. Identidad = roundtrip exacto bytes32 ↔ base58 con prefijo «1220»;
   cualquier carácter alterado rompe el id (RN-42; 03-identificador, 7
   tests con ids cero y máximo).
2. Receta física congelada: directorio base
   QmUNLLsPACCz1vLxQVkXqqLX5R1X345qqfHbsf67hvA3Nn, chunk 30000000 bytes,
   part_0000.txt con umbrales de renombrado 10/100/1000, enlace con
   `size: 37` (RN-43; 05-receta, 19 tests, fronteras de tres puntos).
3. Cifrado AES con clave aleatoria de 32 bytes e IV de 16 generadas en el
   navegador; la «seed» pedida al vendedor NO interviene (RN-44/A-15;
   09-formularios). DECISIÓN DE NEGOCIO (P16, RT): la seed debía variar el
   identificador; se mantendrá cumpliendo esa función en modernización.
4. El anclaje en clúster lo hace el CLIENTE (Forms.js); server.js es un
   banco de pruebas roto por dependencia ausente (A-21, P17).
5. La subida no tiene temporizadores: un fallo de IPFS cuelga la UI sin
   diagnóstico (A-17).
6. El roundtrip está copiado en diez puntos (A-25; P11: deseo de
   unificarlo).
Anomalías especificadas tal cual: A-15, A-17, A-25.
Criterios de aceptación: 7 tests de 03-identificador y 19 de 05-receta en
verde.
Fuera de alcance: el registro on-chain del resultado (S-02), la descarga
y descifrado del comprador (S-05), la infraestructura de clúster (S-10).

## S-08 — Tiempos y plazos

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«tiempos y plazos». No es una feature nueva: es la especificación formal
de lo que el sistema YA hace, para que sirva de contrato en la
modernización.

Reglas de la spec:
1. `getTime()` devuelve el timestamp del bloque en que se ejecuta
   (c01-roles).
2. Los plazos on-chain son aritmética de segundos sobre `now`; periodo
   congelado: 300 s (Marketplace.sol:35).
3. Las fronteras son ESTRICTAS en los dos relojes: retirar/recuperar en
   el segundo exacto revierte; 1 s después prospera (RN-47; c05: 6099 y
   6100 revierten, 6101 prospera; c06: 7300/7500 revierten, 7301/7501
   prosperan).
4. El cliente lee el tiempo UNA vez al montar: la cuenta atrás no avanza
   mientras se mira (RN-45).
5. Una custodia inexistente es instante cero: `parseInt(((0 - t) + 300)/60)`
   con t≈1e9 → **-16666661 mins** (RN-46/A-16; c01 y 04-cuenta-atras).
6. DECISIÓN DE NEGOCIO VIGENTE (P1/P1b, RG): el plazo de negocio es 5
   DÍAS para ambos relojes (el contrato fija 5 minutos y el Tutorial 4
   días: divergencias documentales); (P11, RG): la frontera deseada es
   INCLUSIVA («5 días o más»), divergente del `>` estricto actual.
7. No existe lógica de calendario en el sistema (A-48): si modernización
   introduce plazos calendario, se diseña desde cero.
Anomalías especificadas tal cual: A-16, A-48.
Criterios de aceptación: 14 tests de 04-cuenta-atras y las fronteras
temporales de c05/c06/c01 en verde.
Fuera de alcance: qué hace cada reloj al vencer (S-04 y S-05).

## S-09 — Emergencia y ciclo de vida del mercado

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«emergencia y ciclo de vida». No es una feature nueva: es la
especificación formal de lo que el sistema YA hace, para que sirva de
contrato en la modernización.

Reglas de la spec:
1. `pause()` (solo propietario) congela TODA mutación: registro, compra,
   entrega, retiro, addAdmin revierten; las LECTURAS siguen vivas
   (RN-50; c07).
2. En pausa el dinero en custodia no se mueve (c07).
3. `unpause()` reabre el mercado y la operación que falló prospera (c07).
4. `destroyAndSend` transfiere TODO el balance (custodias incluidas) a la
   cuenta designada; desde una cuenta no-propietaria revierte (RN-51;
   c07).
5. Tras la destrucción, TODAS las llamadas prosperan como no-ops
   silenciosos con retorno vacío; las custodias drenadas son
   irrecuperables (A-47; c07).
6. DECISIONES DE NEGOCIO VIGENTES: el interruptor de emergencia SE
   CONSERVA (P11, RG: «siempre tiene que haber un mecanismo de
   seguridad»); destroy/destroyAndSend SE RETIRA en modernización (P12,
   RS). El comportamiento actual (con destroy) se documenta tal cual.
Anomalías especificadas tal cual: A-34 (mitad emergencia), A-47.
Criterios de aceptación: 9 tests de c07-emergencia en verde.
Fuera de alcance: las reglas de dinero que la pausa congela (S-03/S-04).

## S-10 — Gobernanza, infraestructura y deuda técnica del repositorio

Spec de ingeniería inversa: documenta el comportamiento EXISTENTE de
«gobernanza, infraestructura y deuda técnica». No es una feature nueva: es
la especificación formal de lo que el sistema YA hace, para que sirva de
contrato en la modernización.

Reglas de la spec (inventario y estados, no comportamiento ejecutable):
1. Credenciales: secret.js versionado y requerido por truffle.js:1; ID de
   Infura publicado (A-05). DECISIÓN (acta de cierre §2.7): rotación
   TOTAL en el corte de modernización; material antiguo retirado y nunca
   reutilizado.
2. Dependencias: avisos públicos conocidos en versiones sin soporte,
   dependencias muertas, una transitiva importada directamente
   (@cubbit/web-file-stream) y node_modules rastreados (A-13, R7/R14/R19/
   R20); `npm audit` pendiente (tarea técnica).
3. server.js: banco de pruebas (P17) que hoy NO ARRANCA por dependencia
   ausente (R12); su «rol» es fijar un CID codificado a mano (server.js:20).
4. Tests históricos de truffle íntegramente comentados y desactualizados
   (A-31); DECISIÓN (P23, RT): conservar tal cual. La red de
   caracterización viva es test/caracterizacion/ (235 tests, corredor
   nativo sin dependencias; desviación documentada en su LEEME).
5. Red de destino: estrategia en dos fases — blockchain sin dinero real
   primero, mainnet tras validar (acta de cierre §1.2); la red concreta
   es decisión de diseño.
6. Advertencias «no tocar»: responsable operativo único = titular del
   repositorio; modificación solo con su aprobación explícita (acta de
   cierre §1.3).
7. Autoría: sin autoría atribuible; el equipo original se identifica con
   el titular actual, sin nombre en documentación (acta de cierre §1.4).
8. Bilingüismo deliberado: comentarios históricos en inglés, contenido
   nuevo en español de España (A-39; constitución).
9. Nueve trabajos abandonados enterrados en el árbol (A-29): workers,
   streams de tutorial, vías IPFS alternativas, getter comentado, logs.
Anomalías especificadas tal cual: A-05, A-12, A-13, A-21, A-29, A-31,
A-35, A-36, A-37, A-38, A-39, A-40.
Criterios de aceptación: verificación documental (evidencia fichero:línea
en cada regla); sin tests de comportamiento (no hay negocio observable que
congelar). El estado de la red de caracterización (235 en verde) es su
indicador vivo.
Fuera de alcance: todo comportamiento de negocio (S-01..S-09).

---

# Tabla resumen

| Spec | Reglas | Anomalías | Dueño (actas) | Tests que la respaldan |
|---|---|---|---|---|
| S-01 Acceso, roles y personal | RN-01..06, 48, 49 | A-11, A-18, A-32½, A-41, A-43, A-24 | RG (P13, P24) | c01 (12), 07 (7), 08 (8), 09 (4), c02 (3) |
| S-02 Catálogo | RN-07..13 | A-03, A-06, A-08, A-09, A-42, (A-24) | RC (P8, P9), RG (P6, P10) | c02 (20), c03 (precio), 01 (precio), 09 (formData), master on-chain |
| S-03 Compra, custodia y pago | RN-14..19, 21, 41 | A-02, A-04, A-33½ | RG (P7) | c03 (14), c02 (precio pisado), master on-chain |
| S-04 Cobro, comisiones y cierre | RN-23, 29, 30, 31, 32, 33 | A-10, A-19, A-23, A-33½, A-44, A-45, A-46 | RG (P7), RT (P11) | c05 (13), c04 (idempotencia), 01 (32), 06 (9), master on-chain |
| S-05 Entrega, rechazo y recuperación | RN-20, 22, 24, 25, 26, 27, 34, 35, 36, 37 | A-01, A-07, A-14, A-27 | RG (P1, P2, P14) | c04 (10), c06 (11), 04 (parcial), master on-chain |
| S-06 Búsqueda e índice | RN-38, 39, 40 | A-20, A-22, A-26, A-28, A-30 | RC (P15), RT (A-22) | 02 (17), 09 (9) |
| S-07 Dataset físico | RN-42, 43, 44 | A-15, A-17, A-25 | RT (P16, P17) | 03 (7), 05 (19), 09 (seed) |
| S-08 Tiempos y plazos | RN-45, 46, 47 | A-16, A-48 | RG (P1, P11) | 04 (14), c01 (tiempo), c05/c06 (fronteras) |
| S-09 Emergencia y ciclo de vida | RN-50, 51 | A-34½, A-47 | RS (P12), RG (P11) | c07 (9) |
| S-10 Gobernanza, infraestructura y deuda | — (12) | A-05, A-12, A-13, A-21, A-29, A-31, A-35, A-36, A-37, A-38, A-39, A-40 | RS (P3), DIR (P19-22), RT (P23) | — (indicador: 235 en verde) |

Verificación de completitud: 50 reglas RN asignadas (RN-28 no existe),
48 anomalías A asignadas (A-32/A-33/A-34 repartidas por mitades,
A-24 compartida S-02/S-10). Ninguna regla ni anomalía queda sin spec.

---

**Estado**: PROPUESTA. Revisión y aprobación del negocio antes de
ejecutar cualquier `/speckit.specify`. Tamaño estimado de revisión por
sentada: S-01 (30 min), S-02 (25), S-03 (30), S-04 (25), S-05 (35),
S-06 (20), S-07 (20), S-08 (15), S-09 (10), S-10 (20) — ninguna excede
la sentada; S-03 y S-05 son las más densas y candidatas a escisión si la
revisión lo pide.
