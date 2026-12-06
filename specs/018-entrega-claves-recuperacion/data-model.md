# Data Model: Entrega de claves, autorización y recuperación (modernizado)

Fecha: 2026-12-06. S-05 no introduce tablas ni migraciones: la entrega vive
on-chain, el dataset en Kubo/Cluster y la descarga es efímera en el cliente.
Este documento fija el sobre ECIES de la entrega, la descarga y los estados del
cliente. El formato de la entrega se detalla en `contracts/delivery-format.md`.

## Sin cambios en PostgreSQL ni en el índice

`catalog-api/` no se modifica. S-05 consume el contrato desplegado y las
utilidades del cliente; no escribe en PostgreSQL ni toca el índice de S-02.

## Entidades

### DeliveryEnvelope (sobre ECIES)

Cada uno de los dos secretos (IV y clave) viaja en su propio sobre, codificado
en base64 y guardado on-chain como `string`.

| Campo | Tipo | Reglas |
|---|---|---|
| `version` | `number` (1 B) | `0x01` |
| `ephemeralPub` | `Uint8Array` (65 B) | clave pública efímera secp256k1 sin comprimir |
| `iv` | `Uint8Array` (12 B) | IV de AES-GCM |
| `ciphertext` | `Uint8Array` | `plaintext || tag` (tag de 16 B) |

- Layout: `version || ephemeralPub || iv || ciphertext` (ver
  `contracts/delivery-format.md`).
- Se cifra **por separado** la IV del dataset y la clave; son dos sobres.
- El comprador descifra con su clave privada: ECDH(priv, ephemeralPub) →
  HKDF-SHA256 → AES-256-GCM.

### Delivery (on-chain)

| Campo | Origen | Reglas |
|---|---|---|
| `encryptedIV` | `getEncryptedIV(buyer, id)` | `""` antes de entregar; sobre base64 después |
| `encryptedKey` | `getEncryptedKey(buyer, id)` | `""` antes de entregar; sobre base64 después |
| `passwordSent` | `getPasswordUploadStatus` | `false`/`true`; única entrega (RN-24) |
| `checkpointStartOwner` | `getWithdrawalCheckpointStartOwner` | bloque de la entrega (RN-25) |
| `withdrawalStatus` | `getWithdrawalStatus` | autorización del comprador (RN-27) |

- **A-06** (legible por cualquier cuenta) se preserva: los sobres son públicos,
  pero solo el comprador puede descifrarlos con su clave privada.
- El rechazo (`rejectPassword`) permanece como comportamiento contractual
  congelado (`c06` RN-37) pero el cliente nuevo no lo expone (A-01 → evolución).

### BuyerPrivateKey (efímera, solo memoria)

| Campo | Tipo | Notas |
|---|---|---|
| `privateKeyHex` | `string` | aportada por el comprador en el modal; **no** se persiste |
| ciclo de vida | — | se usa solo para descifrar IV+clave; se borra al terminar |

- Nunca se escribe en IndexedDB, `localStorage`, logs ni se envía a la red.
- Su exposición a la app es un riesgo residual registrado para evolución.

### DatasetDownloadJob (efímero en el cliente)

| Campo | Tipo | Notas |
|---|---|---|
| `datasetId` | `string` (`0x` + 64 hex) | digest del CID del directorio |
| `directoryCid` | `string` | reconstruido con `bytes32ToBase58(datasetId)` |
| `manifest` | `DatasetManifest` | leído y validado con `validateManifest` (S-07) |
| `partCount` | `number` | `manifest.encryption.partCount` |
| `key` | `Uint8Array` (32 B) | descifrada del sobre; solo memoria |
| `ivBase` | `Uint8Array` (16 B) | descifrada del sobre; solo memoria |
| `sink` | `WritableStream` | de `native-file-system-adapter` |
| `processedParts` | `number` | progreso |
| `bytesWritten` | `number` | bytes descifrados |
| `status` | `DownloadStatus` | ver estados |
| `error` | `string \| null` | último error visible |

- No guarda el dataset completo ni el texto en claro de las partes: se escribe
  cada parte al `sink` y se libera.
- `key` e `ivBase` se borran al terminar o cancelar.

### RecoveryEligibility (derivada)

| Campo | Origen | Reglas |
|---|---|---|
| `passwordSent` | contrato | si es `true`, recuperación imposible (RN-35) |
| `paidAt` | S-03 | inicio del reloj del comprador |
| `period` | S-08 | plazo vigente |
| `now` | S-08 (`useChainClock`) | frontera **inclusiva** (`c06` RN-34) |
| `isBuyer` | sesión | solo el comprador (RN-34) |

- La UI solo **consulta** la elegibilidad; la decisión final la aplica el
  contrato (`recoverTransactionBalance`).

## Estados y transiciones

### `DeliveryStatus` (UI del vendedor)

```text
idle ──► validating ──► encrypting ──► sending ──► delivered
             │               │             │
             └───────────────┴─────────────┴──► failed ──► idle (reintento)
```

- `validating`: IV/clave no vacías y clave pública del comprador disponible
  (guard de UI, RN-22).
- `encrypting`: cifra IV y clave con `encryptToPublicKey`.
- `sending`: `passwordUpload`; la segunda entrega la bloquea el contrato (RN-24).

### `DownloadStatus` (UI del comprador)

```text
idle ──► preparing ──► downloading ──► decrypting ──► writing ──► completed
            │               │               │             │
            └───────────────┴───────────────┴─────────────┴──► failed
                                     any ───────────────────► cancelled
```

- `preparing`: valida manifiesto, reconstruye el CID y abre el `sink`.
- `downloading`/`decrypting`/`writing`: por parte; una parte en vuelo.
- `completed`: cierra el `sink` y borra clave/IV y clave privada.
- `failed`: error visible; se puede reintentar (nuevo `sink`).
- `cancelled`: aborta y libera recursos; no deja el fichero persistido en claro
  por el cliente (el `sink` es del navegador).

## Reglas de integridad

- **FR-001/RN-24**: entrega única; el contrato revierte la segunda.
- **FR-002/RN-25**: reloj del vendedor = bloque de la entrega.
- **FR-004/A-06**: sobres públicos, descifrables solo por el comprador.
- **FR-006/RN-27**: autorización idempotente e irreversible.
- **FR-007/RN-34**: recuperación inclusiva, 100 %, solo sin entrega.
- **FR-009/RN-36**: recuperación deshace la compra (estado on-chain).
- **FR-015**: descarga en streaming, una parte en vuelo, memoria acotada.
- **A-14**: clave/IV no persistidos en claro; clave privada solo en memoria.
- **A-19**: descarga real también en operaciones cerradas.
- **A-27**: un único modal de clave privada.
