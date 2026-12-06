# Validación manual — S-05 Entrega de claves, autorización y recuperación

> Spec de destino: `specs/018-entrega-claves-recuperacion/`. Complementa
> `specs/018-entrega-claves-recuperacion/quickstart.md`. Cada ejecución se anota
> en `pruebas-ui.md` y en el índice de `validacion_manual/README.md`.

## Contenido

| Fichero | Qué valida |
|---|---|
| `README.md` | Prerrequisitos, servicios, sondas, dependencia aprobada y resumen de escenarios. |
| `pruebas-ui.md` | Recorrido de UI T1-T8: entrega única, autorización idempotente, recuperación inclusiva, descarga y descifrado de operaciones activas y cerradas (A-19), aviso de fallback a memoria y descarga de 2 GB con memoria acotada. |

## Prerrequisitos

- Node.js 20+ y npm.
- Docker 26+ con Compose v2.
- Dependencias instaladas en la raíz y en `client-v2/`.
- Navegador en contexto seguro con Web Crypto, Web Streams y Service Worker
  (Chromium recomendado; el resto de navegadores usa el Service Worker
  autoalojado y, si falta, avisa del fallback a memoria).
- S-02 operativo: contrato desplegado, `catalog-api` migrado/arrancado y
  `VITE_CONTRACT_ADDRESS` configurado
  (`specs/014-catalogo-publicacion-precio/quickstart.md`).
- Un dataset ya publicado con S-07 (clave e IV anotados por el vendedor) y una
  compra pagada por el comprador (S-03).
- `server.js` **no** se arranca ni participa (P17).

## Dependencia aprobada

`native-file-system-adapter` (streaming a disco multiplataforma) está aprobada
el 2026-12-06 en `specs/000-reconocimiento/decisiones-de-diseno-stack.md` §9.
Es la única dependencia nueva de S-05; no se adopta `streamsaver` ni `eth-ecies`.

## Arrancar el entorno

```bash
docker compose up -d
docker compose ps
cd client-v2 && npm run dev
```

Sondas rápidas:

```bash
curl -s -X POST http://127.0.0.1:5001/api/v0/id | head -c 200
curl -s http://127.0.0.1:9094/health
curl -s -X POST http://localhost:5173/kubo/api/v0/id | head -c 200
curl -s http://localhost:5173/cluster/health
curl -s http://localhost:3002/health
```

## Pruebas de UI

Sigue `pruebas-ui.md`. Resumen de escenarios:

- **T1** — el vendedor re-introduce IV y clave; entrega única; guard si el
  comprador no tiene clave pública.
- **T2** — el comprador autoriza el cobro tras la entrega; repetir es idempotente.
- **T3** — recuperación antes del plazo (no disponible), en la frontera inclusiva
  y después (100 %, deshace la compra); solo el comprador; con entrega, imposible.
- **T4** — descarga y descifrado de una operación activa; fichero byte a byte
  idéntico; la clave privada no se persiste.
- **T5** — descarga y descifrado de una operación cerrada (A-19).
- **T6** — aviso de fallback a memoria si el sink cae a `constructing-blob`.
- **T7** — registro del Service Worker en scope `/`.
- **T8** — descarga de 2 GB con memoria acotada y verificación SHA-256.

## Impacto de escala

- La descarga escribe parte a parte al `WritableStream`; el pico de memoria no
  crece con el tamaño del dataset.
- La validación de esta fase es de **2 GB con memoria acotada**; otros tamaños y
  navegadores quedan para la revisión de evolución.
- El fichero descifrado se escribe a disco con la API de ficheros del navegador;
  el cliente no lo persiste en IndexedDB ni `localStorage`.

## Notas

- Sin secretos reales: usa claves de prueba de Hardhat y datasets sintéticos.
- La clave privada del comprador se introduce en el modal único (A-27), se usa
  solo en memoria y el campo se limpia al enviar; no se registra en logs.
- Si el navegador no soporta la API nativa ni el Service Worker, la descarga se
  ensambla en memoria y la UI lo advierte.
