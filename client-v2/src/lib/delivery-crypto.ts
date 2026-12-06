// ECIES envelope for the S-05 delivery (FR-005). Layout fixed in
// specs/018-entrega-claves-recuperacion/contracts/delivery-format.md:
//
//   version(1) || ephemeralPub(65) || iv(12) || ciphertext || tag(16)
//
// The envelope is base64 encoded because the contract stores two strings
// (encryptedIV and encryptedKey). It is self-consistent inside the new
// client (decision 2026-12-06): it is NOT compatible with the legacy
// eth-ecies format. Primitives come from ethers (secp256k1 ECDH) and
// WebCrypto (HKDF-SHA256 + AES-256-GCM); no new dependency is added.
import { SigningKey } from "ethers";

const ENVELOPE_VERSION = 0x01;
const PUBLIC_KEY_BYTES = 65;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const PRIVATE_KEY_BYTES = 32;
const AES_KEY_BITS = 256;
const GCM_TAG_BITS = 128;
const HEADER_BYTES = 1 + PUBLIC_KEY_BYTES + IV_BYTES;
const DELIVERY_INFO = new TextEncoder().encode(
  "cypherdream-delivery-ecies-v1"
);

function asBufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

function stripHexPrefix(value: string): string {
  return value.replace(/^0x/i, "");
}

function hexToBytes(hex: string, label: string): Uint8Array {
  const value = stripHexPrefix(hex.trim());
  if (value.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(value)) {
    throw new Error(`${label} must be an even-length hexadecimal string.`);
  }
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  let binary: string;
  try {
    binary = atob(text.trim());
  } catch {
    throw new Error("Invalid delivery envelope: not valid base64.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function normalizePublicKey(recipientPubHex: string): Uint8Array {
  const bytes = hexToBytes(recipientPubHex, "Recipient public key");
  if (bytes.length !== PUBLIC_KEY_BYTES || bytes[0] !== 0x04) {
    throw new Error(
      `Invalid recipient public key: expected ${PUBLIC_KEY_BYTES} uncompressed bytes (0x04...).`
    );
  }
  return bytes;
}

function normalizePrivateKey(privateKeyHex: string): Uint8Array {
  const bytes = hexToBytes(privateKeyHex, "Private key");
  if (bytes.length !== PRIVATE_KEY_BYTES) {
    throw new Error(
      `Invalid private key: expected ${PRIVATE_KEY_BYTES} bytes.`
    );
  }
  return bytes;
}

async function deriveAesKey(sharedSecret: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    asBufferSource(sharedSecret),
    "HKDF",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(0),
      info: asBufferSource(DELIVERY_INFO),
    },
    material,
    AES_KEY_BITS
  );
  const rawKey = new Uint8Array(bits);
  try {
    return await crypto.subtle.importKey(
      "raw",
      asBufferSource(rawKey),
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"]
    );
  } finally {
    rawKey.fill(0);
  }
}

/**
 * Encrypt a secret (the dataset IV or key) to the buyer's uncompressed
 * secp256k1 public key. Returns the base64 envelope stored on-chain.
 */
export async function encryptToPublicKey(
  recipientPubHex: string,
  plaintext: Uint8Array
): Promise<string> {
  const recipientPublic = normalizePublicKey(recipientPubHex);
  const ephemeral = new SigningKey(randomBytes(PRIVATE_KEY_BYTES));
  const shared = hexToBytes(
    ephemeral.computeSharedSecret(recipientPublic),
    "Shared secret"
  );
  const aesKey = await deriveAesKey(shared);
  shared.fill(0);

  const iv = randomBytes(IV_BYTES);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: asBufferSource(iv), tagLength: GCM_TAG_BITS },
      aesKey,
      asBufferSource(plaintext)
    )
  );

  const ephemeralPublic = hexToBytes(ephemeral.publicKey, "Ephemeral key");
  const envelope = new Uint8Array(HEADER_BYTES + ciphertext.length);
  envelope[0] = ENVELOPE_VERSION;
  envelope.set(ephemeralPublic, 1);
  envelope.set(iv, 1 + PUBLIC_KEY_BYTES);
  envelope.set(ciphertext, HEADER_BYTES);
  return bytesToBase64(envelope);
}

/**
 * Decrypt a delivery envelope with the buyer's private key. The private
 * key is used only in memory; the caller must discard it afterwards.
 */
export async function decryptWithPrivateKey(
  privateKeyHex: string,
  envelopeBase64: string
): Promise<Uint8Array> {
  const envelope = base64ToBytes(envelopeBase64);
  if (envelope.length < HEADER_BYTES + TAG_BYTES) {
    throw new Error(
      "Delivery envelope is too short to be valid."
    );
  }
  if (envelope[0] !== ENVELOPE_VERSION) {
    throw new Error(
      `Unsupported delivery envelope version 0x${envelope[0]
        .toString(16)
        .padStart(2, "0")}.`
    );
  }

  const ephemeralPublic = envelope.slice(1, 1 + PUBLIC_KEY_BYTES);
  if (ephemeralPublic[0] !== 0x04) {
    throw new Error(
      "Invalid delivery envelope: the ephemeral public key is not uncompressed secp256k1."
    );
  }
  const iv = envelope.slice(1 + PUBLIC_KEY_BYTES, HEADER_BYTES);
  const ciphertext = envelope.slice(HEADER_BYTES);

  let privateKey: Uint8Array;
  let signingKey: SigningKey;
  try {
    privateKey = normalizePrivateKey(privateKeyHex);
    signingKey = new SigningKey(privateKey);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid private key: ${detail}`);
  }

  const shared = hexToBytes(
    signingKey.computeSharedSecret(ephemeralPublic),
    "Shared secret"
  );
  privateKey.fill(0);
  const aesKey = await deriveAesKey(shared);
  shared.fill(0);

  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: asBufferSource(iv), tagLength: GCM_TAG_BITS },
      aesKey,
      asBufferSource(ciphertext)
    );
    return new Uint8Array(plaintext);
  } catch {
    throw new Error(
      "Could not decrypt the delivery envelope: wrong key or corrupted data."
    );
  }
}
