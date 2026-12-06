# Quickstart: Entrega de claves, autorización y recuperación (modernizado)

**Feature**: `018-entrega-claves-recuperacion` | **Date**: 2026-12-06

Guía de validación manual. No sustituye a los tests: es el recorrido que
demuestra el comportamiento de la spec de punta a punta. Los tests unitarios no
necesitan Docker; la integración con Kubo/Cluster es opcional.

## 1. Prerrequisitos

- Node.js 20+ y npm; Docker 26+ con Compose v2.
- Dependencias instaladas en la raíz y en `client-v2/`
  (`npm install`; incluye `native-file-system-adapter`).
- Navegador en contexto seguro (`http://localhost` cuenta) con Web Crypto, Web
  Streams y Service Worker. La descarga nativa de ficheros requiere **Chromium**;
  en otros navegadores se usa el Service Worker.
- S-02 (catálogo), S-03 (compra) y S-07 (publicación) operativos para producir
  un dataset entregable, como en sus quickstarts.
- `server.js` **no** se arranca ni participa.

## 2. Arrancar el almacenamiento

```bash
docker compose up -d kubo ipfs-cluster
docker compose ps
curl -s -X POST http://127.0.0.1:5001/api/v0/id | head -c 200
curl -s http://127.0.0.1:9094/health
```

## 3. Arrancar el cliente nuevo

```bash
cd client-v2
cat > .env.local <<EOF
VITE_CONTRACT_ADDRESS=0x<DIRECCIÓN_DEL_DESPLIEGUE>
VITE_CHAIN_ID=31337
EOF
npm run dev
```

Abrir `http://localhost:5173` y conectar la cartera. El Service Worker
(`public/sw.js`) se registra al arrancar (scope `/`); en producción exige HTTPS.

## 4. Vendedor: publicar (S-07) y entregar claves (S-05)

1. Publicar un dataset en dos pasos (S-07): obtener el **identificador** y
   guardar la **clave** y la **IV** que muestra el paso 1 (se borran del cliente
   tras confirmar).
2. Ir a **My sales**; en la venta con compra pagada, abrir *Deliver keys*.
3. Introducir la IV y la clave (hex) que se guardaron al publicar.
4. Enviar: el cliente cifra ambas a la clave pública del comprador y llama a
   `passwordUpload`.

Esperado:

- La entrega queda registrada (`getEncryptedIV`/`getEncryptedKey` no vacíos).
- Un segundo envío se revierte en el contrato (RN-24); la UI lo deshabilita.
- Si el comprador no registró clave pública, la interfaz avisa (RN-22), pero el
  contrato no lo impide.
- El reloj del vendedor arranca en el bloque de la entrega (RN-25).

## 5. Comprador: autorizar el cobro

1. Ir a **My datasets**; en la compra con entrega, usar *Allow withdrawal*.
2. La autorización prospera y habilita el cobro del vendedor (RN-27).

Esperado: repetir la autorización también prospera (idempotente); antes de la
entrega, revierte.

## 6. Comprador: descargar y descifrar

1. En la operación con entrega, usar *Download*.
2. Elegir la ubicación del fichero (Chromium) y, en el modal único de clave
   privada, introducir la clave privada de la cuenta compradora.
3. El cliente descifra la IV y la clave, descarga el manifiesto y las partes,
   descifra cada parte y escribe el fichero resultante.

Esperado:

- El fichero descargado coincide **byte a byte** con el original publicado.
- La clave privada se borra al terminar; no queda en el cliente.
- Se usan las utilidades de S-07 (`decryptPart`, `validateManifest`) y el CID se
  reconstruye desde el identificador (`bytes32ToBase58`).

Nota: en Chromium la descarga usa la API nativa de ficheros; en el resto de
navegadores, el Service Worker. Si el cliente detecta que cae al fallback en
memoria, **avisa**.

## 7. Descarga de una operación cerrada (A-19)

1. Cerrar una compra con entrega válida.
2. Usar el botón de descarga de la operación cerrada.

Esperado: descarga el dataset real (no un enlace vacío). A-19 queda corregido.

## 8. Recuperación del comprador

1. En una compra **sin entrega**, comprobar la cuenta atrás hasta el plazo.
2. Un segundo antes del límite, la recuperación no está disponible; en el
   segundo exacto (frontera inclusiva) sí.
3. Recuperar: el comprador recibe el 100 % sin comisión; la compra se deshace
   (marca de comprador apagada, localizador borrado, recompra posible).
4. Con entrega realizada (aunque sea inválida), la recuperación no está
   disponible: el vendedor cobra al plazo (RN-35).

Esperado: solo el comprador puede recuperar; un tercero no.

## 9. Streaming y memoria (validación de 2 GB)

1. Publicar (S-07) y adquirir un dataset de prueba de 2 GB.
2. Entregar claves y descargar como en §6, vigilando la memoria del navegador
   (DevTools → Performance/Memory) durante toda la descarga.

Esperado:

- La descarga escribe a disco de forma incremental; la memoria se mantiene
  acotada (no crece con el tamaño total) y la UI responde.
- El fichero final coincide byte a byte con el original.
- El resultado se registra en `validacion_manual/` con fecha y ejecutor.

Otros tamaños y navegadores no se validan en esta fase (revisión de evolución).

## 10. Pruebas automatizadas

```bash
npm test                      # raíz: árbitro 235/235, sin cambios
cd client-v2 && npm test      # Vitest: delivery-crypto, descarga, sink, UI
cd client-v2 && npx tsc -b    # tipos
```

Integración opcional con Docker (se salta si no hay servicios):

```bash
docker compose up -d kubo ipfs-cluster
cd client-v2 && npm test
```

## 11. Casos que deben fallar de forma controlada

- Segunda entrega de la misma operación → revierte (RN-24); UI deshabilitada.
- Autorizar antes de la entrega → revierte (RN-27).
- Recuperar con entrega o un segundo antes del plazo → revierte (RN-34/RN-35).
- Recuperar desde una cuenta que no es el comprador → revierte.
- Clave privada equivocada o sobre manipulado → el descifrado falla con error
  visible.
- Manifest con versión/formato inválidos → se rechaza.
- Service Worker no disponible fuera de Chromium → aviso de fallback en memoria.

## 12. Límites de esta fase

- P2/P2b (validación de disputas, dinero congelado, apelación humana) y A-01
  (rechazo inalcanzable) pertenecen a **evolución** (enmienda 2026-12-06); no se
  implementan aquí.
- Se consume el plazo de S-08 y el formato de S-07 sin reimplementarlos.
- No se toca el legado (`client/`, `contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `secret.js`) ni S-02/S-03/S-04.
- La validación de descarga de esta fase es de 2 GB con memoria acotada; otros
  tamaños y navegadores quedan para la revisión de evolución.
