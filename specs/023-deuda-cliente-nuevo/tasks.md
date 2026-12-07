# Tareas — deuda del cliente nuevo (Fase 12)

## A-50 — sesión reactiva a la cartera

- [x] T001 `web3.ts`: `describeConnection` + `refreshWalletConnection`
  (`eth_accounts`, solo lectura sin cuentas).
- [x] T002 `session.tsx`: listeners `accountsChanged` / `chainChanged` con
  limpieza al desmontar.
- [x] T003 Tests `web3.test.ts` y `session.test.tsx`.

## A-51 — drafts que nunca se enviaron

- [x] T004 `outbox.ts`: `discardEntry(id)`.
- [x] T005 `useCatalogMutations.ts`: descartar draft si no hay `tx`; marcar
  `failed` solo si la tx se emitió.
- [x] T006 Tests `useCatalogMutations.test.tsx` y `outbox.test.ts`.

## A-52 — «Not indexed»

- [x] T007 `outbox.ts`: estado `not-indexed` y `resolveIndexSyncState` con
  `indexUnavailable`.
- [x] T008 `useSellerDatasets.ts`: propaga si el índice falló.
- [x] T009 `IndexSyncBadge.tsx`: etiqueta y estilo.
- [x] T010 Tests `outbox.test.ts`, `useSellerDatasets.test.tsx`,
  `IndexSyncBadge.test.tsx`.

## A-53 — limpieza del MFS al cancelar

- [x] T011 `dataset-pipeline.ts`: `removeDirectory` best-effort en la
  cancelación.
- [x] T012 Test en `dataset-pipeline.test.ts`.

## A-54 — documentar

- [x] T013 Documentar en spec y registro de anomalías (sin cambio de código).

## Verificación y cierre

- [x] T014 `npm test` (`client-v2`), `npm run build` (`client-v2`).
- [x] T015 `npm test` (raíz) = 235/235.
- [x] T016 Revisión de cumplimiento constitucional de la Fase 12.
