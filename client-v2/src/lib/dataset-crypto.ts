// Receta de troceado y cifrado del dataset (FR-003/FR-004/FR-009/FR-010).
// Esta primera parte cubre el troceado y el nombrado; el cifrado AES-256-GCM
// se añade en US3 sobre este mismo fichero.
import { PART_SIZE_BYTES } from "./dataset-config";

const MAX_PARTS = 0xffffffff;

export interface PartRange {
  index: number;
  start: number;
  end: number;
  length: number;
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
}

export function splitRanges(
  size: number,
  partSizeBytes: number = PART_SIZE_BYTES
): PartRange[] {
  if (!Number.isInteger(size) || size <= 0) {
    throw new Error("File size must be a positive integer number of bytes.");
  }
  assertPositiveInteger(partSizeBytes, "Part size");
  const partCount = Math.ceil(size / partSizeBytes);
  if (partCount > MAX_PARTS) {
    throw new Error(
      `Dataset would require ${partCount} parts; the maximum is ${MAX_PARTS}.`
    );
  }
  const ranges: PartRange[] = [];
  for (let index = 0; index < partCount; index += 1) {
    const start = index * partSizeBytes;
    const end = Math.min(start + partSizeBytes, size);
    ranges.push({ index, start, end, length: end - start });
  }
  return ranges;
}

export function partName(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > MAX_PARTS) {
    throw new Error(
      "Part index must be an integer between 0 and 2^32-1."
    );
  }
  return `part_${String(index).padStart(4, "0")}.txt`;
}

const KEY_BYTES = 32;
const IV_BASE_BYTES = 16;
const NONCE_BYTES = 16;
const NONCE_RANDOM_BYTES = 12;
const GCM_TAG_BITS = 128;

export interface GeneratedKeyIv {
  key: CryptoKey;
  keyRaw: Uint8Array;
  ivBase: Uint8Array;
}

function assertIvBase(ivBase: Uint8Array): void {
  if (!(ivBase instanceof Uint8Array) || ivBase.length !== IV_BASE_BYTES) {
    throw new Error(`IV base must be ${IV_BASE_BYTES} bytes.`);
  }
}

// Web Crypto accepts views backed by SharedArrayBuffer too; the DOM typings
// narrow BufferSource to ArrayBuffer views. This keeps the call sites typed.
function asBufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

export function buildNonce(ivBase: Uint8Array, index: number): Uint8Array {
  assertIvBase(ivBase);
  if (!Number.isInteger(index) || index < 0 || index > MAX_PARTS) {
    throw new Error("Part index must be an integer between 0 and 2^32-1.");
  }
  const nonce = new Uint8Array(NONCE_BYTES);
  nonce.set(ivBase.subarray(0, NONCE_RANDOM_BYTES), 0);
  new DataView(nonce.buffer).setUint32(NONCE_RANDOM_BYTES, index, false);
  return nonce;
}

export async function importKeyRaw(keyRaw: Uint8Array): Promise<CryptoKey> {
  if (!(keyRaw instanceof Uint8Array) || keyRaw.length !== KEY_BYTES) {
    throw new Error(`AES key must be ${KEY_BYTES} bytes.`);
  }
  return crypto.subtle.importKey("raw", asBufferSource(keyRaw), { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function generateKeyIv(): Promise<GeneratedKeyIv> {
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const exported = await crypto.subtle.exportKey("raw", key);
  const keyRaw = new Uint8Array(exported);
  const ivBase = new Uint8Array(IV_BASE_BYTES);
  crypto.getRandomValues(ivBase);
  return { key, keyRaw, ivBase };
}

export async function encryptPart(
  key: CryptoKey,
  nonce: Uint8Array,
  plaintext: Uint8Array
): Promise<Uint8Array> {
  if (nonce.length !== NONCE_BYTES) {
    throw new Error(`Nonce must be ${NONCE_BYTES} bytes.`);
  }
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: asBufferSource(nonce), tagLength: GCM_TAG_BITS },
    key,
    asBufferSource(plaintext)
  );
  return new Uint8Array(ciphertext);
}

export async function decryptPart(
  key: CryptoKey,
  nonce: Uint8Array,
  payload: Uint8Array
): Promise<Uint8Array> {
  if (nonce.length !== NONCE_BYTES) {
    throw new Error(`Nonce must be ${NONCE_BYTES} bytes.`);
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: asBufferSource(nonce), tagLength: GCM_TAG_BITS },
    key,
    asBufferSource(payload)
  );
  return new Uint8Array(plaintext);
}
