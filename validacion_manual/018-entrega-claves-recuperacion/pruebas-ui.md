# Pruebas manuales de interfaz — S-05 Entrega, autorización y recuperación

Spec: `specs/018-entrega-claves-recuperacion/`. Entorno de referencia:
`specs/018-entrega-claves-recuperacion/quickstart.md`. `server.js` no participa
(P17).

## 1. Entorno

```bash
# Árbitro en verde (235/235) antes de empezar
npm test

# Entorno de demo (Postgres + Kubo + Cluster)
docker compose up -d

# API del catálogo y cliente nuevo
cd catalog-api && npm start &
cd client-v2 && npm run dev
```

Abrir `http://localhost:5173`, conectar la cartera del vendedor y del comprador
según el caso. Comprobar las sondas de `README.md`.

## 2. Casos

### T1 — Entrega de claves (vendedor)

1. Con una compra pagada y sin entrega, entrar en **Profile** como vendedor y
   localizar la venta en estado *Awaiting delivery*.
2. Pulsar *Deliver keys* e introducir la IV (16 B en hex) y la clave (32 B en
   hex) que se anotaron al publicar con S-07.
3. Enviar. Comprobar que la venta pasa a *Waiting for the period* o
   *Withdrawal available* y que ya no se ofrece una segunda entrega.
4. Con un comprador sin clave pública registrada, intentar entregar: la UI
   muestra un aviso explícito y no envía la transacción.

Esperado: `passwordUpload` guarda dos sobres; la entrega es única (RN-24); el
reloj del vendedor arranca en el bloque de la entrega (RN-25).

### T2 — Autorización del cobro (comprador)

1. Tras una entrega válida, entrar como comprador y ver la compra *Delivered —
   pending authorization*.
2. Pulsar *Allow withdrawal*.
3. Repetir la autorización (recargar y volver a pulsar si sigue visible).

Esperado: la primera autorización prospera y es irreversible; una segunda
llamada también prospera (idempotente, RN-27). Antes de la entrega el botón no
se muestra y la llamada directa revierte.

### T3 — Recuperación (comprador)

1. Sin entrega, comprobar que *Recover funds* no se ofrece mientras corre el
   plazo y que la cuenta atrás es visible.
2. Esperar a la frontera (o usar una compra con el plazo cumplido): en el
   segundo exacto del límite el botón aparece (frontera inclusiva, c06 RN-34).
3. Pulsar *Recover funds* y verificar que se devuelve el 100 % y la compra
   desaparece del historial.

Esperado: recuperación solo antes de la entrega, solo por el comprador, 100 % y
deshace la compra (RN-34/RN-35). Con entrega realizada es imposible.

### T4 — Descarga y descifrado de una operación activa

1. Como comprador con entrega válida, pulsar *Download dataset*.
2. Introducir la clave privada de la cartera compradora en el modal (A-27) y
   confirmar.
3. Comprobar que el fichero se escribe en disco y que su SHA-256 coincide con el
   original publicado.

Esperado: el manifiesto se valida, cada parte se descifra byte a byte y la clave
privada no se persiste ni aparece en logs; el campo se limpia al enviar.
Comprobar que el modal es único y aparece bajo una sola condición.

### T5 — Descarga y descifrado de una operación cerrada (A-19)

1. Con una compra cerrada (plazo cumplido y cobrada por el vendedor) pero con
   entrega válida, comprobar que la descarga sigue disponible.
2. Repetir T4.

Esperado: la descarga real funciona igual en activas y cerradas; no hay enlace
vacío (A-19).

### T6 — Aviso de fallback a memoria

1. En un navegador sin API nativa de ficheros y sin Service Worker registrado
   (o deshabilitándolo), iniciar una descarga.
2. Comprobar el aviso de que el fichero se ensambla en memoria.

Esperado: la descarga termina pero la UI advierte del consumo de RAM; no se
oculta el fallback.

### T7 — Registro del Service Worker

1. Abrir las herramientas de desarrollo → *Application → Service Workers*.
2. Comprobar que `sw.js` está registrado con scope `/`.

Esperado: el worker está activo; en producción requiere HTTPS. Tras el primer
registro puede hacer falta recargar.

### T8 — Descarga de 2 GB con memoria acotada (manual)

1. Publicar y comprar un dataset sintético de 2 GB con `partSizeBytes` de
   producción.
2. Descargarlo y descifrarlo con T4.
3. Observar la memoria del navegador durante la descarga y verificar el
   SHA-256 del fichero resultante.

Esperado: memoria acotada por un múltiplo pequeño del tamaño de parte y
constante respecto al total; fichero byte a byte idéntico. No se ejecuta en CI.
Otros tamaños y navegadores quedan para evolución.

## 3. Registro de ejecuciones

| Fecha | Ejecutor | Casos | Resultado / notas |
|---|---|---|---|
| 2026-12-06 | operador (UI) + agente (cadena) | T4, T5 | OK. T4: compra `0xd67f…79e5` con #5; `getPublicKey(#5)` = `0437b84d…221503` (correcta); entrega de #1 y descarga+descifrado de 5 242 880 B (1 parte). T5: reloj +432 001 s, `Collect` de #1 (`withdrawStatus=true`, balance 0) y descarga OK con la venta cerrada (A-19). Corregido **A-56** (la pubkey se registraba desde un hash sin `chainId`). |
| 2026-12-06 | operador (UI) + agente (cadena) | T2 | OK. Compra `0xac017b27…823f29` (buyer #3, 0.02 ETH): `Allow withdrawal` (bloque 71, `getWithdrawalStatus=true`) y `Collect` de #1 (bloque 74, `withdrawStatus=true`, balance 0). La puerta por autorización cobra sin esperar los 5 días. Corregido **A-57** («Collecting…» se marcaba en todas las filas); idempotencia RN-27 cubierta por c05/c06. |
| 2026-12-06 | operador (UI) + agente (cadena) | T3 | OK. Compra `0x778027c4…7d18` (buyer #3, sin entrega, plazo vencido): `Recover funds` (bloque 75, `recoverTransactionBalance`) devuelve el 100 % y deshace la compra (`purchaseStatus=false`, balance 0, `openPurchases=0`). Frontera inclusiva e idempotencia de la entrega cubiertas por c06/c04. |
| 2026-12-06 | operador (UI) | T7 | OK. `sw.js` registrado y activo con scope `/` (`http://localhost:5173/`), confirmado por el operador en DevTools → Application → Service Workers. |
| 2026-12-06 | operador (UI) | T6 | **Omitido** por decisión del operador (no se prueba manualmente). El orden de fallback y el aviso están cubiertos por `download-clients.test.ts`. |
| 2026-12-06 | operador (UI) + agente (cadena) | T8 | OK. Dataset `0x022939d4…96c4` (CID `QmNV5z6…A98w`), 2 147 483 648 B en **72 partes** de 30 000 000 B; publicación (bloque 76), compra #5 (77), entrega #1 (78) y autorización #5 (79). Descarga `dataset-022939d4affc.bin` de 2 147 483 648 B con **SHA-256 `a7c744c1…ea51`** idéntico al original `t6b-big.bin`; memoria acotada por parte (streaming), confirmada por el operador. |
| 2026-12-06 | — | T1 (pasos 1-3) / T1 paso 4 | Pasos 1-3 ejercitados en la entrega de #1 a #5 (T4): entrega única y sin segunda entrega. Paso 4 (comprador sin clave pública) **cubierto por test** `useDeliverKeys.test.tsx:104` (RN-22): con `getPublicKey=""` la UI rechaza y no envía transacción. No hay en cadena ningún comprador con pubkey vacía para repetirlo a mano (3 compradores, los 3 registrados). |

Al ejecutar, anotar fecha, ejecutor, servicios levantados y resultado por caso,
y añadir la fila correspondiente en `validacion_manual/README.md`.
