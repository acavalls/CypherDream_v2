# Validación manual — S-07 Dataset físico (cifrado, troceado e identificación)

> Spec de destino: `specs/017-dataset-cifrado-receta/`. Complementa
> `specs/017-dataset-cifrado-receta/quickstart.md`. Cada ejecución se anota en
> `pruebas-ui.md` y en el índice de `validacion_manual/README.md`.

## Contenido

| Fichero | Qué valida |
|---|---|
| `decrypt-reference.mjs` | Contrato de formato con S-05 (SC-009): nonce `ivBase[0..12) ‖ uint32_be(i)`, AES-256-GCM con tag de 16 B, layout `ciphertext ‖ tag`, descifrado byte a byte de un fichero sintético y fallo al manipular un byte. Usa clave e IV fijos y `partSizeBytes` reducido; no descarga nada. |
| `pruebas-ui.md` | Recorrido de UI T1-T9: paso 1 (fichero + seed, progreso, clave/IV con confirmación), CID/manifiesto/pin, paso 2 en solo lectura, fallo/reintento/reanudación, cambio de seed, cancelación, borrado de almacenamiento y prueba de escala máxima de 5 GB. |

## Prerrequisitos

- Node.js 20+ y npm.
- Docker 26+ con Compose v2.
- Dependencias instaladas en la raíz y en `client-v2/`.
- Navegador en contexto seguro con Web Crypto, Web Workers e IndexedDB.
- S-02 operativo para el paso 2 (contrato desplegado, `catalog-api`
  migrado/arrancado y `VITE_CONTRACT_ADDRESS` configurado), como en
  `specs/014-catalogo-publicacion-precio/quickstart.md`.
- `server.js` **no** se arranca ni participa (P17).

## Arrancar el almacenamiento

```bash
docker compose up -d kubo ipfs-cluster
docker compose ps
```

Sondas rápidas:

```bash
curl -s -X POST http://127.0.0.1:5001/api/v0/id | head -c 200
curl -s http://127.0.0.1:9094/health
curl -s http://127.0.0.1:9094/id | head -c 200
```

Con el cliente nuevo arrancado (`cd client-v2 && npm run dev`), los proxies de
Vite deben responder también:

```bash
curl -s -X POST http://localhost:5173/kubo/api/v0/id | head -c 200
curl -s http://localhost:5173/cluster/health
```

## Descifrador de referencia (SC-009)

```bash
node validacion_manual/017-dataset-cifrado-receta/decrypt-reference.mjs
```

Esperado: mensaje `Contrato de formato S-07 ↔ S-05 (SC-009) — OK`, incluidas
las comprobaciones de layout, descifrado byte a byte y detección de
manipulación.

## Pruebas de UI

Sigue `pruebas-ui.md`. Resumen de escenarios:

- **T1** — paso 1 con fichero y seed; rechazo de fichero vacío y seed vacía.
- **T2** — progreso por parte y UI responsiva durante el cifrado.
- **T3** — clave e IV base mostrados al terminar, con confirmación explícita
  antes de borrarlos.
- **T4** — CID del directorio, manifiesto público sin clave/IV y pin recursivo
  en el clúster.
- **T5** — paso 2 con el `Dataset ID` en solo lectura y publicación por S-02.
- **T6** — fallo de red, error visible en tiempo acotado, reintento y
  reanudación con la misma huella + seed.
- **T7** — cambio de seed tratado como job nuevo.
- **T8** — cancelación y borrado del almacenamiento local.
- **T9** — prueba de escala máxima de 5 GB (memoria acotada por parte, tiempo y
  disco).

## Impacto de escala (FR-021)

- El ciphertext ocupa aproximadamente el tamaño en claro más 16 B por parte
  (tag GCM).
- El almacenamiento del navegador guarda solo metadatos del job; nunca el
  fichero ni el contenido de las partes.
- El tiempo total depende de la red y del disco; no es un SLA.
- CI no genera ni descarga 5 GB: usa partes sintéticas con `partSizeBytes`
  reducido. La prueba manual máxima de esta fase es de 5 GB.

## Notas

- Sin secretos reales: clave/IV del descifrador de referencia son fijos y
  públicos, solo para validación.
- Si el usuario no guarda la clave/IV o borra el almacenamiento local, el
  dataset no podrá entregarse; el flujo lo advierte.
