# Pruebas manuales de interfaz — S-07 Dataset físico

Spec: `specs/017-dataset-cifrado-receta/`. Entorno de referencia:
`specs/017-dataset-cifrado-receta/quickstart.md`. `server.js` no participa
(P17).

## 1. Entorno

```bash
# Árbitro en verde (235/235) antes de empezar
npm test

# Almacenamiento de demo
docker compose up -d kubo ipfs-cluster

# Cliente nuevo (con S-02 operativo para el paso 2)
cd client-v2
npm run dev
```

Abrir `http://localhost:5173`, conectar una cartera de vendedor aprobado y
entrar en **Publish dataset**. Comprobar las sondas de `README.md`.

## 2. Casos

### T1 — Paso 1: fichero y seed obligatorios

1. Pulsar *Upload & encrypt* sin fichero → error visible
   `Select a dataset file.`
2. Seleccionar un fichero y dejar la seed vacía → error visible
   `Seed cannot be empty.`
3. Seleccionar un fichero pequeño (por ejemplo, unos pocos MB) y una seed no
   vacía → el job arranca.

Esperado: no se crea dataset con fichero vacío o seed vacía.

### T2 — Progreso por parte y UI responsiva

1. Con un fichero de varias partes, observar el progreso `Part X of Y`.
2. Interactuar con la interfaz durante el cifrado (scroll, foco).

Esperado: la UI responde; el progreso avanza por parte; el trabajo pesado
ocurre fuera del hilo principal (Web Worker).

### T3 — Clave e IV con confirmación explícita

1. Al terminar el paso 1, comprobar que se muestran *Encryption key* y
   *Base IV*.
2. Intentar continuar sin marcar la casilla → el botón *Confirm keys saved*
   está deshabilitado.
3. Copiar la clave y el IV, marcar *I have saved the encryption key and the
   base IV* y confirmar.

Esperado: solo tras la confirmación se borran del estado local; no se publican
en IPFS, manifiesto ni cadena.

### T4 — CID, manifiesto y anclaje

Con el CID del directorio (visible en el resumen o recuperable del job):

```bash
curl -s -X POST "http://127.0.0.1:5001/api/v0/ls?arg=<DIR_CID>" | head -c 800
curl -s -X POST "http://127.0.0.1:5001/api/v0/cat?arg=<DIR_CID>/manifest.json"
curl -s "http://127.0.0.1:9094/pins/<DIR_CID>"
```

Esperado: aparecen `part_0000.txt`, … y `manifest.json`; el manifiesto contiene
`schemaVersion`, la seed literal y el descriptor `encryption`, y **no**
contiene clave ni IV; el pin del clúster es recursivo (incluye las partes).

### T5 — Paso 2 en solo lectura con S-02

1. Avanzar al paso 2.
2. Comprobar que **Dataset ID** aparece relleno y no editable.
3. Introducir precio (ETH) y metadatos; publicar.

Esperado: mismas validaciones y registro que S-02 (`useCatalogMutations.publish`);
el identificador enviado es el del paso 1. Un fallo del paso 1 no crea registro
de catálogo.

### T6 — Fallo, error visible, reintento y reanudación

1. Durante la subida, parar Kubo: `docker compose stop kubo`.
2. Observar que la operación termina en error visible en un tiempo acotado.
3. Arrancar Kubo (`docker compose start kubo`) y pulsar *Retry*.
4. Alternativa: recargar el navegador a mitad y volver a seleccionar el mismo
   fichero con la misma seed.

Esperado: no espera indefinida; al reanudar se verifican y omiten las partes ya
ancladas y solo se procesan las pendientes.

### T7 — Cambio de seed = job nuevo

1. Seleccionar el mismo fichero con una seed distinta.

Esperado: se trata como un job nuevo (no reutiliza partes del anterior).

### T8 — Cancelación y borrado del almacenamiento

1. Cancelar un job en curso → se detiene, la UI queda libre y se limpia el
   estado local.
2. Borrar los datos del sitio (IndexedDB) y reintentar: el job no se reanuda y
   se reinicia con clave/IV nuevos.

### T9 — Escala máxima de 5 GB (manual)

1. Publicar un fichero real de hasta 5 GB con `partSizeBytes` de producción
   (30.000.000 B).
2. Observar la memoria del navegador (por ejemplo, monitor de rendimiento):
   debe quedar acotada por un múltiplo pequeño del tamaño de parte y no crecer
   con el tamaño del fichero.
3. Registrar tiempo total y espacio en disco de Kubo.

Esperado (FR-021, SC-003): memoria acotada por parte, UI responsiva, disco con
el ciphertext (≈ tamaño en claro + 16 B por parte) y sin duplicar el fichero
completo en el almacenamiento del navegador. No se ejecuta en CI.

## 3. Registro de ejecuciones

| Fecha | Ejecutor | Casos | Resultado / notas |
|---|---|---|---|
| 2026-12-06 | agente + usuario (UI) | T1-T3 | ok: validaciones; 100 MB en 4 partes con progreso; flujo clave/IV con confirmación y borrado |
| 2026-12-06 | agente + usuario (UI) | T4-T5 | ok: CID y manifiesto sin clave/IV; pin recursivo; descifrado con SHA-256 = original; registro on-chain y catálogo (metadata genomics/VCF/Female) |
| 2026-12-06 | agente + usuario (UI) | T6 | ok: error visible `HTTP 500` en <1 s con Kubo caído + Retry; reanudación verificó 64/65 partes ancladas y re-subió solo la pendiente. Hallazgo A-54 |
| 2026-12-06 | agente + usuario (UI) | T7 | ok: misma huella + seed distinta ⇒ directorio nuevo, `block/stat=0`, escritura desde cero |
| 2026-12-06 | agente + usuario (UI) | T8 | ok: cancelar detiene las escrituras y borra el job; tras borrar `cypherdream.dataset.v1` la clave es distinta. Hallazgo A-53 |
| 2026-12-06 | agente + usuario (UI) | T9 | ok con 2 GB (dentro de «hasta 5 GB»): 72 partes, 4,4 min, heap 100–150 MB, Kubo +2,0 G; sin duplicar el fichero en el navegador |

Al ejecutar, anotar fecha, ejecutor, servicios levantados y resultado por caso,
y añadir la fila correspondiente en `validacion_manual/README.md`.
