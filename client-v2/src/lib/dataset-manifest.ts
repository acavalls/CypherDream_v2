// Manifiesto público del dataset (contracts/dataset-format.md §2). Guarda la
// seed literal y el descriptor de cifrado; nunca la clave ni el IV
// (FR-005/FR-006, A-15/P16b).
import { PART_SIZE_BYTES } from "./dataset-config";

export const MANIFEST_SCHEMA_VERSION = "1.0";
export const MANIFEST_ALGORITHM = "AES-256-GCM";
export const PART_NAME_PATTERN = "part_%04d.txt";
export const KEY_BYTES = 32;
export const IV_BYTES = 16;
export const TAG_BYTES = 16;

export interface ManifestEncryption {
  algorithm: "AES-256-GCM";
  keyBytes: 32;
  ivBytes: 16;
  tagBytes: 16;
  partSizeBytes: number;
  partNamePattern: string;
  partCount: number;
  plaintextBytes: number;
}

export interface DatasetManifest {
  schemaVersion: "1.0";
  seed: string;
  encryption: ManifestEncryption;
  generator?: string;
  createdAt?: string;
}

export interface ManifestParams {
  seed: string;
  partCount: number;
  plaintextBytes: number;
  partSizeBytes?: number;
  generator?: string;
  createdAt?: string;
}

const FORBIDDEN_SECRET_FIELDS = [
  "key",
  "iv",
  "keyHex",
  "ivHex",
  "ivBase",
  "ivBaseHex",
  "keyRaw",
  "secret",
];

function assertNoSecrets(value: Record<string, unknown>, where: string): void {
  for (const field of FORBIDDEN_SECRET_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(value, field)) {
      throw new Error(
        `Manifest must not include secret field "${field}" (${where}).`
      );
    }
  }
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
}

function assertSeed(seed: unknown): asserts seed is string {
  if (typeof seed !== "string" || seed.trim().length === 0) {
    throw new Error("Seed cannot be empty.");
  }
}

export function buildManifest(params: ManifestParams): DatasetManifest {
  assertSeed(params.seed);
  const partSizeBytes = params.partSizeBytes ?? PART_SIZE_BYTES;
  assertPositiveInteger(partSizeBytes, "partSizeBytes");
  assertPositiveInteger(params.plaintextBytes, "plaintextBytes");
  assertPositiveInteger(params.partCount, "partCount");
  const expectedParts = Math.ceil(params.plaintextBytes / partSizeBytes);
  if (params.partCount !== expectedParts) {
    throw new Error(
      `partCount ${params.partCount} does not match ${expectedParts} for ${params.plaintextBytes} plaintext bytes.`
    );
  }
  const manifest: DatasetManifest = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    seed: params.seed,
    encryption: {
      algorithm: MANIFEST_ALGORITHM,
      keyBytes: KEY_BYTES,
      ivBytes: IV_BYTES,
      tagBytes: TAG_BYTES,
      partSizeBytes,
      partNamePattern: PART_NAME_PATTERN,
      partCount: params.partCount,
      plaintextBytes: params.plaintextBytes,
    },
  };
  if (params.generator !== undefined) {
    manifest.generator = params.generator;
  }
  if (params.createdAt !== undefined) {
    manifest.createdAt = params.createdAt;
  }
  return manifest;
}

export function validateManifest(value: unknown): DatasetManifest {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Manifest must be a JSON object.");
  }
  const candidate = value as Record<string, unknown>;
  assertNoSecrets(candidate, "root");
  if (candidate.schemaVersion !== MANIFEST_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported manifest schemaVersion; expected "${MANIFEST_SCHEMA_VERSION}".`
    );
  }
  assertSeed(candidate.seed);

  const encryption = candidate.encryption;
  if (!encryption || typeof encryption !== "object" || Array.isArray(encryption)) {
    throw new Error("Manifest encryption descriptor is missing.");
  }
  const descriptor = encryption as Record<string, unknown>;
  assertNoSecrets(descriptor, "encryption");
  if (descriptor.algorithm !== MANIFEST_ALGORITHM) {
    throw new Error(`Unsupported encryption algorithm; expected ${MANIFEST_ALGORITHM}.`);
  }
  if (descriptor.keyBytes !== KEY_BYTES) {
    throw new Error(`Unsupported keyBytes; expected ${KEY_BYTES}.`);
  }
  if (descriptor.ivBytes !== IV_BYTES) {
    throw new Error(`Unsupported ivBytes; expected ${IV_BYTES}.`);
  }
  if (descriptor.tagBytes !== TAG_BYTES) {
    throw new Error(`Unsupported tagBytes; expected ${TAG_BYTES}.`);
  }
  if (descriptor.partNamePattern !== PART_NAME_PATTERN) {
    throw new Error(`Unsupported partNamePattern; expected "${PART_NAME_PATTERN}".`);
  }

  const partSizeBytes = descriptor.partSizeBytes;
  const partCount = descriptor.partCount;
  const plaintextBytes = descriptor.plaintextBytes;
  assertPositiveInteger(
    partSizeBytes as number,
    "encryption.partSizeBytes"
  );
  assertPositiveInteger(partCount as number, "encryption.partCount");
  assertPositiveInteger(plaintextBytes as number, "encryption.plaintextBytes");
  const expectedParts = Math.ceil(
    (plaintextBytes as number) / (partSizeBytes as number)
  );
  if (partCount !== expectedParts) {
    throw new Error(
      `Manifest partCount ${String(partCount)} does not match ${expectedParts}.`
    );
  }

  const manifest: DatasetManifest = {
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    seed: candidate.seed,
    encryption: {
      algorithm: MANIFEST_ALGORITHM,
      keyBytes: KEY_BYTES,
      ivBytes: IV_BYTES,
      tagBytes: TAG_BYTES,
      partSizeBytes: partSizeBytes as number,
      partNamePattern: PART_NAME_PATTERN,
      partCount: partCount as number,
      plaintextBytes: plaintextBytes as number,
    },
  };
  if (typeof candidate.generator === "string") {
    manifest.generator = candidate.generator;
  }
  if (typeof candidate.createdAt === "string") {
    manifest.createdAt = candidate.createdAt;
  }
  return manifest;
}
