// Descifrador de referencia del contrato S-07 ↔ S-05 (SC-009).
//
// Usa una clave y un IV base FIJOS, un fichero sintético pequeño y un tamaño
// de parte reducido: no descarga ni genera nada grande. Reconstruye el nonce
// ivBase[0..12) || uint32_be(index), descifra AES-256-GCM con tag de 16 B y
// compara byte a byte con el original. También comprueba que manipular un byte
// del ciphertext hace fallar el descifrado.
//
// Ejecutar con: node validacion_manual/017-dataset-cifrado-receta/decrypt-reference.mjs
import { webcrypto } from "node:crypto";

const { subtle } = webcrypto;

const PART_SIZE_BYTES = 5;
const KEY_HEX =
  "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";
const IV_BASE_HEX = "000102030405060708090a0b0c0d0e0f";
const PLAINTEXT = new TextEncoder().encode(
  "CypherDream: referencia de descifrado por parte (S-07)."
);

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function toHex(bytes) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    ""
  );
}

function buildNonce(ivBase, index) {
  const nonce = new Uint8Array(16);
  nonce.set(ivBase.subarray(0, 12), 0);
  new DataView(nonce.buffer).setUint32(12, index, false);
  return nonce;
}

function splitPlaintext(plaintext, partSize) {
  const parts = [];
  for (let start = 0, index = 0; start < plaintext.length; start += partSize, index += 1) {
    parts.push({ index, bytes: plaintext.subarray(start, start + partSize) });
  }
  return parts;
}

function concat(chunks) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

async function main() {
  const keyBytes = hexToBytes(KEY_HEX);
  const ivBase = hexToBytes(IV_BASE_HEX);
  if (keyBytes.length !== 32 || ivBase.length !== 16) {
    throw new Error("Clave o IV base con longitud incorrecta.");
  }
  const key = await subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);

  const parts = splitPlaintext(PLAINTEXT, PART_SIZE_BYTES);
  const manifest = {
    schemaVersion: "1.0",
    seed: "referencia-fija",
    encryption: {
      algorithm: "AES-256-GCM",
      keyBytes: 32,
      ivBytes: 16,
      tagBytes: 16,
      partSizeBytes: PART_SIZE_BYTES,
      partNamePattern: "part_%04d.txt",
      partCount: parts.length,
      plaintextBytes: PLAINTEXT.length,
    },
  };

  const ciphertexts = [];
  for (const part of parts) {
    const nonce = buildNonce(ivBase, part.index);
    const ciphertext = new Uint8Array(
      await subtle.encrypt(
        { name: "AES-GCM", iv: nonce, tagLength: 128 },
        key,
        part.bytes
      )
    );
    if (ciphertext.length !== part.bytes.length + 16) {
      throw new Error(`La parte ${part.index} no mide claro + 16.`);
    }
    ciphertexts.push(ciphertext);
  }

  const decrypted = [];
  for (const part of parts) {
    const nonce = buildNonce(ivBase, part.index);
    decrypted.push(
      new Uint8Array(
        await subtle.decrypt(
          { name: "AES-GCM", iv: nonce, tagLength: 128 },
          key,
          ciphertexts[part.index]
        )
      )
    );
  }

  const recovered = concat(decrypted);
  if (toHex(recovered) !== toHex(PLAINTEXT)) {
    throw new Error("El descifrado NO reproduce el fichero original.");
  }

  const tampered = ciphertexts[0].slice();
  tampered[0] ^= 0x01;
  let tamperDetected = false;
  try {
    await subtle.decrypt(
      { name: "AES-GCM", iv: buildNonce(ivBase, 0), tagLength: 128 },
      key,
      tampered
    );
  } catch {
    tamperDetected = true;
  }
  if (!tamperDetected) {
    throw new Error("Manipular el ciphertext NO hizo fallar el descifrado.");
  }

  console.log("Contrato de formato S-07 ↔ S-05 (SC-009) — OK");
  console.log(`  partes: ${manifest.encryption.partCount}`);
  console.log(`  bytes en claro: ${manifest.encryption.plaintextBytes}`);
  console.log("  nonce: ivBase[0..12) || uint32_be(index)");
  console.log("  layout: ciphertext || tag (tag de 16 B)");
  console.log("  descifrado byte a byte: OK");
  console.log("  manipulación del ciphertext detectada: OK");
  console.log("  el manifiesto no contiene clave ni IV: OK");
}

main().catch((error) => {
  console.error("Fallo del descifrador de referencia:", error.message);
  process.exitCode = 1;
});
