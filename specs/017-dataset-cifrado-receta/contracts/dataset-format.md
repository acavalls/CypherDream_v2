# Contrato de formato del dataset (S-07 ↔ S-05)

Fecha: 2026-12-06. Contrato que fija el formato físico del dataset publicado
por S-07 y que S-05 consume para descargar y descifrar. S-07 no implementa la
descarga ni el descifrado del comprador; S-05 sí. Este documento es la fuente
de verdad del formato; cualquier cambio exige decisión registrada.

## 1. Estructura del directorio

El dataset es un directorio IPFS estándar de Kubo (`dag-pb`) con:

- un enlace por parte, nombrado `part_%04d.txt` con índice 0-based y relleno
  mínimo de 4 dígitos (`part_0000.txt`, `part_0001.txt`, …, `part_1000.txt`);
- un enlace `manifest.json`.

El CID del directorio es el CID estándar de Kubo. **No** se exige que coincida
con el CID histórico del legado (decisión 4 del 2026-12-06). Las partes se
fijan recursivamente al fijar el directorio en el clúster.

## 2. `manifest.json`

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

Campos obligatorios (no se pueden quitar; se pueden añadir no secretos como
`generator` o `createdAt`):

| Campo | Tipo | Regla |
|---|---|---|
| `schemaVersion` | string | `"1.0"` |
| `seed` | string | literal introducida por el vendedor; no es secreto |
| `encryption.algorithm` | string | `"AES-256-GCM"` |
| `encryption.keyBytes` | number | `32` |
| `encryption.ivBytes` | number | `16` |
| `encryption.tagBytes` | number | `16` |
| `encryption.partSizeBytes` | number | `30000000` en producción |
| `encryption.partNamePattern` | string | `"part_%04d.txt"` |
| `encryption.partCount` | number | `ceil(plaintextBytes / partSizeBytes)`, `> 0` |
| `encryption.plaintextBytes` | number | tamaño total en claro |

- **Prohibido** incluir la clave o el IV en el manifiesto.
- El manifiesto es público; la seed se guarda literal (A-15/P16b) y no deriva
  clave ni IV.
- La presencia de la seed en el manifiesto hace que dos seeds distintas
  produzcan CIDs de directorio distintos con el resto de entradas fijas.

## 3. Cifrado

| Parámetro | Valor |
|---|---|
| Algoritmo | AES-256-GCM (Web Crypto) |
| Clave | 32 B aleatorios por dataset; **secreta**; la entrega S-05 |
| IV base | 16 B por dataset; los 4 últimos quedan reservados; la entrega S-05 |
| Nonce por parte | 16 B = `ivBase[0..12]` ‖ `uint32_be(index)` |
| Tag | 16 B |
| Layout de parte | `ciphertext || tag` |
| Tamaño de parte | 30 000 000 B de texto en claro (la última puede ser menor) |

### 3.1 Derivación del nonce

Para la parte `i` (0-based):

```text
nonce = new Uint8Array(16)
nonce[0..12)  = ivBase[0..12)                  # 12 bytes aleatorios del IV base
nonce[12..16) = uint32_big_endian(i)            # índice de parte, 4 bytes
```

Ejemplo determinista (solo ilustrativo del cálculo):

```text
ivBase = 000102030405060708090a0b0c0d0e0f
i = 0 → nonce = 000102030405060708090a0b 00000000
i = 1 → nonce = 000102030405060708090a0b 00000001
i = 2 → nonce = 000102030405060708090a0b 00000002
i = 0x01020304 → nonce = 000102030405060708090a0b 01020304
```

- Cada parte usa un nonce distinto; reutilizar un nonce con la misma clave está
  prohibido (FR-010).
- Los últimos 4 B del IV base (índices 12–15) no intervienen en el nonce.

### 3.2 Cifrado y descifrado

Cifrado de la parte `i`:

```text
C_i = AES-256-GCM(key, nonce_i, P_i)   # Web Crypto devuelve ciphertext||tag
```

- `len(C_i) = len(P_i) + 16`.
- Web Crypto (`subtle.encrypt({name:"AES-GCM", iv:nonce_i, tagLength:128})`)
  ya devuelve `ciphertext || tag`; no se concatena nada a mano.

Descifrado de referencia (lo implementa S-05; aquí solo se fija la receta):

```text
1. Descargar el directorio y leer manifest.json.
2. Para i = 0 .. partCount-1:
     C_i = bytes del enlace part_%04d.txt con índice i   # len = P_i + 16
     nonce_i = ivBase[0..12) ‖ uint32_be(i)
     P_i = subtle.decrypt({name:"AES-GCM", iv:nonce_i, tagLength:128}, key, C_i)
3. Concatenar P_0 ‖ P_1 ‖ … ‖ P_{partCount-1} en orden → fichero original.
4. Comprobar: suma de len(P_i) == plaintextBytes; 0 < len(P_i) <= partSizeBytes;
   solo la última puede ser menor que partSizeBytes.
```

- El vendedor recibe la clave y el IV base al terminar el paso 1 de S-07 (con
  confirmación explícita de guardado) y S-05 se los pide al entregar; no están
  en el manifiesto ni en IPFS (FR-017).
- Un tag inválido indica manipulación o clave/IV incorrectos: el descifrado
  falla.

## 4. Receta de troceado y nombrado

- `partSizeBytes = 30_000_000` (receta congelada).
- `partCount = ceil(plaintextBytes / partSizeBytes)`; un fichero vacío (0 B) se
  rechaza; más de 2³²−1 partes se rechaza (el índice es un `uint32`).
- Nombre: `part_${String(index).padStart(4, "0")}.txt`. El relleno es mínimo:
  a partir de 1000 partes el nombre crece a 5 dígitos (`part_1000.txt`).

## 5. Verificación mínima (para tests y S-05)

- El manifiesto decodifica como JSON y cumple los campos y reglas de §2.
- `partCount` coincide con el número de enlaces `part_*.txt` del directorio.
- La suma de bytes en claro coincide con `plaintextBytes`.
- Recomponer y descifrar las partes con la clave y el IV base reproduce byte a
  byte el fichero original (SC-009).
- El manifiesto y las partes no contienen la clave ni el IV.

## 6. Evidencia y decisiones

- Contrato fijado en `specs/017-dataset-cifrado-receta/spec.md:37-85` y
  decisiones 3 y 9 del 2026-12-06.
- Receta congelada en `specs/007-dataset-cifrado-receta/spec.md:35-48` y
  `test/caracterizacion/05-receta-dataset.test.js`.
- Identidad: `specs/017-dataset-cifrado-receta/spec.md:89-122`; A-25 en
  `specs/000-reconocimiento/registro-de-anomalias.md:496-507`.
- AES-256-GCM y descarte de Enigma: `decisiones-de-diseno-stack.md` §9
  (`:183-200`).
