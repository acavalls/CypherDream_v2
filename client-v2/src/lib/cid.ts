// Utilidad única de identidad del dataset (A-25). Concentra el roundtrip
// bytes32↔base58 con prefijo multihash 0x1220 y la extracción del digest del
// CID estándar (CIDv1 → CIDv0) como "0x" + 64 hex (FR-001/FR-002).
import { base58btc } from "multiformats/bases/base58";
import { CID } from "multiformats/cid";

const SHA2_256_CODE = 0x12;
const DAG_PB_CODE = 0x70;
const DIGEST_BYTES = 32;
const MULTIHASH_BYTES = 2 + DIGEST_BYTES;

function assertDigest(digest: Uint8Array): void {
  if (!(digest instanceof Uint8Array) || digest.length !== DIGEST_BYTES) {
    const received = digest instanceof Uint8Array ? digest.length : 0;
    throw new Error(
      `Expected a 32-byte digest, received ${received} bytes.`
    );
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    ""
  );
}

export function bytes32ToBase58(digest: Uint8Array): string {
  assertDigest(digest);
  const multihash = new Uint8Array(MULTIHASH_BYTES);
  multihash[0] = SHA2_256_CODE;
  multihash[1] = DIGEST_BYTES;
  multihash.set(digest, 2);
  return base58btc.baseEncode(multihash);
}

export function base58ToBytes32(text: string): Uint8Array {
  let decoded: Uint8Array;
  try {
    decoded = base58btc.baseDecode(text.trim());
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid base58 dataset identifier: ${detail}`);
  }
  if (decoded.length !== MULTIHASH_BYTES) {
    throw new Error(
      `Invalid dataset identifier length: expected ${MULTIHASH_BYTES} bytes, received ${decoded.length}.`
    );
  }
  if (decoded[0] !== SHA2_256_CODE || decoded[1] !== DIGEST_BYTES) {
    throw new Error(
      "Invalid dataset identifier: expected multihash prefix 0x1220."
    );
  }
  return decoded.slice(2);
}

export function cidToDatasetId(cid: string): string {
  let parsed: CID;
  try {
    parsed = CID.parse(cid.trim());
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid CID: ${detail}`);
  }
  if (parsed.code !== DAG_PB_CODE) {
    throw new Error(
      `Unsupported CID codec 0x${parsed.code.toString(16)}; expected dag-pb.`
    );
  }
  if (parsed.multihash.code !== SHA2_256_CODE) {
    throw new Error(
      `Unsupported CID hash 0x${parsed.multihash.code.toString(
        16
      )}; expected SHA2-256.`
    );
  }
  const normalized = parsed.version === 0 ? parsed : parsed.toV0();
  const digest = normalized.multihash.digest;
  if (digest.length !== DIGEST_BYTES) {
    throw new Error(
      `Unsupported digest length ${digest.length}; expected ${DIGEST_BYTES} bytes.`
    );
  }
  return `0x${toHex(digest)}`;
}
