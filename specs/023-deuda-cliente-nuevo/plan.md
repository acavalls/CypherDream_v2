# Plan técnico — deuda del cliente nuevo (Fase 12)

**Spec**: `specs/023-deuda-cliente-nuevo/spec.md`

## Enfoque por anomalía

1. **A-50 — sesión reactiva a la cartera**
   - `client-v2/src/lib/web3.ts`: extraer `describeConnection` y añadir
     `refreshWalletConnection` (usa `eth_accounts`, sin prompt); devuelve
     solo lectura si no hay cuentas permitidas.
   - `client-v2/src/session.tsx`: segundo `useEffect` que suscribe
     `accountsChanged` y `chainChanged` a `window.ethereum`, refresca la sesión
     y limpia los listeners al desmontar.
   - Tests: `web3.test.ts` (refresco y sin cuentas) y `session.test.tsx`
     (el cambio de cuenta actualiza la sesión).

2. **A-51 — no adjuntar drafts que nunca se enviaron**
   - `client-v2/src/lib/outbox.ts`: `discardEntry(id)`.
   - `client-v2/src/hooks/useCatalogMutations.ts`: recordar la transacción; si
     el envío falla antes de obtener `tx`, descartar la entrada; si falla
     después, `markFailure`.
   - Tests: `useCatalogMutations.test.tsx` (draft descartado vs. tx minada que
     revierte) y `outbox.test.ts` (`discardEntry`).

3. **A-52 — «Not indexed» frente a «Pending index»**
   - `client-v2/src/lib/outbox.ts`: nuevo estado `not-indexed`;
     `resolveIndexSyncState(entry, indexed, indexUnavailable)`.
   - `client-v2/src/hooks/useSellerDatasets.ts`: pasa si el índice falló.
   - `client-v2/src/components/catalog/IndexSyncBadge.tsx`: etiqueta y estilo.
   - Tests: `outbox.test.ts`, `useSellerDatasets.test.tsx`,
     `IndexSyncBadge.test.tsx`.

4. **A-53 — limpiar el MFS parcial al cancelar**
   - `client-v2/src/lib/dataset-pipeline.ts`: en el `catch` de cancelación,
     `removeDirectory` *best-effort* con timeout y sin la señal ya abortada.
   - Test: `dataset-pipeline.test.ts` (se llama a `removeDirectory` al cancelar).

5. **A-54 — documentar**
   - Sin cambio de código: se deja constancia en la spec y en el registro de
     anomalías de que es un artefacto del proxy de desarrollo de Vite.

## Verificación

- `npx vitest run` de los ficheros tocados durante el desarrollo.
- `npm test` (`client-v2`), `npm run build` (`client-v2`) y `npm test` (raíz).
- `tsc -b` incluido en el build del cliente.

## Riesgos y mitigaciones

- **Romper la sesión al añadir listeners**: el refresco usa `eth_accounts`
  (sin prompt) y todo fallo cae a solo lectura; el listener se limpia al
  desmontar.
- **Doble marca de outbox**: solo se descarta cuando no hay `tx`; una tx
  emitida conserva el rastro de fallo real.
- **Etiqueta engañosa con el índice caído**: se conserva «Pending index»
  cuando `fetchIndexedDataset` falla, porque el estado real es desconocido.

## Estado

Implementado el 2026-12-07. Sin dependencias nuevas ni cambios en el contrato.
