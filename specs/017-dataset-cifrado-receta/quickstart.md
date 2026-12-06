# Quickstart: Dataset físico: cifrado, troceado e identificación (modernizado)

**Feature**: `017-dataset-cifrado-receta` | **Date**: 2026-12-06

Guía de validación manual. No sustituye a los tests: es el recorrido que
demuestra el comportamiento de la spec de punta a punta. Los tests unitarios
no necesitan Docker; la integración con Kubo/Cluster es opcional.

## 1. Prerrequisitos

- Node.js 20+ y npm.
- Docker 26+ con Compose v2.
- Dependencias instaladas en la raíz y en `client-v2/`.
- Navegador moderno en contexto seguro (`http://localhost` cuenta como
  contexto seguro) con Web Crypto, Web Workers e IndexedDB.
- S-02 operativo para el paso 2 (contrato desplegado, `catalog-api`
  migrado/arrancado y `VITE_CONTRACT_ADDRESS` configurado), como en
  `specs/014-catalogo-publicacion-precio/quickstart.md`.
- `server.js` **no** se arranca ni participa (P17).

## 2. Arrancar el almacenamiento

```bash
docker compose up -d kubo ipfs-cluster
docker compose ps          # kubo y cd2-ipfs-cluster en healthy
```

- Kubo: `http://127.0.0.1:5001` (RPC).
- Cluster REST: `http://127.0.0.1:9094` (HTTP plano, sin TLS).

Sondas rápidas:

```bash
curl -s -X POST http://127.0.0.1:5001/api/v0/id | head -c 200
curl -s http://127.0.0.1:9094/health
curl -s http://127.0.0.1:9094/id | head -c 200
```

## 3. Arrancar el cliente nuevo

El plan añade dos proxys al `vite.config.ts` para evitar CORS: `/kubo` →
`http://127.0.0.1:5001` y `/cluster` → `http://127.0.0.1:9094` (con `rewrite`
que quita el prefijo). Con eso, el navegador solo habla con el origen de Vite.

```bash
cd client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_DESPLIEGUE>
VITE_CHAIN_ID=31337
EOF
npm run dev
```

Abrir `http://localhost:5173`, conectar la cartera de un vendedor aprobado y
entrar en **Publish dataset**.

## 4. Paso 1 — publicar el dataset físico

1. Seleccionar un fichero pequeño (por ejemplo, 7 bytes o unos pocos MB).
2. Introducir una **seed no vacía**.
3. Pulsar *Upload & encrypt* y observar:
   - el cifrado ocurre fuera del hilo principal (la UI responde);
   - el progreso por parte avanza (`part_0000.txt`, …);
   - al terminar se muestra el **identificador** (`0x` + 64 hex) y que el
     anclaje está hecho;
   - se muestran la **clave y el IV base**; hay que copiarlos y confirmar que
     se han guardado antes de continuar (después se borran del estado local).

Comprobaciones esperadas:

- Un fichero vacío o una seed vacía se rechazan con error visible.
- Un fichero menor que una parte produce una sola parte.
- Cancelar detiene el job sin bloquear la UI.

## 5. Verificar CID, manifiesto y anclaje

Con el CID del directorio (Kubo lo devuelve al montar; también se puede
recuperar del job en la UI):

```bash
# El directorio tiene un enlace por parte + manifest.json
curl -s -X POST "http://127.0.0.1:5001/api/v0/ls?arg=<DIR_CID>" | head -c 800

# El manifiesto es público y NO contiene clave ni IV
curl -s -X POST "http://127.0.0.1:5001/api/v0/cat?arg=<DIR_CID>/manifest.json"

# El clúster tiene el directorio fijado recursivamente (partes incluidas)
curl -s "http://127.0.0.1:9094/pins/<DIR_CID>"
```

Esperado: aparecen `part_0000.txt`, … y `manifest.json`; el manifiesto contiene
`schemaVersion`, `seed` literal y el descriptor `encryption`; **no** contiene
`key` ni `iv`; el pin del clúster es recursivo.

## 6. Descifrado de referencia (contrato con S-05, SC-009)

El kit `validacion_manual/017-dataset-cifrado-receta/decrypt-reference.mjs`
usa una clave y un IV base fijos, un fichero sintético pequeño y
`partSizeBytes` reducido para ejecutarse en Node sin descargar nada grande:

```bash
node validacion_manual/017-dataset-cifrado-receta/decrypt-reference.mjs
```

Reconstruye las partes aplicando la receta de `contracts/dataset-format.md`
(nonce = `ivBase[0..12) ‖ uint32_be(i)`, descifrado AES-256-GCM con tag de
16 B) y compara con el fichero original byte a byte. También manipula un byte
del ciphertext y comprueba que el descifrado falla.

Para validar el flujo real desde el navegador, el paso 1 muestra la clave y el
IV base al vendedor para que los guarde; hay que copiarlos y confirmar el
guardado. No se publican y se borran del estado local tras la confirmación.
S-05 los pedirá al vendedor al entregar. Para un descifrado real de un fichero
concreto, usar una copia controlada de su clave/IV en un entorno de demo.

## 7. Paso 2 — registrar en el catálogo con S-02

1. Tras el paso 1, avanzar al paso 2.
2. El **Dataset ID** aparece en solo lectura (no editable).
3. Introducir precio (ETH) y metadatos estándar; publicar.

Esperado: precio y metadatos se validan como en S-02 y el dataset se registra
por el flujo existente (`useCatalogMutations.publish`). Los tests de S-02
siguen en verde. Un fallo del paso 1 permite reanudar o reiniciar sin dejar un
registro de catálogo a medias.

## 8. Reanudación, timeouts y cancelación

- Durante la subida, parar Kubo (`docker compose stop kubo`): la operación
  termina en error visible en un tiempo acotado (no espera indefinidamente).
- Volver a arrancar Kubo (`docker compose start kubo`) y reintentar: solo se
  procesan las partes pendientes; las ya ancladas se verifican y se omiten.
- Cerrar/recargar el navegador a mitad: al volver a seleccionar el mismo
  fichero **con la misma seed**, el job se reanuda desde IndexedDB. Cambiar la
  seed inicia un job nuevo.
- Cancelar: el job se detiene, se limpia su estado local y la UI queda libre.
- Borrar los datos del sitio: el job no se reanuda y se reinicia con clave/IV
  nuevos.

## 9. Identidad y receta (comprobaciones puntuales)

- El identificador del dataset es `0x` + 64 hex y procede del digest del CID
  del directorio (no de un hash del CID).
- La seed es obligatoria y no vacía; sin ella el paso 1 no avanza.
- El vendedor ve la clave y el IV base al terminar el paso 1 y confirma que los
  guarda; después se borran del estado local.
- Cambiar solo la seed (con el resto fijo) cambia el CID del directorio.
- Con el mismo fichero y la misma seed, dos publicaciones generan clave e IV
  distintos (el CID cambia).
- Los nombres siguen `part_%04d.txt`; a partir de 1000 partes aparece
  `part_1000.txt` (los tests lo cubren con partes sintéticas).

## 10. Pruebas automatizadas

Sin Docker (unitarios, mocks):

```bash
npm test                      # raíz: árbitro 235/235, sin cambios
cd client-v2 && npm test      # Vitest: cid, cripto, manifiesto, pipeline, pasos
cd client-v2 && npx tsc -b    # tipos
```

Con Docker (integración opcional; se salta si no hay servicios):

```bash
docker compose up -d kubo ipfs-cluster
cd client-v2 && npm test      # storage.integration.test.ts si las sondas responden
```

Si Kubo o el clúster no responden en la sonda corta, la integración se **salta**
con un mensaje claro (mismo patrón que
`catalog-api/test/catalog-api.test.js:37-65`). No se generan ni descargan 5 GB
en CI: los casos de escala usan partes sintéticas reducidas. La prueba manual
máxima es de 5 GB.

## 11. Casos que deben fallar de forma controlada

- Fichero vacío o seed vacía → rechazo visible; no se crea dataset.
- Navegador sin Web Crypto/Workers/IndexedDB → error claro; no se inicia.
- Kubo/Cluster caídos o timeout → error visible con reintento.
- Editar el Dataset ID en el paso 2 → imposible (solo lectura).
- Intentar leer la clave/IV desde el manifiesto o IPFS → no existen.
- `server.js` arrancado por error → la app no lo llama.

## 12. Límites de esta fase

- La descarga y el descifrado del comprador, la entrega/rechazo/recuperación de
  claves (S-05), la búsqueda (S-06) y la infraestructura (S-10) quedan fuera.
- S-07 no usa `server.js` y no modifica el legado (`client/`, `contracts/`,
  `installed_contracts/`, `migrations/`, `build/`, `secret.js`).
- El tiempo total de cifrado/subida depende de red y disco; lo que se garantiza
  es memoria acotada por parte, reanudación y UI responsiva.

## 13. Impacto de escala (FR-021)

- **Ciphertext**: aproximadamente el tamaño en claro más 16 B por parte (tag
  GCM): `len(parte cifrada) = len(parte clara) + 16`.
- **Disco de Kubo**: guarda el ciphertext de las partes y el `manifest.json`;
  no se sube el fichero en claro ni se duplica el fichero completo.
- **Almacenamiento del navegador**: IndexedDB guarda solo metadatos del job
  (huella, seed, clave/IV del job, partes y CIDs), nunca el contenido.
- **Memoria**: pico acotada por un múltiplo pequeño de `partSizeBytes`
  (≈2–3× 30 MB) y constante respecto al tamaño del fichero; la UI sigue
  responsiva porque el cifrado ocurre en un Web Worker.
- **Tiempo**: depende de la red y del disco; no es un SLA. La reanudación
  evita repetir partes ya ancladas.
- **Validación**: CI usa partes sintéticas con `partSizeBytes` reducido y no
  genera ni descarga 5 GB; la prueba manual máxima de esta fase es de 5 GB
  (`validacion_manual/017-dataset-cifrado-receta/pruebas-ui.md`, T9).
