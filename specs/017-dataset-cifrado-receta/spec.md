# Especificación de la feature: Dataset físico: cifrado, troceado e identificación (modernizado)

**Feature Branch**: `017-dataset-cifrado-receta`

**Created**: 2026-12-06

**Status**: Draft

**Input**: Fase 6 del plan de modernización (`plan-de-modernizacion.md:67`):
S-07 Dataset físico, aterrizando **A-15** (la seed cumple su función), **A-17**
(timeouts de subida) y **A-25** (roundtrip en un único punto). El dominio lo
delimita la spec inversa `specs/007-dataset-cifrado-receta/spec.md`, que es su
contrato de origen. Las decisiones de negocio y diseño que autorizan los
cambios se cerraron con el negocio el 2026-12-06 y se citan una a una más
abajo (constitución, Principio I).

**Naturaleza de esta spec**: ES UNA SPEC DE DESTINO. Describe el comportamiento
MODERNIZADO del dataset físico. Cada cambio respecto de lo congelado cita la
decisión de negocio o de diseño que lo autoriza (constitución, Principio I). El
comportamiento que no cambia se preserva tal cual y sigue congelado por el
árbitro. La spec inversa describe el comportamiento ACTUAL y no se modifica.

**Alcance**: la identidad física del dataset (roundtrip bytes32↔base58), la
receta de troceado y nombrado con la seed en un manifiesto, el cifrado
AES-256-GCM por parte en Web Worker, la subida reanudable con timeouts y
estados de error, el anclaje realizado por el cliente contra Kubo y el clúster
IPFS, la publicación en dos pasos integrada con S-02, la escala a datasets de
cientos de GB con memoria acotada por parte (validación hasta 5 GB) y el
contrato de formato que S-05 necesita para descifrar.

**Fuera de alcance**: la descarga y el descifrado del comprador, la
entrega/rechazo/recuperación de claves (S-05), el registro on-chain de precio y
metadatos (S-02, que solo se consume como flujo existente), la búsqueda (S-06),
la infraestructura del clúster (S-10) y cualquier cambio en el legado
(`client/`, `contracts/`, `server.js`, `secret.js`, `migrations/`, `build/`).

## Contrato de formato del dataset (fijado para S-05)

Este contrato es el acuerdo entre S-07 (publicación) y S-05 (entrega y
descifrado). S-05 puede descifrar cada parte con la clave y el IV base
entregados y el manifiesto público del directorio; S-07 no implementa la
descarga ni el descifrado.

- **Algoritmo**: AES-256-GCM con Web Crypto nativo. Se descarta Enigma
  (decisión de stack §9, sustitución aprobada).
- **Clave**: 32 bytes aleatorios por dataset, generados en el navegador. Es
  secreta; se entrega al comprador por S-05 y NUNCA se incluye en el manifiesto,
  en IPFS ni en claro en la cadena.
- **IV base**: 16 bytes por dataset. Los primeros 12 bytes son aleatorios; los
  últimos 4 se reservan. Se entrega al comprador por S-05.
- **Nonce por parte**: 16 bytes formados por los primeros 12 bytes del IV base
  seguidos del índice de parte (0-based) como entero sin signo de 4 bytes en
  big-endian. Así cada parte usa un nonce único y S-05 lo reconstruye a partir
  del IV base y el índice. La reutilización de nonce con la misma clave es un
  fallo grave y está prohibida.
- **Tag**: 16 bytes de autenticación GCM. El contenido cifrado de cada parte es
  `ciphertext || tag`, con el tag en los últimos 16 bytes. La longitud del
  ciphertext es igual a la de la parte en claro.
- **Tamaño de parte**: 30.000.000 bytes de texto en claro (receta congelada;
  la última parte puede ser menor).
- **Nombrado de partes**: `part_%04d.txt`, índice 0-based, relleno de ceros a
  un mínimo de 4 dígitos (`part_0000.txt`, `part_0001.txt`, …, `part_1000.txt`),
  equivalente a los umbrales de renombrado 10/100/1000 del legado.
- **Manifiesto**: entrada `manifest.json` dentro del directorio del dataset,
  con al menos:

  ```json
  {
    "schemaVersion": "1.0",
    "seed": "<cadena exacta introducida por el vendedor>",
    "encryption": {
      "algorithm": "AES-256-GCM",
      "keyBytes": 32,
      "ivBytes": 16,
      "tagBytes": 16,
      "partSizeBytes": 30000000,
      "partNamePattern": "part_%04d.txt",
      "partCount": 0,
      "plaintextBytes": 0
    }
  }
  ```

  El manifiesto no contiene la clave ni el IV; la seed no es un secreto y se
  guarda literal. El plan puede añadir campos, pero no quitar los anteriores.

## Escenarios y pruebas de usuario *(obligatorio)*

### Historia de usuario 1 — La identidad del dataset es un roundtrip exacto y una sola utilidad (Prioridad: P1)

El identificador del dataset se obtiene extrayendo el digest SHA2-256 de 32
bytes contenido en el CID estándar del directorio y expresándolo en base58 con el prefijo
multihash «1220», y de vuelta exactamente igual. El cliente moderno concentra
la conversión en una única utilidad; el legado no se toca. Cualquier carácter
alterado del identificador rompe la conversión de vuelta.

**Por qué esta prioridad**: la identidad es la llave del sistema (registro,
búsqueda, compra, entrega); su exactitud está congelada y su dispersión en diez
copias es deuda confirmada (A-25).

**Prueba independiente**: convertir un digest de 32 bytes a base58 con prefijo
«1220» y de vuelta, comprobando la igualdad byte a byte; probar los extremos
(digest cero y máximo); alterar un carácter y comprobar que el roundtrip se
rompe; verificar que hay una sola utilidad en el cliente moderno.

**Escenarios de aceptación**:

1. **Dado** un digest de 32 bytes cualesquiera, **cuando** se convierte a
   base58 con prefijo «1220» y de vuelta, **entonces** el resultado es idéntico
   byte a byte (CAMBIO de mantenimiento; A-25, decisión del negocio
   2026-12-06).
2. **Dado** los extremos (digest cero y digest máximo), **cuando** se ejecuta
   el roundtrip, **entonces** ambos se convierten y revierten exactamente
   (SIN CAMBIO de semántica; A-25, roundtrip congelado preservado).
3. **Dado** un identificador en texto con un carácter alterado, **cuando** se
   intenta convertir de vuelta, **entonces** no se recupera el digest original
   (SIN CAMBIO de semántica; roundtrip congelado preservado).
4. **Dado** un CID estándar devuelto por Kubo, **cuando** el cliente obtiene el
   identificador, **entonces** normaliza el CID (si es CIDv1, a su forma CIDv0
   base58), extrae el digest de 32 bytes y lo devuelve como `0x` + 64 dígitos
   hexadecimales (CAMBIO; decisión del negocio 2026-12-06, decisión 4; ya no se
   exige que el CID coincida con el del legado).

---

### Historia de usuario 2 — La receta se preserva y la seed varía el CID sin derivar la clave (Prioridad: P1)

El dataset se trocea en partes de 30.000.000 bytes y se nombran `part_0000.txt`
con los umbrales 10/100/1000 del legado; las partes se empaquetan bajo un
directorio con un enlace por parte. La seed (obligatoria y no vacía) que
introduce el vendedor se guarda literal en un `manifest.json` dentro del
directorio, de modo que dos seeds
distintas producen CIDs de directorio distintos (P16b); la seed NO se usa para
derivar la clave ni el IV, que siguen siendo aleatorios.

**Por qué esta prioridad**: la receta hace reproducible lo publicado y la seed
recupera su función diseñada sin comprometer la fortaleza de la clave (A-15,
cerrada por P16/P16b).

**Prueba independiente**: trocear un fichero de referencia y comprobar tamaño
de parte y nombres en las fronteras 10/100/1000; con clave e IV fijos, cambiar
solo la seed y comprobar que el CID del directorio cambia; comprobar que la
seed no aparece en la derivación de clave ni de IV.

**Escenarios de aceptación**:

1. **Dado** un fichero de cualquier tamaño, **cuando** se trocea, **entonces**
   todas las partes salvo la última tienen 30.000.000 bytes de texto en claro
   (SIN CAMBIO; receta congelada, decisión 4 del 2026-12-06).
2. **Dado** la generación de nombres, **cuando** el número de partes cruza
   10/100/1000, **entonces** los nombres siguen `part_%04d.txt` con el relleno
   del legado (SIN CAMBIO; receta congelada, decisión 4).
3. **Dado** un dataset empaquetado, **cuando** se consulta su estructura,
   **entonces** es un directorio con un enlace por parte y un `manifest.json`
   (CAMBIO: se añade el manifiesto; A-15/P16b, decisión 1 del 2026-12-06).
4. **Dado** la misma entrada (fichero, clave e IV fijos), **cuando** se cambia
   solo la seed, **entonces** el CID del directorio cambia (CAMBIO; A-15/P16b,
   decisión 1).
5. **Dado** la seed introducida, **cuando** se genera la clave y el IV,
   **entonces** la seed no interviene: clave e IV son aleatorios (SIN CAMBIO;
   A-15/RN-44, semántica de clave aleatoria preservada).
6. **Dado** un dataset moderno, **cuando** se compara con el CID del legado,
   **entonces** NO se exige coincidencia: se usa el CID estándar de Kubo
   (CAMBIO; decisión 4 del 2026-12-06).
7. **Dado** el paso 1 sin seed o con seed vacía, **cuando** el vendedor intenta
   continuar, **entonces** se rechaza con un error visible (SIN CAMBIO; el
   legado exige seed no vacía, `Forms.js:280`).

---

### Historia de usuario 3 — Cifrado AES-256-GCM por parte, en Web Worker, con memoria acotada (Prioridad: P1)

Cada parte se cifra de forma independiente con AES-256-GCM usando una clave
aleatoria de 32 bytes y el nonce derivado del IV base y del índice de parte. El
cifrado se ejecuta fuera del hilo principal (Web Worker) para que la interfaz
siga respondiendo, y la memoria pico queda acotada por el tamaño de parte, no
por el tamaño del fichero. Un dataset de cientos de GB se publica sin cargar el
fichero completo en memoria.

**Por qué esta prioridad**: define quién puede descifrar y hace viable el
tamaño real de los datos genómicos; el cifrado por parte es además lo que
permite reanudar (A-17) sin repetir claves ni nonces.

**Prueba independiente**: cifrar un fichero de prueba y verificar que cada
parte se descifra con la clave, el IV base y el índice según el contrato;
publicar un fichero grande y comprobar que la memoria del navegador no crece
con el tamaño del fichero; comprobar que la interfaz responde durante el
cifrado.

**Escenarios de aceptación**:

1. **Dado** un fichero y una clave aleatoria de 32 bytes e IV base de 16 bytes,
   **cuando** se cifra cada parte, **entonces** cada parte es un mensaje
   AES-256-GCM independiente con nonce único y tag de 16 bytes (CAMBIO;
   decisión 3 y 9 del 2026-12-06; Enigma descartado, stack §9).
2. **Dado** un dataset de 5 GB (prueba máxima de validación), **cuando** se
   cifra y sube, **entonces** la memoria pico del navegador está acotada por un
   múltiplo pequeño del tamaño de parte y no por el tamaño del fichero (CAMBIO;
   decisión 8).
3. **Dado** el cifrado en curso, **cuando** el usuario interactúa con la
   interfaz, **entonces** la interfaz responde y muestra el progreso por parte
   (CAMBIO; decisión 3; Web Worker).
4. **Dado** dos publicaciones del mismo fichero con la misma seed, **cuando**
   se generan clave e IV, **entonces** clave e IV difieren entre publicaciones
   (SIN CAMBIO; A-15/RN-44, aleatoriedad preservada).
5. **Dado** un fallo o cierre inesperado, **cuando** el usuario reanuda,
   **entonces** las partes ya cifradas y ancladas no se vuelven a cifrar ni a
   subir (CAMBIO; A-17, decisión 6).

---

### Historia de usuario 4 — Subida reanudable: progreso, timeouts y estados de error (Prioridad: P2)

Cada operación de red (comprobación de Kubo, subida de parte, anclaje en el
clúster, montaje del directorio) tiene un tiempo máximo de espera y un estado
de error visible. Si una parte falla, la interfaz muestra el error, ofrece
reintentar y permite reanudar la publicación sin repetir las partes ya
ancladas. La interfaz nunca se queda colgada esperando indefinidamente.

**Por qué esta prioridad**: A-17 describe el fallo más frustrante del flujo
(solo consola, espera indefinida); sin reanudación, un dataset grande no es
publicable de forma práctica.

**Prueba independiente**: provocar un fallo de red en una parte y comprobar que
aparece un error en un tiempo acotado; reanudar y comprobar que las partes ya
ancladas no se re-suben y que el directorio se completa; cancelar y reanudar.

**Escenarios de aceptación**:

1. **Dado** una subida de parte que falla, **cuando** transcurre el tiempo
   máximo configurado, **entonces** la operación termina en error visible y la
   interfaz no queda esperando indefinidamente (CAMBIO; A-17, decisión 6).
2. **Dado** un error de subida, **cuando** el usuario elige reintentar,
   **entonces** solo se reintentan las partes pendientes y no las ya ancladas
   (CAMBIO; A-17, decisión 6).
3. **Dado** un job interrumpido, **cuando** el usuario reanuda en el mismo
   navegador, **entonces** el job continúa desde el registro local de partes y
   se verifica que las partes ancladas siguen disponibles (CAMBIO; A-17,
   decisión 6).
4. **Dado** un job en curso, **cuando** el usuario cancela, **entonces** se
   detiene y se limpia su estado local, sin dejar la interfaz bloqueada
   (CAMBIO; A-17, decisión 6).
5. **Dado** un job completado, **cuando** termina, **entonces** se informa del
   progreso final, del identificador obtenido y del anclaje (CAMBIO;
   decisión 6).

---

### Historia de usuario 5 — El anclaje lo hace el cliente contra Kubo y el clúster (Prioridad: P2)

El navegador del vendedor sube las partes a Kubo (`:5001`) y ancla el
directorio en el clúster IPFS (`:9094`). El servidor legado `server.js` no
participa: sigue siendo un banco de pruebas roto y sin papel productivo (P17).
Al terminar, el directorio y sus partes son recuperables y quedan anclados.

**Por qué esta prioridad**: delimita la responsabilidad real del anclaje y
elimina la dependencia de un servidor que nunca fue productivo.

**Prueba independiente**: publicar desde el cliente moderno y comprobar que el
tráfico va a Kubo y al clúster y no a `server.js`; comprobar que el directorio y
las partes quedan recuperables y anclados.

**Escenarios de aceptación**:

1. **Dado** un vendedor publicando, **cuando** se suben las partes, **entonces**
   las sube el CLIENTE a Kubo `:5001` (CAMBIO; decisión 7 del 2026-12-06;
   stack §6).
2. **Dado** el directorio montado, **cuando** se ancla, **entonces** el CLIENTE
   fija el directorio de forma recursiva en el clúster `:9094` y las partes
   quedan incluidas (CAMBIO; decisión 7; P17).
3. **Dado** el servidor `server.js`, **cuando** la aplicación modernizada
   opera, **entonces** NO lo llama; su comportamiento y su condición de banco
   de pruebas permanecen intactos (SIN CAMBIO; P17, acta 2026-11-18).

---

### Historia de usuario 6 — Publicación en dos pasos integrada con S-02 (Prioridad: P3)

La publicación se divide en dos pasos. En el primero, el vendedor selecciona el
fichero y una seed no vacía; el sistema trocea, cifra, sube, ancla, devuelve el
identificador del dataset y muestra al vendedor la clave y el IV base para que
los guarde, con confirmación explícita antes de borrarlos del estado local. En
el segundo, el identificador se muestra en solo lectura y el vendedor completa
precio y metadatos con el flujo de publicación de S-02, que se conserva tal
cual.

**Por qué esta prioridad**: separa el trabajo pesado del dataset físico del
registro de catálogo y preserva el comportamiento y los tests de S-02.

**Prueba independiente**: completar el paso 1 y comprobar que se obtiene un
identificador; pasar al paso 2 y comprobar que el identificador es de solo
lectura, que precio y metadatos se validan como en S-02 y que la publicación se
registra por el flujo S-02 existente.

**Escenarios de aceptación**:

1. **Dado** un fichero y una seed válidos, **cuando** termina el paso 1,
   **entonces** el sistema devuelve el identificador del dataset y el anclaje
   queda hecho (CAMBIO; decisión 2 del 2026-12-06).
2. **Dado** un identificador obtenido en el paso 1, **cuando** se abre el paso
   2, **entonces** el identificador aparece en solo lectura y no se puede
   editar (CAMBIO; decisión 2).
3. **Dado** el paso 2, **cuando** el vendedor introduce precio y metadatos,
   **entonces** se aplican las mismas validaciones y el mismo registro de S-02,
   sin cambios en su contrato, su índice ni sus tests (SIN CAMBIO; decisión 2;
   `specs/014-catalogo-publicacion-precio/spec.md:32-33`).
4. **Dado** un fallo en el paso 1, **cuando** el usuario vuelve, **entonces**
   puede reanudar o reiniciar sin dejar un registro de catálogo a medias
   (CAMBIO; decisiones 2 y 6).
5. **Dado** el final del paso 1 con el anclaje hecho, **cuando** se muestra la
   clave y el IV base, **entonces** el vendedor debe confirmar que los ha
   guardado y solo después se borran del estado local; S-05 los pedirá al
   entregar (CAMBIO; decisión del negocio 2026-12-06; P14/A-14).

---

### Casos límite

- ¿Fichero vacío o de tamaño 0? → El paso 1 lo rechaza con un error visible; no
  se crea dataset.
- ¿Seed vacía? → El paso 1 lo rechaza con un error visible; la seed es
  obligatoria (fiel al legado, `Forms.js:280`).
- ¿Fichero menor que una parte? → Una sola parte válida (`part_0000.txt`).
- ¿Última parte de tamaño distinto? → Permitida; el ciphertext y el tag se
  ajustan y el manifiesto registra el total en claro.
- ¿Más de 1000 partes? → Los nombres siguen `part_%04d.txt` (p. ej.
  `part_1000.txt`).
- ¿Más de 2³² partes? → Fuera de soporte; el índice de parte es un entero de
  4 bytes y el sistema lo rechaza con un error claro.
- ¿Digest cero o máximo? → El roundtrip es exacto (semántica congelada).
- ¿Carácter alterado en el identificador? → El roundtrip se rompe; no se
  recupera el digest.
- ¿CIDv1 devuelto por Kubo? → Se normaliza a CIDv0 base58 antes de extraer el
  digest.
- ¿Misma seed, mismo fichero? → Clave e IV nuevos por publicación; el CID
  cambia.
- ¿El vendedor cambia la seed al reanudar? → Se trata como un job nuevo: la
  huella de reanudación incluye fichero y seed.
- ¿Clave e IV fijos, seed distinta? → El CID del directorio cambia (función de
  la seed).
- ¿Fallo de red en una parte? → Error visible en tiempo acotado; reintento y
  reanudación sin re-subir lo anclado.
- ¿Cierre del navegador a mitad? → El job se reanuda desde el registro local si
  el almacenamiento del navegador se conserva y coinciden fichero y seed.
- ¿Dónde ve el vendedor la clave y el IV? → Al terminar el paso 1, con
  confirmación de guardado; después se borran del estado local y S-05 los pide
  al entregar.
- ¿Almacenamiento local borrado? → El job no se puede reanudar; se reinicia
  desde cero con clave e IV nuevos.
- ¿Kubo o clúster no disponibles? → Error visible con reintento; nunca espera
  indefinida.
- ¿Dataset de cientos de GB? → Memoria acotada por parte; la validación máxima
  de esta fase es de 5 GB y el tiempo y el disco se documentan según la
  decisión 8.
- ¿Intento de editar el identificador en el paso 2? → Está en solo lectura; no
  se permite.
- ¿Publicación doble del mismo dataset? → Cada job produce su propio
  identificador; la unicidad de catálogo la aplica S-02.

## Requisitos *(obligatorio)*

Todos los requisitos describen el comportamiento DESTINO. Cada cambio respecto
de lo congelado cita su decisión autorizante; lo no citado se preserva del
comportamiento congelado.

### Requisitos funcionales

- **FR-001**: El cliente moderno DEBE concentrar la conversión bytes32↔base58
  con prefijo multihash «1220» en una única utilidad; el roundtrip DEBE ser
  exacto para cualquier digest, incluidos cero y máximo, y un carácter alterado
  DEBE romperlo (CAMBIO de mantenimiento; A-25, decisión del negocio
  2026-12-06; semántica congelada preservada).
- **FR-002**: El sistema DEBE obtener el identificador del dataset a partir del
  digest SHA2-256 de 32 bytes contenido en el CID estándar del directorio, normalizando un
  CIDv1 a CIDv0 base58 cuando corresponda, y DEBE expresarlo como `0x` + 64
  dígitos hexadecimales (CAMBIO; decisión 4 del 2026-12-06).
- **FR-003**: El sistema DEBE trocear el fichero en partes de 30.000.000 bytes
  de texto en claro, salvo la última (SIN CAMBIO; receta congelada).
- **FR-004**: El sistema DEBE nombrar las partes `part_%04d.txt`, índice
  0-based, con relleno mínimo de 4 dígitos, preservando los umbrales
  10/100/1000 (SIN CAMBIO; receta congelada).
- **FR-005**: El sistema DEBE empaquetar las partes bajo un directorio con un
  enlace por parte y un `manifest.json`; el CID del directorio DEBE ser el CID
  estándar de Kubo y NO se exige que coincida con el del legado (CAMBIO:
  manifiesto nuevo y CID estándar; A-15/P16b, decisión 1 y 4).
- **FR-006**: La seed DEBE ser una cadena no vacía (fiel al legado,
  `Forms.js:280`) y el `manifest.json` DEBE contener `schemaVersion`, la seed
  literal del vendedor y un descriptor de cifrado con algoritmo, tamaños de
  clave, IV y tag, tamaño de parte, patrón de nombres, número de partes y bytes
  en claro totales; NO DEBE contener la clave ni el IV (CAMBIO; A-15/P16b,
  decisiones 1 y 9).
- **FR-007**: La seed NO DEBE derivar ni determinar la clave ni el IV: estos
  DEBEN ser aleatorios (clave de 32 bytes, IV base de 16 bytes) y DEBEN diferir
  entre publicaciones aunque el fichero y la seed coincidan (SIN CAMBIO de
  semántica; A-15/RN-44).
- **FR-008**: La seed DEBE afectar al CID del directorio: con el resto de
  entradas fijas, dos seeds distintas DEBEN producir CIDs de directorio
  distintos (CAMBIO; A-15/P16b, decisión 1).
- **FR-009**: El sistema DEBE cifrar cada parte como un mensaje AES-256-GCM
  independiente con la clave del dataset y el nonce derivado del IV base y del
  índice de parte según el contrato de formato; el tag DEBE ser de 16 bytes y
  el contenido DEBE ser `ciphertext || tag` (CAMBIO; decisiones 3 y 9; Enigma
  descartado, stack §9).
- **FR-010**: La reutilización de un nonce con la misma clave DEBE ser
  imposible; cada parte DEBE usar un nonce distinto derivado de su índice
  (CAMBIO; decisión 3 y 9).
- **FR-011**: El cifrado y el trabajo pesado DEBEN ejecutarse fuera del hilo
  principal (Web Worker) y la interfaz DEBE permanecer responsiva y mostrar el
  progreso por parte (CAMBIO; decisión 3).
- **FR-012**: La memoria pico del cliente DEBE quedar acotada por un múltiplo
  pequeño del tamaño de parte y NO DEBE crecer con el tamaño del fichero
  (CAMBIO; decisión 8).
- **FR-013**: El cliente DEBE subir las partes a Kubo (`:5001`) y anclar el
  directorio de forma recursiva en el clúster IPFS (`:9094`) (CAMBIO; decisión
  7; stack §6).
- **FR-014**: El cliente moderno NO DEBE usar `server.js`; este DEBE permanecer
  intacto como banco de pruebas sin papel productivo (SIN CAMBIO; P17, acta
  2026-11-18).
- **FR-015**: Toda operación de red DEBE tener un tiempo máximo de espera
  finito y un estado de error visible; el flujo NO DEBE esperar
  indefinidamente (CAMBIO; A-17, decisión 6).
- **FR-016**: El sistema DEBE ofrecer reintento y reanudación; al reanudar DEBE
  identificar el job por la huella del fichero y la seed, omitir las partes ya
  cifradas y ancladas y verificar que siguen disponibles, sin volver a subirlas
  (CAMBIO; A-17, decisión 6).
- **FR-017**: El sistema DEBE persistir localmente solo el estado necesario del
  job (huella del fichero, seed, clave e IV del job, partes completadas y CIDs)
  el tiempo imprescindible para reanudar. Al completar DEBE mostrar al vendedor
  la clave y el IV base para que los guarde, exigir una confirmación explícita
  de guardado y solo entonces borrarlos del estado local; al cancelar DEBE
  borrarlos. La clave y el IV NO DEBEN publicarse en IPFS, en el manifiesto ni
  en claro en la cadena (CAMBIO; decisiones 6 y 9; P14/A-14; seguridad).
- **FR-018**: El sistema DEBE mostrar el progreso por parte, permitir cancelar
  y mostrar un resumen final con el identificador y el anclaje (CAMBIO;
  decisión 6).
- **FR-019**: La publicación DEBE realizarse en dos pasos: (1) seleccionar
  fichero y seed, trocear, cifrar, subir, anclar y obtener el identificador; (2)
  registrar el identificador en solo lectura junto con precio y metadatos
  mediante el flujo de publicación existente de S-02 (CAMBIO; decisión 2).
- **FR-020**: El paso 2 DEBE reutilizar el flujo, las validaciones, el contrato,
  el índice y los tests de S-02 sin cambios; el identificador DEBE ser de solo
  lectura (SIN CAMBIO en S-02; decisión 2;
  `specs/014-catalogo-publicacion-precio/spec.md:32-33`).
- **FR-021**: El sistema DEBE soportar datasets de cientos de GB con memoria
  acotada por parte, y la documentación de la fase DEBE describir el impacto en
  tiempo de cifrado/subida y en disco (el almacenamiento guarda el ciphertext,
  aproximadamente el tamaño en claro más 16 bytes por parte; no se duplica el
  fichero completo en el almacenamiento del navegador) (CAMBIO; decisión 8).
- **FR-022**: S-07 DEBE fijar y respetar el contrato de formato con S-05
  (algoritmo, clave de 32 bytes, IV base de 16 bytes, derivación del nonce por
  parte, tag de 16 bytes, layout `ciphertext || tag`, nombrado y manifiesto) de
  modo que S-05 pueda descifrar cada parte con la clave, el IV base y el
  manifiesto (CAMBIO; decisión 9).
- **FR-023**: La descarga y el descifrado del comprador, la entrega/rechazo/
  recuperación de claves (S-05), la búsqueda (S-06) y la infraestructura (S-10)
  quedan fuera del alcance de S-07 (SIN CAMBIO de alcance).
- **FR-024**: El legado (`client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `server.js`, `secret.js`, `build/`) DEBE permanecer intacto y
  la batería de caracterización DEBE seguir en 235/235 (SIN CAMBIO;
  estrangulamiento, Principio III).

### Dependencias (Principio IV)

Se justifican y se declaran como aprobadas (stack §9 y decisión del negocio 2026-12-06):

- **kubo-rpc-client**: sustituye al deprecado `ipfs-http-client` del legado para
  hablar con Kubo (`:5001`) y subir/recuperar partes (stack §6 y §9).
- **Cliente de IPFS Cluster**: sustituye al `ipfs-cluster-api` abandonado para
  anclar el directorio en el clúster (`:9094`) (stack §6 y §9); se implementa
  con `fetch` nativo, sin paquete.
- **multiformats**: utilidad estándar para CID, base58, base32 y varint; ya es
  dependencia transitiva de `kubo-rpc-client` y se aprueba como dependencia
  directa (decisión del negocio 2026-12-06) para evitar una implementación
  propia de encodings.
- Se descartan expresamente `@cubbit/enigma`, `web-file-stream` y `bs58`; el
  cifrado y el troceado se rediseñan en S-07 con Web Crypto y la API de ficheros
  del navegador (stack §9).

### Decisiones que autorizan los cambios

| Cambio respecto de lo congelado | Decisión autorizante |
|---|---|
| La seed se guarda en un manifiesto y varía el CID sin derivar la clave | A-15/P16b (acta 2026-11-18) + decisión del negocio 2026-12-06 |
| Timeouts, estados de error y reanudación | A-17 (registro de anomalías) + decisión del negocio 2026-12-06 |
| Utilidad única del roundtrip (el legado no se toca) | A-25 (registro de anomalías) + decisión del negocio 2026-12-06 |
| AES-256-GCM con Web Crypto en lugar de Enigma | Decisión de stack §9 (Enigma descartado) + decisión del negocio 2026-12-06 |
| El anclaje lo hace el cliente contra Kubo/Cluster; `server.js` no se usa | P17 (acta 2026-11-18) + decisión de stack §6 + decisión del negocio 2026-12-06 |
| Publicación en dos pasos con S-02 intacto | Decisión del negocio 2026-12-06 (decisión 2) |
| La receta no exige coincidencia de CID con el legado; CID estándar de Kubo | Decisión del negocio 2026-12-06 (decisión 4) |
| Memoria acotada por parte para cientos de GB | Decisión del negocio 2026-12-06 (decisión 8) |
| Contrato de formato fijado para S-05 | Decisión del negocio 2026-12-06 (decisión 9) |
| Clave/IV mostrados al vendedor al completar el paso 1, con confirmación, y después borrados | P14/A-14 + decisión del negocio 2026-12-06 |
| Seed obligatoria y no vacía | Legado `Forms.js:280` + decisión del negocio 2026-12-06 |
| Reanudación por huella del fichero + seed | A-17 + decisión del negocio 2026-12-06 |
| La utilidad moderna valida prefijo multihash y longitud y rechaza IDs inválidos | A-25 + decisión del negocio 2026-12-06 |
| Prueba de escala máxima de 5 GB | Decisión del negocio 2026-12-06 |
| `kubo-rpc-client` y cliente de IPFS Cluster | Decisión de stack §9 (2026-12-02) |
| `multiformats` como dependencia directa para CID y encodings | Decisión del negocio 2026-12-06 (aprobación de dependencia) |

### Impacto en el árbitro (tests congelados)

- **SIN CAMBIO y permanecen en verde, sin tocar el legado**:
  - `03-identificador` (7 tests): congela el roundtrip bytes32↔base58 con
    prefijo «1220» del LEGADO. La utilidad modernizada preserva la semántica
    del roundtrip y es más estricta con prefijos/longitudes inválidos; se cubre
    con tests nuevos de Vitest y el test congelado no se modifica.
  - `05-receta` (19 tests): congela la receta LEGADA (30.000.000 bytes,
    nombres con umbrales 10/100/1000, enlace de tamaño 37 y directorio base de
    referencia). La receta modernizada preserva el tamaño de parte y los
    umbrales, pero usa el CID estándar de Kubo y añade el manifiesto; como el
    legado no se toca, el test congelado sigue en verde y la receta modernizada
    se cubre con tests nuevos.
  - `09-formularios` y el resto de áreas ajenas a S-07.
- **La batería base DEBE quedar 235/235 en verde sin modificar ningún test
  congelado.** Si algún test exigiera cambio, se citaría la decisión
  correspondiente (A-15/A-17/A-25 o decisión del 2026-12-06) en el commit; el
  objetivo de esta fase es NO necesitar cambios en el legado.
- Los tests nuevos de S-07 (Vitest, cliente) DEBEN cubrir: roundtrip único,
  troceado y nombres, manifiesto y variación por seed, cifrado/descifrado de
  referencia por parte, derivación del nonce, timeouts, reintento y reanudación,
  y la integración en dos pasos con S-02.

### Entidades clave

- **Identificador del dataset**: digest SHA2-256 de 32 bytes contenido en el CID del
  directorio, en texto base58 con prefijo «1220» o como `0x` + 64 hexadecimales;
  roundtrip exacto y utilidad única.
- **Parte**: fragmento de 30.000.000 bytes de texto en claro (la última puede
  ser menor), cifrado de forma independiente y nombrado `part_%04d.txt`.
- **Directorio del dataset**: contenedor con un enlace por parte y un
  `manifest.json`; su CID estándar de Kubo identifica el dataset.
- **Manifiesto**: `manifest.json` público con versión, seed literal y descriptor
  de cifrado; nunca contiene clave ni IV.
- **Clave e IV base**: secretos generados aleatoriamente en el navegador; la
  clave nunca se publica; el IV base se entrega por S-05.
- **Nonce de parte**: 16 bytes derivados del IV base y del índice de parte;
  único por parte.
- **Job de publicación**: estado local necesario para reanudar (identidad del
  fichero, seed, clave e IV del job, partes completadas y CIDs); se limpia al
  completar o cancelar.
- **Anclaje**: subida a Kubo y fijado recursivo del directorio en el clúster,
  realizado por el cliente.
- **Contrato de descifrado**: formato fijado por S-07 que S-05 consume para
  entregar y descifrar; la descarga queda fuera de S-07.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: La batería base de caracterización queda **235/235** en verde sin
  modificar ningún test congelado ni ningún fichero del legado.
- **SC-002**: El roundtrip de identidad es exacto para digests aleatorios, cero y
  máximo, y falla al alterar un carácter; lo demuestran tests nuevos de Vitest.
- **SC-003**: Se publica un dataset de 5 GB (prueba máxima de validación) con la
  memoria pico del navegador acotada por un múltiplo pequeño del tamaño de
  parte, sin crecer con el tamaño del fichero y sin congelar la interfaz; el
  diseño mantiene la misma cota para cientos de GB.
- **SC-004**: Tras un fallo simulado, la reanudación completa la publicación sin
  volver a subir partes ya ancladas (verificado por el registro del job y por
  los CIDs de parte).
- **SC-005**: Ante un fallo de red, la interfaz muestra un error en un tiempo
  acotado y nunca queda esperando indefinidamente; el progreso por parte es
  visible durante toda la subida.
- **SC-006**: Con clave e IV fijos, dos seeds distintas producen CIDs de
  directorio distintos; con el mismo fichero y la misma seed, dos publicaciones
  producen clave e IV distintos.
- **SC-007**: El flujo en dos pasos obtiene el identificador en el paso 1, lo
  muestra en solo lectura en el paso 2 y registra el dataset por el flujo S-02
  sin cambios; los tests de S-02 siguen en verde.
- **SC-008**: El cliente moderno solo usa Kubo (`:5001`) y el clúster
  (`:9094`); no llama a `server.js`, y `git diff` sobre las rutas del legado
  está vacío.
- **SC-009**: Un descifrador de referencia, usando solo la clave y el IV base
  entregados y el `manifest.json` público, reconstruye la secuencia de partes y
  descifra todas las partes correctamente (contrato con S-05).

## Suposiciones

- Los navegadores objetivo soportan Web Crypto AES-GCM, Web Workers, la API de
  ficheros por trozos e IndexedDB en contexto seguro. Si no, la publicación no
  está soportada y se informa con un error claro.
- Kubo devuelve CIDs que el cliente puede normalizar a CIDv0 base58; el
  directorio usa el formato estándar de Kubo (dag-pb). No se exige el CID
  histórico del legado.
- La derivación del nonce fijada aquí (primeros 12 bytes del IV base + índice de
  parte de 4 bytes big-endian) es el contrato mínimo con S-05; el plan puede
  precisar detalles siempre que preserve nonces únicos y reconstruibles desde el
  IV base y el índice.
- El nombre `manifest.json` y los campos mínimos fijados aquí son el contrato
  con S-05; el plan puede añadir campos, pero no quitar los indicados.
- La clave y el IV del job se guardan solo en el almacenamiento local del
  navegador mientras el job está activo; al completar se muestran al vendedor
  para que los guarde, con confirmación explícita, y después se borran. Si el
  usuario borra ese almacenamiento o no guarda la clave/IV, el dataset no podrá
  entregarse y el flujo lo advierte. El IV base no es secreto, pero se entrega
  por S-05 junto con la clave; la clave es secreta.
- La seed es obligatoria y no vacía; el paso 1 no continúa sin ella (fiel al
  legado, `Forms.js:280`). La reanudación identifica el job por la huella del
  fichero y la seed; cambiar la seed inicia un job nuevo.
- La prueba de escala máxima es de 5 GB; los tests automatizados usan partes
  sintéticas y no generan ficheros de ese tamaño en CI.
- `multiformats` se usa para CID, base58, base32 y varint como dependencia
  directa aprobada el 2026-12-06; ya es transitiva de `kubo-rpc-client`.
- Los tiempos máximos de espera concretos se fijan en el plan; esta spec exige
  que sean finitos y que produzcan errores visibles, no valores concretos.
- El rendimiento (tiempo total) depende de la red y del disco y no se fija como
  SLA; lo que se fija es la cota de memoria, la reanudación y la ausencia de
  bloqueo de la interfaz.
- La publicación en dos pasos usa el flujo de S-02 ya implementado
  (`client-v2/src/components/catalog/PublishDatasetForm.tsx` acepta el
  identificador en solo lectura y `useCatalogMutations.ts:131-150` registra el
  dataset); S-07 solo aporta el identificador del paso 1.
- El material sensible del repositorio (`secret.js`) no se menciona ni se
  reproduce en esta spec ni en sus verificadores (regla de secretos).
