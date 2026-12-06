# Contrato del índice para la compra — `GET /catalog-api/datasets/:id`

Fecha: 2026-12-05. La compra NO añade endpoints ni escribe en el índice;
consume el endpoint ya existente de S-02 para obtener identificador,
propietario, precio entero y metadatos, y contrasta con la cadena.

## Endpoint (sin cambios)

```http
GET /catalog-api/datasets/:id
```

- `:id`: identificador del dataset. Se acepta la forma con prefijo `0x` y
  se normaliza a minúsculas.
- Respuesta `200`:

```json
{
  "id": "0x...",
  "owner": "0x...",
  "price_wei": "70000000000000000",
  "active": true,
  "metadata": { "...": "..." },
  "state_block": 6,
  "state_log_index": 0
}
```

- `price_wei` es un entero en wei serializado como cadena
  (`NUMERIC(78,0)`), sin coma flotante.
- Respuesta `404` si el dataset no existe en el índice.
- Respuesta `503` si el índice no puede verificar contra la cadena.

Evidencia: `catalog-api/src/server.js:140-143`;
`catalog-api/migrations/001_init.sql:1-14`.

## Uso en la compra

1. El cliente pide el detalle al índice para mostrar metadatos y precio.
2. Contrasta con la cadena (A-04):
   - `owner` del índice == `getDatasetOwner(id)`;
   - `active` del índice == `isDatasetActive(id)`;
   - `price_wei` del índice == `getDatasetPrice(id)`.
3. Si algo diverge, bloquea la compra («índice desincronizado») y pide
   recargar. El contrato es la última defensa
   (`require(dataOwner[owner][id])`).
4. El importe enviado es el precio entero en wei verificado.

## Lo que la compra NO hace

- No emite eventos al índice (`POST /events` es de publicación/baja/precio
  en S-02).
- No crea tablas ni registros de compras.
- No sustituye a la cadena: el índice es una proyección eventualmente
  consistente (A-06).
