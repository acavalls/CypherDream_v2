// S-05 dataset download and decryption (FR-012/FR-015, A-19).
//
// Reads manifest.json and the encrypted parts from Kubo one at a time,
// decrypts each part with the S-07 recipe and writes it to a disk sink.
// Only one part is in flight, so the peak memory does not grow with the
// dataset size. Operates the same way for active and closed purchases
// (A-19) as long as the delivery exists.
import { bytes32ToBase58 } from "./cid";
import { CancelledError, visibleErrorMessage } from "./dataset-config";
import {
  buildNonce,
  decryptPart,
  importKeyRaw,
  partName,
} from "./dataset-crypto";
import { validateManifest } from "./dataset-manifest";
import {
  createDownloadSink,
  downloadSinkWarning,
  type DownloadSink,
  type SinkMethod,
} from "./download-sink";
import type { KuboClient } from "./kubo-client";

const DATASET_ID_BYTES = 32;
const KEY_BYTES = 32;
const IV_BASE_BYTES = 16;

export type DownloadStatus =
  | "preparing"
  | "downloading"
  | "decrypting"
  | "writing"
  | "completed"
  | "failed"
  | "cancelled";

export interface DownloadProgress {
  processedParts: number;
  totalParts: number;
  bytesWritten: number;
}

export interface DownloadDatasetEvents {
  onProgress?(progress: DownloadProgress): void;
  onStatus?(status: DownloadStatus): void;
}

export interface DownloadDatasetInput {
  datasetId: string;
  key: Uint8Array;
  ivBase: Uint8Array;
  fileName: string;
}

export interface DownloadDatasetDeps {
  kubo: Pick<KuboClient, "readFile">;
  sinkFactory?: (options: { suggestedName: string }) => Promise<DownloadSink>;
}

export interface DownloadDatasetResult {
  partCount: number;
  plaintextBytes: number;
  bytesWritten: number;
  method: SinkMethod;
  usesMemoryFallback: boolean;
  warning: string | null;
}

function datasetIdToDigest(datasetId: string): Uint8Array {
  const hex = datasetId.trim().replace(/^0x/i, "");
  if (hex.length !== DATASET_ID_BYTES * 2 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error(
      "The dataset identifier must be 0x followed by 64 hexadecimal characters."
    );
  }
  const digest = new Uint8Array(DATASET_ID_BYTES);
  for (let index = 0; index < DATASET_ID_BYTES; index += 1) {
    digest[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return digest;
}

function assertBytes(
  value: Uint8Array,
  expected: number,
  label: string
): void {
  if (!(value instanceof Uint8Array) || value.length !== expected) {
    throw new Error(`${label} must be ${expected} bytes.`);
  }
}

function parseManifest(bytes: Uint8Array) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("Dataset manifest is not valid JSON.");
  }
  return validateManifest(parsed);
}

export async function downloadDataset(
  input: DownloadDatasetInput,
  deps: DownloadDatasetDeps,
  events: DownloadDatasetEvents = {},
  signal?: AbortSignal
): Promise<DownloadDatasetResult> {
  const { datasetId, key, ivBase, fileName } = input;
  assertBytes(key, KEY_BYTES, "Dataset key");
  assertBytes(ivBase, IV_BASE_BYTES, "Dataset IV");

  const sinkFactory =
    deps.sinkFactory ??
    ((options: { suggestedName: string }) => createDownloadSink(options));
  let sink: DownloadSink | undefined;

  try {
    events.onStatus?.("preparing");
    const digest = datasetIdToDigest(datasetId);
    const directoryCid = bytes32ToBase58(digest);

    const manifest = parseManifest(
      await deps.kubo.readFile(directoryCid, "manifest.json")
    );
    const cryptoKey = await importKeyRaw(key);

    if (signal?.aborted) {
      throw new CancelledError("download");
    }

    sink = await sinkFactory({ suggestedName: fileName });
    const totalParts = manifest.encryption.partCount;
    let processedParts = 0;
    let bytesWritten = 0;

    for (let index = 0; index < totalParts; index += 1) {
      if (signal?.aborted) {
        throw new CancelledError("download");
      }

      events.onStatus?.("downloading");
      const ciphertext = await deps.kubo.readFile(
        directoryCid,
        partName(index)
      );

      events.onStatus?.("decrypting");
      const nonce = buildNonce(ivBase, index);
      const plaintext = await decryptPart(cryptoKey, nonce, ciphertext);

      events.onStatus?.("writing");
      await sink.write(plaintext);

      processedParts += 1;
      bytesWritten += plaintext.length;
      events.onProgress?.({ processedParts, totalParts, bytesWritten });
    }

    await sink.close();
    events.onStatus?.("completed");

    return {
      partCount: totalParts,
      plaintextBytes: manifest.encryption.plaintextBytes,
      bytesWritten,
      method: sink.method,
      usesMemoryFallback: sink.usesMemoryFallback,
      warning: downloadSinkWarning(sink.method),
    };
  } catch (caught) {
    if (caught instanceof CancelledError || signal?.aborted) {
      await sink?.abort(caught).catch(() => {});
      events.onStatus?.("cancelled");
      throw new CancelledError("download");
    }
    await sink?.abort(caught).catch(() => {});
    const message = visibleErrorMessage(caught);
    const error = caught instanceof Error ? caught : new Error(message);
    if (error.message.trim() === "") {
      error.message = message;
    }
    events.onStatus?.("failed");
    throw error;
  } finally {
    key.fill(0);
    ivBase.fill(0);
  }
}
