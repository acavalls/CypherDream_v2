# Contrato de formato de la entrega (S-05)

Fecha: 2026-12-06. Fija el sobre **ECIES** con el que el vendedor entrega la IV
y la clave del dataset al comprador. Es autoconsistente dentro del cliente nuevo
(decisión 2026-12-06): **no** es compatible con el `eth-ecies` histórico (P25 y
corte). Cualquier cambio exige decisión registrada.

## 1. Clave pública del destinatario

- La clave pública ECIES del comprador es la clave secp256k1 **sin comprimir**
  (65 B: `0x04 || X(32) || Y(32)`), recuperada de la firma de la compra (S-03,
  `client-v2/src/lib/purchase.ts`) y registrada on-chain.
- El formato de entrada admitido por `encryptToPublicKey` es hex de 65 B, con o
  sin prefijo `0x`; se normaliza internamente.
- Debe ser una curva válida; si no lo es, se rechaza con error claro.

## 2. Sobre ECIES (`DeliveryEnvelope`)

```text
offset  size            campo
0       1               version        = 0x01
1       65              ephemeralPub   secp256k1 sin comprimir (0x04 || X || Y)
66      12              iv             IV aleatorio de AES-GCM (12 B)
78      len(pt)+16      ciphertext     plaintext AES-256-GCM || tag(16 B)
```

- Codificación en **base64** para almacenarla como `string` en el contrato
  (`passwordUpload(buyer, id, encryptedIV, encryptedKey)`).
- **Dos sobres independientes**:
  - `encryptedIV`: `plaintext` = IV del dataset (16 B en claro).
  - `encryptedKey`: `plaintext` = clave del dataset (32 B en claro).
- Longitudes resultantes:
  - sobre de IV: `1 + 65 + 12 + 16 + 16 = 110` bytes (base64 ≈ 148 chars).
  - sobre de clave: `1 + 65 + 12 + 32 + 16 = 126` bytes (base64 ≈ 168 chars).
- `version` permite evolucionar el formato; el cliente rechaza versiones que no
  conoce.

## 3. Derivación de la clave AES

```text
shared  = ECDH(ephemeralPriv, recipientPub)      # 32 B (coordenada X), ethers computeSharedSecret
aesKey  = HKDF-SHA256(shared, salt="", info="cypherdream-delivery-ecies-v1", length=32)
```

- `info` es ASCII fijo; `salt` vacío. Los tres valores forman parte de la
  versión 1 y no se cambian sin nueva versión.

## 4. Cifrado (vendedor)

```text
1. ephemeralPriv = 32 B aleatorios (SigningKey)
2. shared   = ECDH(ephemeralPriv, recipientPub)
3. aesKey   = HKDF-SHA256(shared, info=fijo, 32)
4. iv       = 12 B aleatorios
5. ct||tag  = AES-256-GCM(aesKey, iv, plaintext)   # tag 16 B al final
6. envelope = 0x01 || ephemeralPub(65) || iv(12) || ct||tag
7. string   = base64(envelope)
```

- Clave efímera, `iv` y `aesKey` son únicos por sobre; se borran tras cifrar.
- Se cifra la IV y la clave por separado (pasos 1–7 dos veces), cada una con su
  propio `ephemeralPriv` e `iv`.

## 5. Descifrado (comprador)

```text
1. envelope = base64decode(string); validar version == 0x01 y longitudes
2. ephemeralPub = envelope[1..66); iv = envelope[66..78); ct||tag = envelope[78..)
3. shared  = ECDH(recipientPriv, ephemeralPub)
4. aesKey  = HKDF-SHA256(shared, info=fijo, 32)
5. plaintext = AES-256-GCM-decrypt(aesKey, iv, ct||tag)   # tag inválido ⇒ error
```

- `recipientPriv` es la clave privada del comprador, aportada en el modal y usada
  **solo en memoria**; se borra al terminar.
- Un tag inválido (o un sobre manipulado) hace fallar el descifrado.
- El `plaintext` resultante es el IV (16 B) o la clave (32 B); se re-codifica a
  hex solo en memoria para descifrar el dataset.

## 6. Uso con el dataset (`dataset-format.md`)

1. Descifrar `encryptedIV` → `ivBase` (16 B) y `encryptedKey` → `key` (32 B).
2. Descargar el directorio (`datasetId` → CIDv0) y leer `manifest.json`.
3. Descifrar cada parte con `decryptPart(key, ivBase, index, ciphertext)` según
   `specs/017-dataset-cifrado-receta/contracts/dataset-format.md` §3.
4. Escribir las partes en orden al destino (streaming a disco).

## 7. Verificación mínima

- Roundtrip cifrar→descifrar con las claves correctas reproduce el secreto.
- Clave privada equivocada o byte manipulado ⇒ fallo de descifrado.
- `version` desconocida o longitudes inválidas ⇒ rechazo con error claro.
- Dos entregas del mismo secreto producen sobres distintos (`ephemeralPub` e
  `iv` aleatorios).

## 8. Evidencia y decisiones

- Entrega cifrada al comprador: `specs/005-entrega-claves-recuperacion/spec.md`
  (FR-001, RN-24/RN-26/A-06); legado `MyDeals.js:141-146` y
  `Buyer.js:151-158`.
- ECIES autoconsistente (sin `eth-ecies`): decisión y clarificación
  2026-12-06 en `spec.md` §Clarifications.
- Primitivas: `ethers@6` ECDH (`SigningKey.computeSharedSecret`) y WebCrypto
  HKDF-SHA256 + AES-256-GCM; sin dependencia nueva.
