# Data Model: Dataset físico: cifrado, troceado e identificación (modernizado)

Fecha: 2026-12-06. S-07 no introduce tablas ni migraciones: el dataset vive en
Kubo/Cluster y el estado de reanudación en IndexedDB. Este documento fija las
entidades del job de publicación, el formato del dataset y su reflejo en el
cliente nuevo. El contrato de formato con S-05 se detalla en
`contracts/dataset-format.md`.

## Sin cambios en PostgreSQL ni en el índice

`catalog-api/` no se modifica: S-07 no escribe en PostgreSQL. El identificador
del dataset que produce el paso 1 se entrega al flujo de S-02, que sigue siendo
el único que registra precio y metadatos. La cadena y el índice se consumen,
no se tocan.

## Entidades

### DatasetId

| Forma | Representación | Uso |
|---|---|---|
| digest | `Uint8Array` de 32 bytes | valor canónico interno |
| base58 con prefijo | `"1220" || digest` en base58 (`Qm…`) | forma CIDv0 |
| hexadecimal | `0x` + 64 dígitos hex | registro S-02 y UI |

- Se obtiene del CID del directorio, no de un hash del CID (A-25).
- Roundtrip exacto para cualquier digest, incluidos cero y máximo; un carácter
  alterado rompe la conversión.
- Normaliza CIDv1→CIDv0 cuando el códec es `dag-pb` y el hash SHA2-256.

### Part (parte)

| Campo | Tipo | Reglas |
|---|---|---|
| `index` | `number` (0-based) | `0 ≤ index < partCount`; `< 2³²` |
| `name` | `string` | `part_${String(index).padStart(4,"0")}.txt` |
| `plaintextBytes` | `number` | 30 000 000 salvo la última (menor) |
| `ciphertextBytes` | `number` | `plaintextBytes + 16` (tag GCM) |
| `cid` | `string` | CID de la parte en Kubo; se fija al subir |
| `status` | `PartStatus` | ver estados |

- La última parte puede ser menor; un fichero menor que una parte produce una
  sola parte.
- El contenido cifrado es `ciphertext || tag` (tag de 16 B al final).

### DatasetManifest

`manifest.json` público dentro del directorio. Campos mínimos (el plan no
puede quitar; puede añadir no secretos):

```json
{
  "schemaVersion": "1.0",
  "seed": "<cadena literal del vendedor>",
  "encryption": {
    "algorithm": "AES-256-GCM",
    "keyBytes": 32,
    "ivBytes": 16,
    "tagBytes": 16,
    "partSizeBytes": 30000000,
    "partNamePattern": "part_%04d.txt",
    "partCount": 0,
    "plaintextBytes": 0
  }
}
```

| Campo | Regla |
|---|---|
| `schemaVersion` | `"1.0"` |
| `seed` | cadena literal **no vacía** (obligatoria); no es secreto |
| `algorithm` | `"AES-256-GCM"` |
| `keyBytes` / `ivBytes` / `tagBytes` | `32` / `16` / `16` |
| `partSizeBytes` | `30000000` en producción |
| `partNamePattern` | `"part_%04d.txt"` |
| `partCount` | `ceil(plaintextBytes / partSizeBytes)`, `> 0` |
| `plaintextBytes` | tamaño total en claro |

- **Nunca** contiene la clave ni el IV.
- Campos opcionales admitidos (no secretos): `generator`, `createdAt`.
- Cambiar solo la seed (con fichero y claves fijos) cambia el contenido del
  manifiesto y, por tanto, el CID del directorio.

### EncryptionParams (contrato con S-05)

| Parámetro | Valor |
|---|---|
| Algoritmo | AES-256-GCM (Web Crypto) |
| Clave | 32 B aleatorios por dataset (secreta) |
| IV base | 16 B (12 aleatorios + 4 reservados) |
| Nonce por parte | `ivBase[0..12]` ‖ `uint32_be(index)` |
| Tag | 16 B; layout `ciphertext || tag` |
| Tamaño de parte | 30 000 000 B de texto en claro |

- La seed **no** deriva clave ni IV: estos son aleatorios por publicación
  (A-15/RN-44).
- Los nonces son únicos por índice; reutilizar nonce con la misma clave está
  prohibido (FR-010).

### DatasetJob (estado local de publicación)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `string` (UUID) | clave del almacén |
| `fileFingerprint` | `{ name, size, lastModified }` | identifica el fichero; la reanudación usa fichero + seed |
| `seed` | `string` | literal, la misma que el manifiesto |
| `keyBytes` | `number[]` (32) | **secreto**; solo local; se borra al terminar |
| `ivBase` | `number[]` (16) | se entrega por S-05; se borra al terminar |
| `partSizeBytes` | `number` | `30000000` (reducido en tests) |
| `partCount` | `number` | `ceil(size / partSizeBytes)` |
| `plaintextBytes` | `number` | tamaño del fichero |
| `parts` | `Map<number, Part>` | índice → parte; serializado como objeto/array |
| `directoryCid` | `string \| null` | CID estándar del directorio al montarlo |
| `anchored` | `boolean` | pin recursivo confirmado en el clúster |
| `status` | `JobStatus` | ver estados |
| `error` | `string \| null` | último error visible |
| `attempts` | `number` | reintentos acumulados |
| `createdAt` / `updatedAt` | `number` | marcas de tiempo |

- No guarda el contenido del fichero ni el texto en claro de las partes.
- Se limpia al completar o cancelar (FR-017).
- Si el almacenamiento se borra, el job no se reanuda y se reinicia con
  clave/IV nuevos.

### PublishStep1Result

| Campo | Tipo | Origen |
|---|---|---|
| `datasetId` | `string` (`0x` + 64 hex) | `cidToDatasetId(directoryCid)` |
| `directoryCid` | `string` | `files.stat(dir, { hash: true })` |
| `manifest` | `DatasetManifest` | construido por el cliente |
| `anchored` | `boolean` | pin recursivo confirmado |
| `keyHex` / `ivBaseHex` | `string` | **solo en memoria**; se muestran al vendedor y se borran tras la confirmación de guardado |

- Es la entrada del paso 2: `PublishDatasetForm` con `defaultDatasetId`
  en solo lectura.
- La clave y el IV no se persisten después de la confirmación ni se registran
  en logs; S-05 los pedirá al vendedor al entregar.

## Estados y transiciones

### `JobStatus`

```text
idle ──► preparing ──► encrypting ──► uploading ──► anchoring ──► awaiting_key_confirmation ──► completed
              │             │              │             │
              └─────────────┴──────────────┴─────────────┴──► failed
                                          any ──────────────► cancelled
```

- `preparing`: valida fichero (no vacío, partes < 2³²), genera clave/IV y crea
  el job.
- `encrypting`/`uploading`: por parte; el progreso se emite por parte.
- `anchoring`: escribe `manifest.json`, obtiene el CID del directorio y fija
  recursivamente en el clúster.
- `awaiting_key_confirmation`: muestra al vendedor la clave y el IV base para
  que los guarde; no avanza a `completed` hasta que confirma explícitamente.
- `completed`: limpia clave/IV y el estado local tras la confirmación; conserva
  el resultado para la UI (id, CID, anclaje) hasta que el usuario pasa al paso 2.
- `failed`: conserva el job para reanudar; muestra error y reintento.
- `cancelled`: limpia el estado local; no deja registro de catálogo.

### `PartStatus`

```text
pending ──► encrypting ──► uploading ──► anchored
   ▲              │             │
   └──────────────┴─────────────┴──► failed ──► pending (reintento)
```

- Una parte `anchored` no se vuelve a cifrar ni a subir al reanudar; se verifica
  su disponibilidad con `block.stat(cid)`.
- Un fallo transitorio reintenta la misma parte (hasta 3 intentos); un fallo
  de validación no reintenta.

## Esquema de IndexedDB

Base: `cypherdream.dataset.v1`.

| Almacén | Clave | Contenido |
|---|---|---|
| `jobs` | `id` | `DatasetJob` serializado (sin contenido del fichero) |

- Índice opcional por `fileFingerprint` + seed (o búsqueda lineal sobre pocos
  jobs) para reanudar al seleccionar el mismo fichero con la misma seed.
- Los `Uint8Array` de clave/IV se guardan como `number[]` o base64; se
  reimportan con `crypto.subtle.importKey` al reanudar.

## Reglas de integridad

- **A-15/P16b**: la seed se guarda literal y afecta al CID del directorio; no
  deriva clave ni IV.
- **A-17**: cada parte anclada se registra y se omite al reanudar; timeouts
  finitos en toda operación de red.
- **A-25**: una sola utilidad de identidad; el roundtrip es exacto y la
  extracción usa el digest del CID, no un hash del CID.
- **FR-010**: nonce único por parte (`ivBase[0..12] ‖ uint32_be(index)`).
- **FR-012**: como mucho una parte en vuelo; la memoria no crece con el tamaño
  del fichero.
- **FR-017**: clave e IV solo en el job local mientras está activo; nunca en el
  manifiesto, IPFS ni la cadena. Al completar se muestran al vendedor con
  confirmación explícita y después se borran; al cancelar se borran.
- **Contrato S-05**: el manifiesto y el layout permiten descifrar cada parte con
  la clave, el IV base y el índice (ver `contracts/dataset-format.md`).
