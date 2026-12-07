# Pruebas de UI — Fase 12: deuda del cliente nuevo (A-50..A-54)

Referencias: `spec.md`, `plan.md` y `tasks.md` en
`specs/023-deuda-cliente-nuevo/`, y las entradas A-50..A-54 de
`specs/000-reconocimiento/registro-de-anomalias.md`.

## 1. Entorno

- Cadena Hardhat local (chainId 31337, RPC `http://127.0.0.1:8545`).
- Contrato moderno desplegado (`npm run deploy` en `blockchain/`).
- PostgreSQL + Kubo + IPFS Cluster (`docker compose up -d postgres kubo ipfs-cluster`)
  y `catalog-api` migrado y arrancado en `127.0.0.1:3002`.
- Cliente `client-v2` en `http://localhost:5173`, con `VITE_CONTRACT_ADDRESS` y
  `VITE_CHAIN_ID=31337` en `.env.local`.
- MetaMask con dos cuentas de la cadena local importadas (cuenta A y cuenta B).

## 2. Casos

### A-50 — sesión reactiva a la cartera

| # | Acción | Resultado esperado | Cobertura automática |
|---|---|---|---|
| T1 | Con la cuenta A conectada, cambiar en MetaMask a la cuenta B (`accountsChanged`) | La UI pasa a la cuenta B **sin recargar** y **sin volver a pedir permiso**; `/profile` y `/vendor/datasets` reflejan la identidad de B | `web3.test.ts`, `session.test.tsx` |
| T2 | Cambiar MetaMask a una red distinta de 31337 (`chainChanged`) | Estado «wrong network» en solo lectura; las escrituras quedan bloqueadas | `web3.test.ts`, `session.test.tsx` |
| T3 | Volver a la red 31337 | La sesión se restablece al estado conectado y las escrituras se rehabilitan | `session.test.tsx` |
| T4 | Bloquear MetaMask o revocar el permiso del sitio (cartera sin cuentas permitidas) | La app cae a solo lectura (`permission-rejected`) **sin autoprompt**; «Connect wallet» permite recuperar | `web3.test.ts`, `session.test.tsx` |

### A-51 — drafts que nunca se enviaron

| # | Acción | Resultado esperado | Cobertura automática |
|---|---|---|---|
| T5 | Como vendedor, iniciar una escritura (p. ej. publicar o fijar precio) y **rechazar** en MetaMask | El draft se **descarta**: el dataset **no** queda con badge «Failed»; en `localStorage` (`cypherdream.catalog.outbox.v1`) no queda entrada `failed` de esa operación | `useCatalogMutations.test.tsx`, `outbox.test.ts` |
| T6 | Provocar un **revert en `estimateGas`** antes de enviar (operación no permitida) | Igual que T5: el draft se descarta y no aparece «Failed» permanente (la tx nunca salió de la cartera) | `useCatalogMutations.test.tsx` |
| T7 | (Contraste, opcional) Tx **emitida** que revierte en cadena | La entrada permanece como **«Failed»** (es un fallo real, no un draft abandonado) | `useCatalogMutations.test.tsx`, `outbox.test.ts` |

### A-52 — «Not indexed» vs «Pending index»

| # | Acción | Resultado esperado | Cobertura automática |
|---|---|---|---|
| T8 | Abrir `/vendor/datasets` con un dataset registrado **fuera** del flujo del cliente (sin entrada de outbox) y **sin fila** en el índice | Badge **«Not indexed»** (gris), distinto de «Pending index» | `outbox.test.ts`, `useSellerDatasets.test.tsx`, `IndexSyncBadge.test.tsx` |
| T9 | Con `catalog-api` **parado** (índice no responde), abrir el mismo listado | Badge **«Pending index»** (estado desconocido, no se afirma «Not indexed») | `outbox.test.ts`, `useSellerDatasets.test.tsx` |
| T10 | Dataset publicado normalmente (outbox sincronizado y fila en el índice) | Badge **«Synced»** | `useSellerDatasets.test.tsx`, `IndexSyncBadge.test.tsx` |

### A-53 — limpieza del MFS al cancelar

| # | Acción | Resultado esperado | Cobertura automática |
|---|---|---|---|
| T11 | Iniciar una subida en `/vendor/publish` con Kubo activo y **cancelar** a mitad | El job queda «cancelled»; el directorio MFS parcial `/dataset-<uuid>` **desaparece** de Kubo (`docker compose exec kubo ipfs files ls /`) | `dataset-pipeline.test.ts` |
| T12 | Cancelar con Kubo **caído** a mitad de la subida | La cancelación **se completa** (no se enmascara por el fallo de Kubo); el job local se limpia | `dataset-pipeline.test.ts` |
| T13 | Comprobar el job en IndexedDB tras T11/T12 | El job cancelado ya no aparece en el listado local | `dataset-pipeline.test.ts` |

> **A-54**: no hay caso manual. Es un artefacto del proxy de desarrollo de Vite
> (`PART_UPLOAD_TIMEOUT_MS`, 120 s); documentado sin cambio de código y no
> aplica a producción.

## 7. Registro de ejecuciones

| Fecha | Ejecutor | Casos | Resultado |
|---|---|---|---|
| 2026-12-07 | agente (automático) | Automatizada: árbitro 235/235, `client-v2` 371 passed (1 skipped), `build` limpio | ok |
| 2026-12-07 | operador (UI) | Validación manual en navegador de A-50..A-53 (confirmada por el operador) | ok |

> Al ejecutar la validación manual, anotar fecha, ejecutor, servicios levantados
> y resultado por caso, y añadir la fila correspondiente en
> `validacion_manual/README.md`.
