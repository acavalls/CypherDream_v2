# Especificación de la feature: Búsqueda e índice de catálogo (modernizado)

**Feature Branch**: `019-busqueda-indice-catalogo`

**Created**: 2026-12-06

**Status**: Draft

**Input**: Fase 8 del plan de modernización
(`specs/000-reconocimiento/plan-de-modernizacion.md:69`): **S-06 Búsqueda e
índice**. Aterriza la equivalencia de las dos semánticas de búsqueda
(RN-39/40, A-20), la adopción de las **taxonomías estándar** ya fijadas por
S-02 (decisión de stack §5) y la **unificación** de la duplicación del
buscador (A-22/A-26/A-28/A-30). El dominio lo delimita la spec inversa
`specs/006-busqueda-indice-catalogo/spec.md`, que es su contrato de origen.

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el
comportamiento MODERNIZADO de la búsqueda y del índice. Cada cambio respecto
de lo congelado cita la decisión de negocio que lo autoriza (constitución,
Principio I). El comportamiento que no cambia se preserva tal cual y sigue
congelado por el árbitro.

**Ámbito de cambio de comportamiento**: el único cambio observable respecto
del legado es el caso de **cero criterios**, que en el cliente nuevo pasa de
«vacío» a «catálogo activo paginado» (decisión de negocio **2026-12-06**,
anomalía **A-58**). La semántica de los dos modos (total = intersección,
parcial = unión), la igualdad exacta sin normalización y la convergencia con
≤1 criterio / divergencia con ≥2 criterios se **conservan** (RN-39/40, P15,
A-20 cerrada). La adopción de taxonomías estándar ya la autorizó la decisión
de stack §5 y la ejecutó S-02 (spec `014`, FR-023/FR-024).

**Alcance**: el buscador del cliente nuevo `client-v2/` con dos modos sobre
los metadatos estándar del índice; la navegación paginada del catálogo activo;
el punto de consulta del índice servido por `catalog-api/` (PostgreSQL,
decisión de stack §4) que reproduce la forma de datos y las semánticas de
filtrado; y la consolidación de la duplicación y deuda de UI del dominio.

**Fuera de alcance**:

- La publicación que alimenta el índice y su sincronización (S-02, spec
  `014`): aquí solo se **consume** el índice ya escrito.
- La compra, el pago y la custodia (S-03, spec `015`); el cobro, las
  comisiones y el cierre (S-04, spec `016`); la entrega, la recuperación y la
  descarga (S-05, spec `018`); la receta física y el cifrado del dataset
  (S-07, spec `017`).
- La infraestructura de despliegue y el corte de credenciales (S-10); la
  gobernanza de estándares más allá de las taxonomías ya fijadas.
- El cliente legado `client/`, `server.js` y sus tests congelados, que no se
  tocan (estrangulamiento; su red congelada permanece intacta).

## Clarifications

### Session 2026-12-06

- Q: ¿Qué muestra el buscador moderno cuando no hay ningún criterio, dado que
  el legado congelaba «vacío»? → A: Muestra los datasets **activos** del tipo
  elegido, **paginados**, y al introducir criterios filtra los resultados.
  Es navegación de catálogo además de búsqueda; se registra como decisión de
  negocio **A-58** (titular del repositorio, 2026-12-06). Conserva la
  convergencia total/parcial con 0 y 1 criterios (RN-40).
- Q: ¿La búsqueda sigue permitiendo los dos modos conmutados por casilla? →
  A: Sí; «total» (sin casilla) = intersección exacta de los criterios
  rellenados, «parcial» (con casilla) = unión deduplicada. Nombres y
  semánticas se conservan (P15, A-20 cerrada; RN-39/40).
- Q: ¿El índice es el servicio externo histórico de Firebase? → A: No; es el
  índice autoalojado `catalog-api/` sobre PostgreSQL (decisión de stack §4, ya
  construido en S-02). Es **público y sin autenticación** para lectura, igual
  que el contrato de reemplazo de la spec inversa (FR-007/FR-008).
- Q: ¿Se buscan datasets retirados? → A: No; la búsqueda y la navegación solo
  devuelven datasets **activos** (S-02 ya retira los inactivos de la vista de
  catálogo, spec `014` FR-016).
- Q: ¿Cuándo se aplican los criterios? → A: Al enviar la búsqueda; vaciar los
  criterios y volver a buscar restablece el catálogo activo paginado. La carga
  inicial ya muestra la primera página.

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — Navegar y buscar: dos modos sobre el catálogo activo (Prioridad: P1)

El usuario abre el Marketplace y ve la primera página del catálogo activo del
tipo elegido. Al rellenar criterios y buscar, los resultados se filtran: en
modo «total» solo quedan los datasets que cumplen **todos** los criterios; en
modo «parcial» se devuelve la **unión** de los resultados de cada criterio,
deduplicada. La igualdad es exacta y sin normalizar mayúsculas. Con cero o un
criterio los dos modos coinciden; con dos o más divergen para la misma entrada.
Los resultados se paginan.

**Por qué esta prioridad**: es el comportamiento central del dominio: la
dualidad total/parcial es la decisión de negocio P15 ratificada (los DOS modos
son correctos), y la navegación paginada sin criterios es la decisión de
negocio A-58.

**Prueba independiente**: con el formulario vacío, ver la primera página del
catálogo activo; buscar la misma entrada con dos o más criterios en modo total
y parcial y comprobar que los conjuntos difieren; repetirla con un solo
criterio y comprobar que coinciden; comparar con los 17 tests de `02-busqueda`
(fidelidad del legado en ≥1 criterio).

**Escenarios de aceptación**:

1. **Dado** el formulario vacío, **cuando** se abre el Marketplace, **entonces**
   se muestra la primera página de los datasets activos del tipo elegido, con
   su total y controles de paginación (A-58; cambio de negocio 2026-12-06).
2. **Dado** una búsqueda en modo total con dos o más criterios rellenados,
   **cuando** se ejecuta, **entonces** solo devuelven resultados los datasets
   que cumplen TODOS los criterios, sin normalizar mayúsculas (`02-busqueda`,
   RN-39).
3. **Dado** la misma entrada en modo parcial (casilla marcada), **cuando** se
   ejecuta, **entonces** se devuelve la unión de los resultados de cada
   criterio, deduplicada (`02-busqueda`, RN-40).
4. **Dado** una búsqueda con dos o más criterios en ambos modos, **cuando** se
   comparan los resultados, **entonces** DIFIEREN: la misma entrada devuelve
   conjuntos distintos (`02-busqueda`, RN-40; A-20 cerrada).
5. **Dado** una búsqueda con cero o un criterio, **cuando** se comparan ambos
   modos, **entonces** los resultados COINCIDEN (`02-busqueda`: convergencia
   con ≤1 criterio; con 0, ambos muestran el catálogo activo por A-58).
6. **Dado** un criterio dejado vacío, **cuando** se ejecuta la búsqueda,
   **entonces** el vacío no filtra: no restringe el resultado (`02-busqueda`,
   RN-39).
7. **Dado** resultados que exceden una página, **cuando** el usuario avanza o
   retrocede de página, **entonces** ve el resto de resultados del mismo
   filtro, sin duplicados ni huecos.

---

### Historia de usuario 2 — Taxonomías cerradas e idénticas al publicar y al buscar (Prioridad: P2)

Los valores de los criterios son listas cerradas, idénticas en el formulario
de publicación y en el de búsqueda. En el cliente nuevo son los **códigos
estándar** ya adoptados por S-02: formato genómico (BAM/CRAM/VCF), sexo (FHIR
AdministrativeGender), modalidad (códigos DICOM XR/PET), anatomía (SNOMED CT
Leg/Pancreas) y fabricante de dispositivo (Shimadzu/LG Biocare). El formulario
no permite valores fuera de las listas.

**Por qué esta prioridad**: garantiza que lo publicado es buscable con los
mismos vocabularios; la equivalencia publicación-búsqueda es lo que hace útil
el índice.

**Prueba independiente**: comparar las listas ofrecidas al publicar y al
buscar y comprobar que son las mismas y en el mismo orden; comprobar que no se
puede introducir un valor fuera de las listas; el legado lo congela en
`09-formularios-taxonomias` (RN-38) y S-02 lo moderniza en el cliente nuevo.

**Escenarios de aceptación**:

1. **Dado** el formulario de publicación (S-02) y el de búsqueda (S-06),
   **cuando** se comparan sus listas de valores, **entonces** son idénticas y
   con el mismo orden, expresadas con los códigos estándar de la decisión §5
   (`09-formularios-taxonomias`, RN-38; spec `014` FR-023/FR-024).
2. **Dado** un usuario en el buscador, **cuando** intenta introducir un valor
   fuera de las listas, **entonces** no puede: los valores provienen de las
   listas cerradas fijadas en el código.

---

### Historia de usuario 3 — El índice: servicio público sin autenticación (Prioridad: P2)

La búsqueda se resuelve contra el índice autoalojado `catalog-api/`
(PostgreSQL), que es público y **no exige autenticación** para lectura. El
cliente consulta el índice mediante una única petición por búsqueda/página, y
la API devuelve los datasets con la misma forma de datos que el catálogo.

**Por qué esta prioridad**: es la fuente de verdad del catálogo visible; el
índice histórico estaba extinto y la spec inversa fija el contrato de
reemplazo (servicio público, sin autenticación, lecturas al montar).

**Prueba independiente**: observar las peticiones del cliente al índice y
comprobar que no llevan credenciales; comprobar que una búsqueda hace una sola
lectura por página, no cuatro.

**Escenarios de aceptación**:

1. **Dado** el cliente buscando, **cuando** consulta el índice, **entonces** lo
   hace contra `catalog-api/`, público y sin autenticación de ningún tipo
   (`specs/006-.../spec.md` FR-007/FR-008, contrato de reemplazo).
2. **Dado** una búsqueda o un cambio de página, **cuando** el cliente consulta
   el índice, **entonces** realiza **una** lectura (antes eran cuatro descargas
   por visita por la duplicación, A-26).

---

### Historia de usuario 4 — Un solo buscador moderno, sin duplicación ni deuda de UI (Prioridad: P3)

El buscador es **uno**: un único formulario que unifica genómica e imagen
mediante un selector de tipo, con un único modo total/parcial. Desaparecen la
copia gemela con omisión (A-22), las cuatro instancias y cuatro descargas por
visita (A-26), la tercera lectura huérfana con render roto (A-28) y la
dependencia de un JavaScript de interfaz no cargado (A-30): la UI nueva es
Tailwind, sin acordeones de Bootstrap muertos.

**Por qué esta prioridad**: son anomalías de estructura y deuda de UI que
encarecen cada cambio (deben aplicarse por duplicado) y degradan la página;
modernizarlas deja un único punto de mantenimiento.

**Prueba independiente**: montar el Marketplace y comprobar que solo hay una
instancia de formulario y una lectura por búsqueda; comprobar que no existe el
componente huérfano ni manejadores muertos; comprobar que no hay dependencia
de un JS de acordeón no cargado.

**Escenarios de aceptación**:

1. **Dado** el Marketplace nuevo, **cuando** se compara con el legado,
   **entonces** hay un único formulario (con selector de tipo) en lugar de dos
   copias gemelas (A-22 corregida).
2. **Dado** el Marketplace nuevo, **cuando** se monta, **entonces** hay un solo
   punto de lectura del índice y una sola lectura por búsqueda/página (A-26 y
   A-28 corregidas).
3. **Dado** el Marketplace nuevo, **cuando** se inspecciona la UI, **entonces**
   no depende de un JavaScript de interfaz no cargado para plegar/desplegar
   (A-30 corregida).

---

### Casos límite

- ¿Formulario vacío? → Primera página del catálogo activo del tipo elegido
  (A-58); total y parcial coinciden.
- ¿Misma búsqueda con dos criterios en total y parcial? → Conjuntos distintos:
  intersección frente a unión (A-20, RN-39/RN-40).
- ¿Cero o un criterio? → Los dos modos coinciden (`02-busqueda`); con 0
  muestran el catálogo activo (A-58).
- ¿Un criterio vacío? → No filtra (RN-39).
- ¿Mayúsculas y minúsculas? → Sin normalizar: distinguen (RN-39).
- ¿Valor fuera de las taxonomías? → No puede introducirse: listas cerradas
  (RN-38).
- ¿Resultados que exceden una página? → Se paginan sin duplicados ni huecos.
- ¿Dataset retirado o inactivo? → No aparece en búsqueda ni navegación (S-02,
  spec `014` FR-016).
- ¿Índice caído o lento? → El cliente muestra el error y permite reintentar; la
  lectura de catálogo no bloquea el resto de la aplicación.
- ¿Dirección de propietario? → Criterio opcional de igualdad exacta; vacío no
  filtra.

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: El buscador DEBE ofrecer dos modos conmutados por una casilla:
  «total» (sin casilla) como **intersección exacta** de los criterios
  rellenados y «parcial» (con casilla) como **unión deduplicada** de los
  resultados de cada criterio (`02-busqueda`, RN-39/RN-40; P15; A-20 cerrada).
- **FR-002**: La igualdad de criterios DEBE ser exacta y **sin normalizar
  mayúsculas**; un criterio vacío NO DEBE filtrar (`02-busqueda`, RN-39).
- **FR-003**: Con dos o más criterios, los resultados de los dos modos DEBEN
  divergir para la misma entrada; con cero o un criterio DEBEN coincidir
  (`02-busqueda`, RN-39/RN-40).
- **FR-004**: Con **cero criterios**, el cliente DEBE mostrar los datasets
  **activos** del tipo elegido de forma **paginada**, y al introducir criterios
  DEBE filtrar los resultados (CAMBIO; A-58, decisión de negocio 2026-12-06).
- **FR-005**: Los resultados DEBEN paginarse con un tamaño de página fijo
  (por defecto 20), mostrando el total y permitiendo avanzar y retroceder sin
  duplicados ni huecos (A-58).
- **FR-006**: La búsqueda y la navegación DEBEN devolver **solo** datasets
  activos; los retirados o inactivos NO DEBEN aparecer (SIN CAMBIO de fondo;
  S-02, spec `014` FR-016).
- **FR-007**: Los valores de los criterios DEBEN ser listas cerradas de códigos
  estándar, idénticas al publicar y al buscar: genómica (formato BAM/CRAM/VCF,
  sexo FHIR AdministrativeGender), imagen (modalidad DICOM XR/PET, anatomía
  SNOMED CT Leg/Pancreas, fabricante Shimadzu/LG Biocare); los campos no
  mapeados (edad, país, resolución) son criterios opcionales (RN-38; decisión
  de stack §5; spec `014` FR-023/FR-024).
- **FR-008**: El formulario NO DEBE permitir introducir valores fuera de las
  listas cerradas (`09-formularios-taxonomias`, RN-38).
- **FR-009**: El índice DEBE ser el servicio `catalog-api/` sobre PostgreSQL,
  **público y sin autenticación** para lectura, consultado por el cliente con
  una respuesta con la misma forma de datos del catálogo (SIN CAMBIO de
  contrato; `specs/006-.../spec.md` FR-007/FR-008; decisión de stack §4).
- **FR-010**: La API del índice DEBE implementar las semánticas de FR-001..FR-003
  sobre los metadatos estándar y DEBE devolver, para cada dataset, la misma
  forma de datos que la lectura de catálogo (identificador, propietario, precio
  en wei, vigencia y metadatos), de modo que el cliente filtre sin cambiar la
  forma de los datos (decisión de stack §4).
- **FR-011**: Una búsqueda o un cambio de página DEBE producir **una** lectura
  del índice, no varias por duplicación de formularios (CAMBIO; A-26/A-28
  corregidas).
- **FR-012**: El buscador DEBE ser **uno** solo, con un selector de tipo
  (genómica/imagen) que muestra los criterios aplicables a cada tipo; NO DEBE
  existir una copia gemela con omisión (CAMBIO; A-22 corregida).
- **FR-013**: La UI del buscador NO DEBE depender de un JavaScript de interfaz
  no cargado para plegar/desplegar; se reconstruye con el stack nuevo (CAMBIO;
  A-30 corregida; decisión de stack §7/§8).

### Cambios de comportamiento y su amparo

Esta spec **preserva** RN-39/RN-40 (dos modos, igualdad exacta, vacío no
filtra, convergencia ≤1 / divergencia ≥2; P15; A-20 cerrada) y el contrato de
índice público sin autenticación de la spec inversa. **Cambia**, con decisión
registrada, el caso de cero criterios en el cliente nuevo (de vacío a catálogo
activo paginado; **A-58**, negocio 2026-12-06). **Corrige** A-22, A-26, A-28 y
A-30 en el cliente nuevo, conforme a su tratamiento «corregir en
modernización» del registro. La adopción de taxonomías estándar ya la autorizó
la decisión de stack §5 y la ejecutó S-02; S-06 la consume.

### Impacto en el árbitro (tests congelados)

- **SIN CAMBIO y permanecen en verde**: `02-busqueda-parcial-total` (17 tests,
  congela el **cliente LEGADO**) y `09-formularios-taxonomias` (congela el
  cliente LEGADO y las listas propietarias). El cambio A-58 y las correcciones
  A-22/A-26/A-28/A-30 viven en `client-v2/` y `catalog-api/`; no tocan la
  transcripción congelada del legado.
- La batería base DEBE quedar **235/235** en verde sin modificar ningún test de
  caracterización.
- Se DEBEN añadir tests nuevos que demuestren la equivalencia de la semántica
  moderna con RN-39/RN-40 para ≥1 criterio (mismo contraste R1/R2/R3 del test
  `02-busqueda`), y tests de navegación paginada para el caso de 0 criterios
  (A-58).

### Entidades clave

- **Búsqueda total**: intersección exacta de los criterios rellenados, sin
  normalizar mayúsculas; el vacío no filtra.
- **Búsqueda parcial**: unión deduplicada de resultados por criterio.
- **Navegación paginada**: catálogo activo del tipo elegido, por páginas, con
  total y sin duplicados ni huecos (A-58).
- **Taxonomía cerrada estándar**: lista de códigos fijada en el código
  (FHIR/SNOMED/DICOM), idéntica en publicar y buscar.
- **Índice**: `catalog-api/` sobre PostgreSQL, público y sin autenticación;
  proyección del catálogo; no es la fuente de verdad de la vigencia ni del
  precio (S-02).
- **Resultado de búsqueda**: dataset activo con identificador, propietario,
  precio en wei y metadatos estándar, en la misma forma que la lectura de
  catálogo.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: El árbitro completo sigue en **235/235**, sin modificar ningún
  test congelado ni ningún fichero del legado (`client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `build/`, `server.js`).
- **SC-002**: Con el formulario vacío, el Marketplace muestra la primera página
  del catálogo activo del tipo elegido, con total y controles de paginación
  (A-58).
- **SC-003**: La misma búsqueda con dos o más criterios devuelve conjuntos
  distintos en modo total y parcial; con cero o un criterio devuelve el mismo
  conjunto; el contraste coincide con RN-39/RN-40 (equivalencia demostrada con
  tests nuevos).
- **SC-004**: Ningún resultado incluye datasets retirados o inactivos.
- **SC-005**: Una búsqueda o cambio de página produce una sola lectura del
  índice; hay un único formulario y ningún componente huérfano (A-22/A-26/A-28).
- **SC-006**: Las listas de valores del buscador coinciden en valores y orden
  con las de publicación (códigos estándar), y no admiten valores fuera de las
  listas (RN-38).
- **SC-007**: `git diff` de `client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `server.js` y `secret.js` está vacío.

## Assumptions

- El comportamiento de búsqueda está fijado por
  `specs/006-busqueda-indice-catalogo/spec.md`; esta spec lo moderniza en
  `client-v2/` y `catalog-api/`.
- El índice ya existe y está poblado por S-02 (spec `014`); S-06 solo añade la
  consulta/filtrado y la UI, sin reescribir la ingesta ni la verificación
  on-chain.
- Las taxonomías estándar y su correspondencia con las del legado ya las fijó
  la decisión de stack §5 y las implementó S-02 (FR-023/FR-024); S-06 no
  re-decide la tabla de equivalencia.
- El stack del cliente (Vite + React + TypeScript + TanStack Query) y la UI
  (Tailwind/shadcn) son los de la decisión de stack §7/§8; la búsqueda usa
  TanStack Query como capa de datos del índice.
- El tamaño de página por defecto (20) es un valor razonable de producto para
  esta fase; otras cifras o infinite-scroll quedan para evolución.
- No se añaden dependencias nuevas para la búsqueda; se reutilizan las ya
  aprobadas (TanStack Query, `pg`, `ethers`). Cualquier dependencia adicional
  exigiría justificación y aprobación (constitución, Principio IV).
