# Especificación de la feature: deuda del cliente nuevo (A-50..A-54)

**Feature Branch**: `023-deuda-cliente-nuevo`
**Fecha**: 2026-12-07
**Fase**: 12 (posterior al corte de la Fase 11)
**Status**: Draft
**Input**: decisiones del negocio (titular del repositorio, 2026-12-07) al
cerrar la Fase 11: abrir una fase corta que salde los bugs del cliente nuevo
registrados durante las fases anteriores y que quedaron sin fase asignada.

## Decisiones que la amparan

- **Abrir la Fase 12 para A-50..A-54**: decisión del negocio (titular,
  2026-12-07) al revisar el cierre de la Fase 11.
- **A-54 se documenta, no se corrige**: es un artefacto del proxy de desarrollo
  de Vite (ACCIDENTAL), no aplica a producción.
- Las correcciones de A-50..A-53 son técnicas y no alteran el contrato ni el
  comportamiento congelado del árbitro; afectan solo a `client-v2/`, cuyo
  comportamiento no cubre la red de caracterización (cliente legado).

## Hallazgos de investigación (evidencia)

1. **A-50** — la sesión se ancla a `accounts[0]` leído al montar y no escucha
   la cartera: `client-v2/src/lib/web3.ts:45-60`,
   `client-v2/src/session.tsx:32-40`.
2. **A-51** — `useCatalogMutations` marca `failed` cualquier error, incluido un
   `estimateGas` revertido antes de enviar: `client-v2/src/hooks/useCatalogMutations.ts:110-113`;
   las entradas `failed` se saltan en la sincronización
   (`client-v2/src/hooks/useOutboxSync.ts:142`) y el badge usa la última entrada
   (`client-v2/src/hooks/useSellerDatasets.ts:62-92`).
3. **A-52** — `resolveIndexSyncState` cae a `pending` cuando no hay entrada de
   outbox ni fila en el índice (`client-v2/src/lib/outbox.ts:255-262`), aunque
   ese dataset nunca vaya a indexarse.
4. **A-53** — al cancelar, el pipeline borra el job de IndexedDB pero no el
   directorio MFS parcial de Kubo
   (`client-v2/src/lib/dataset-pipeline.ts:409-415`); la limpieza normal solo
   ocurre tras el pin (`:383-392`).
5. **A-54** — con Kubo caído a mitad de una parte, el proxy de desarrollo de
   Vite mantiene la petición hasta `PART_UPLOAD_TIMEOUT_MS` (120 s)
   (`client-v2/src/lib/dataset-config.ts:6`). Es un artefacto de desarrollo.

## Requisitos funcionales

- **FR-001 (A-50)**: la sesión escucha `accountsChanged` y `chainChanged` y se
  refresca sin volver a pedir permiso (`eth_accounts`); si la cartera no tiene
  cuenta permitida, la app queda en solo lectura. Se limpian los listeners al
  desmontar.
- **FR-002 (A-51)**: si la transacción no llega a enviarse (rechazo de la
  cartera o estimación de gas revertida), la entrada draft del outbox se
  descarta; solo se marca `failed` una transacción realmente emitida y fallida.
- **FR-003 (A-52)**: un dataset sin entrada de outbox y sin fila en el índice
  se muestra como «Not indexed», distinto de «Pending index». Si el índice no
  responde, se conserva «Pending index» (estado desconocido).
- **FR-004 (A-53)**: al cancelar una subida, se intenta borrar el directorio MFS
  parcial (`removeDirectory`) *best-effort*; un fallo de Kubo no enmascara la
  cancelación ni impide limpiar el job local.
- **FR-005**: no se toca el contrato, el árbitro ni el cliente legado (ya
  retirado). El comportamiento congelado sigue 235/235.

## Fuera de alcance

- **A-54**: se documenta como artefacto del proxy de desarrollo; no se corrige
  en esta fase (no aplica a producción).
- Cambios de comportamiento de negocio o del contrato.
- Backfill cadena→catálogo (sería decisión de negocio; ver A-52).

## Criterios de aceptación

1. Tests nuevos que cubren A-50 (refresco y listeners), A-51 (draft descartado
   vs. fallo real), A-52 («Not indexed») y A-53 (limpieza al cancelar).
2. `npm test` (`client-v2`) en verde y `npm run build` del cliente en verde.
3. `npm test` (raíz) = **235/235**.
4. Revisión de cumplimiento constitucional de la Fase 12 documentada.
