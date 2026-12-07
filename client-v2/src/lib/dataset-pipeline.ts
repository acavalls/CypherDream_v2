// Orquestación del dataset físico (contracts/client-dataset.md §5). Lee una
// parte a la vez, la cifra en el worker, la sube a Kubo, registra el progreso,
// monta el manifiesto, obtiene el CID del directorio y fija el dataset en el
// clúster. La reanudación identifica el job por huella + seed (FR-016) y las
// operaciones de red tienen timeout, reintento y cancelación (A-17).
import { cidToDatasetId } from "./cid";
import {
  CancelledError,
  DIRECTORY_TIMEOUT_MS,
  PART_SIZE_BYTES,
  PART_UPLOAD_TIMEOUT_MS,
  PIN_TIMEOUT_MS,
  STAT_TIMEOUT_MS,
  retryTransient,
  visibleErrorMessage,
  withTimeout,
  type RetryOptions,
} from "./dataset-config";
import {
  KEY_BYTES,
  IV_BYTES,
  buildManifest,
  type DatasetManifest,
} from "./dataset-manifest";
import {
  generateKeyIv,
  partName,
  splitRanges,
  type PartRange,
} from "./dataset-crypto";
import {
  fileFingerprint,
  type DatasetJob,
  type JobStatus,
  type JobStore,
  type PartRecord,
} from "./job-store";
import type { KuboClient } from "./kubo-client";
import type { ClusterClient } from "./cluster-client";

export interface PublishJobInput {
  file: File;
  seed: string;
  partSizeBytes?: number;
  resumeJobId?: string;
}

export interface ProgressEvent {
  processedParts: number;
  totalParts: number;
  bytes: number;
}

export interface PublishJobEvents {
  onProgress(event: ProgressEvent): void;
  onStatus(status: JobStatus): void;
  onError(error: Error): void;
}

export interface DatasetEncryptor {
  init(keyRaw: Uint8Array, ivBase: Uint8Array): Promise<void>;
  encrypt(index: number, plaintext: Uint8Array): Promise<Uint8Array>;
}

export interface PublishDatasetDeps {
  kubo: KuboClient;
  cluster: ClusterClient;
  store: JobStore;
  encryptor: DatasetEncryptor;
  createId?: () => string;
  now?: () => number;
  retry?: RetryOptions;
}

export interface PublishStep1Result {
  jobId: string;
  datasetId: string;
  directoryCid: string;
  manifest: DatasetManifest;
  anchored: boolean;
  keyHex: string;
  ivBaseHex: string;
}

function toHex(bytes: ArrayLike<number>): string {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    ""
  );
}

function defaultId(): string {
  return crypto.randomUUID();
}

function initialParts(ranges: PartRange[]): Record<string, PartRecord> {
  const parts: Record<string, PartRecord> = {};
  for (const range of ranges) {
    parts[String(range.index)] = {
      index: range.index,
      status: "pending",
      cid: null,
      plaintextBytes: range.length,
      ciphertextBytes: 0,
    };
  }
  return parts;
}

function manifestFor(job: DatasetJob): DatasetManifest {
  return buildManifest({
    seed: job.seed,
    partCount: job.partCount,
    plaintextBytes: job.plaintextBytes,
    partSizeBytes: job.partSizeBytes,
  });
}

export async function publishDataset(
  input: PublishJobInput,
  deps: PublishDatasetDeps,
  events: PublishJobEvents,
  signal?: AbortSignal
): Promise<PublishStep1Result> {
  const partSizeBytes = input.partSizeBytes ?? PART_SIZE_BYTES;
  const seed = input.seed;
  if (typeof seed !== "string" || seed.trim().length === 0) {
    throw new Error("Seed cannot be empty.");
  }
  if (!Number.isInteger(input.file.size) || input.file.size <= 0) {
    throw new Error("Dataset file cannot be empty.");
  }
  const ranges = splitRanges(input.file.size, partSizeBytes);
  const fingerprint = fileFingerprint(input.file);
  const now = deps.now ?? Date.now;
  const createId = deps.createId ?? defaultId;
  const retry = deps.retry ?? {};

  events.onStatus("preparing");

  const candidate = input.resumeJobId
    ? await deps.store.load(input.resumeJobId)
    : await deps.store.findByFingerprint(fingerprint, seed);

  if (
    candidate &&
    candidate.status === "awaiting_key_confirmation" &&
    candidate.directoryCid &&
    candidate.keyBytes.length === KEY_BYTES &&
    candidate.ivBase.length === IV_BYTES
  ) {
    events.onStatus("awaiting_key_confirmation");
    return {
      jobId: candidate.id,
      datasetId: cidToDatasetId(candidate.directoryCid),
      directoryCid: candidate.directoryCid,
      manifest: manifestFor(candidate),
      anchored: candidate.anchored,
      keyHex: toHex(candidate.keyBytes),
      ivBaseHex: toHex(candidate.ivBase),
    };
  }

  const resumable =
    candidate !== null &&
    candidate.keyBytes.length === KEY_BYTES &&
    candidate.ivBase.length === IV_BYTES &&
    candidate.status !== "completed" &&
    candidate.status !== "cancelled" &&
    candidate.partSizeBytes === partSizeBytes &&
    candidate.partCount === ranges.length &&
    candidate.plaintextBytes === input.file.size;

  let job: DatasetJob;
  let keyRaw: Uint8Array;
  let ivBase: Uint8Array;

  if (resumable) {
    job = candidate;
    job.error = null;
    job.status = "preparing";
    job.updatedAt = now();
    for (const range of ranges) {
      if (!job.parts[String(range.index)]) {
        job.parts[String(range.index)] = {
          index: range.index,
          status: "pending",
          cid: null,
          plaintextBytes: range.length,
          ciphertextBytes: 0,
        };
      }
    }
    keyRaw = Uint8Array.from(job.keyBytes);
    ivBase = Uint8Array.from(job.ivBase);
  } else {
    const generated = await generateKeyIv();
    keyRaw = generated.keyRaw;
    ivBase = generated.ivBase;
    job = {
      id: createId(),
      fileFingerprint: fingerprint,
      seed,
      keyBytes: Array.from(keyRaw),
      ivBase: Array.from(ivBase),
      partSizeBytes,
      partCount: ranges.length,
      plaintextBytes: input.file.size,
      parts: initialParts(ranges),
      directoryCid: null,
      anchored: false,
      status: "preparing",
      error: null,
      attempts: 0,
      createdAt: now(),
      updatedAt: now(),
    };
    await deps.store.save(job);
  }

  const directory = `/dataset-${job.id}`;

  const throwIfCancelled = () => {
    if (signal?.aborted) {
      throw new CancelledError("publish");
    }
  };

  const retryOptions = (): RetryOptions => ({
    ...retry,
    signal,
    onRetry: (error, attempt, delayMs) => {
      job.attempts += 1;
      retry.onRetry?.(error, attempt, delayMs);
    },
  });

  const upload = (path: string, bytes: Uint8Array): Promise<string> =>
    retryTransient(
      () =>
        withTimeout(
          () => deps.kubo.writePart(path, bytes),
          PART_UPLOAD_TIMEOUT_MS,
          `Upload ${path}`,
          signal
        ),
      retryOptions()
    );

  const verify = (cid: string): Promise<boolean> =>
    retryTransient(
      () =>
        withTimeout(
          () => deps.kubo.blockAvailable(cid),
          STAT_TIMEOUT_MS,
          `Verify ${cid}`,
          signal
        ),
      retryOptions()
    );

  try {
    await deps.encryptor.init(keyRaw, ivBase);
    await withTimeout(
      () => deps.kubo.ensureDirectory(directory),
      DIRECTORY_TIMEOUT_MS,
      "Create dataset directory",
      signal
    );

    job.status = "encrypting";
    job.updatedAt = now();
    await deps.store.save(job);
    events.onStatus("encrypting");

    let processedParts = 0;
    let processedBytes = 0;

    for (const range of ranges) {
      throwIfCancelled();
      const key = String(range.index);
      const part = job.parts[key];

      if (part.status === "anchored" && part.cid) {
        const available = await verify(part.cid);
        if (available) {
          processedParts += 1;
          processedBytes += range.length;
          events.onProgress({
            processedParts,
            totalParts: ranges.length,
            bytes: processedBytes,
          });
          continue;
        }
        part.status = "pending";
        part.cid = null;
        part.ciphertextBytes = 0;
      }

      part.status = "encrypting";
      part.plaintextBytes = range.length;
      job.updatedAt = now();
      await deps.store.save(job);

      const buffer = await input.file
        .slice(range.start, range.end)
        .arrayBuffer();
      const plaintext = new Uint8Array(buffer);
      const ciphertext = await deps.encryptor.encrypt(range.index, plaintext);

      part.ciphertextBytes = ciphertext.length;
      part.status = "uploading";
      job.status = "uploading";
      job.updatedAt = now();
      await deps.store.save(job);
      events.onStatus("uploading");

      const partCid = await upload(
        `${directory}/${partName(range.index)}`,
        ciphertext
      );
      part.cid = partCid;
      part.status = "anchored";
      processedParts += 1;
      processedBytes += range.length;
      job.updatedAt = now();
      await deps.store.save(job);
      events.onProgress({
        processedParts,
        totalParts: ranges.length,
        bytes: processedBytes,
      });
    }

    throwIfCancelled();
    job.status = "anchoring";
    job.updatedAt = now();
    await deps.store.save(job);
    events.onStatus("anchoring");

    const manifest = manifestFor(job);
    const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
    await retryTransient(
      () =>
        withTimeout(
          () =>
            deps.kubo.writeManifest(
              `${directory}/manifest.json`,
              manifestBytes
            ),
          DIRECTORY_TIMEOUT_MS,
          "Write manifest",
          signal
        ),
      retryOptions()
    );

    const directoryCid = await retryTransient(
      () =>
        withTimeout(
          () => deps.kubo.directoryCid(directory),
          DIRECTORY_TIMEOUT_MS,
          "Read directory CID",
          signal
        ),
      retryOptions()
    );

    await retryTransient(
      () =>
        withTimeout(
          () => deps.cluster.pinRecursive(directoryCid),
          PIN_TIMEOUT_MS,
          "Pin dataset",
          signal
        ),
      retryOptions()
    );

    job.directoryCid = directoryCid;
    job.anchored = true;

    try {
      await withTimeout(
        () => deps.kubo.removeDirectory(directory),
        DIRECTORY_TIMEOUT_MS,
        "Clean working directory",
        signal
      );
    } catch {
      // The dataset is already pinned; failing the cleanup must not fail it.
    }

    job.status = "awaiting_key_confirmation";
    job.error = null;
    job.updatedAt = now();
    await deps.store.save(job);
    events.onStatus("awaiting_key_confirmation");

    return {
      jobId: job.id,
      datasetId: cidToDatasetId(directoryCid),
      directoryCid,
      manifest,
      anchored: true,
      keyHex: toHex(keyRaw),
      ivBaseHex: toHex(ivBase),
    };
  } catch (error) {
    if (signal?.aborted || error instanceof CancelledError) {
      job.status = "cancelled";
      // A-53: remove the partial MFS directory best-effort. It is not pinned
      // yet and would otherwise leave orphan parts behind; a Kubo failure must
      // not mask the cancellation.
      try {
        await withTimeout(
          () => deps.kubo.removeDirectory(directory),
          DIRECTORY_TIMEOUT_MS,
          "Clean cancelled working directory"
        );
      } catch {
        // Best effort: the local job state is cleared regardless.
      }
      await deps.store.delete(job.id).catch(() => {});
      events.onStatus("cancelled");
      throw new CancelledError("publish");
    }
    const message = visibleErrorMessage(error);
    const visible = error instanceof Error ? error : new Error(message);
    if (visible.message.trim() === "") {
      visible.message = message;
    }
    job.status = "failed";
    job.error = visible.message;
    job.updatedAt = now();
    await deps.store.save(job).catch(() => {});
    events.onError(visible);
    throw visible;
  }
}

export async function confirmKeysSaved(
  jobId: string,
  deps: Pick<PublishDatasetDeps, "store">
): Promise<void> {
  await deps.store.clearSensitive(jobId);
  const job = await deps.store.load(jobId);
  if (!job) {
    return;
  }
  job.status = "completed";
  job.error = null;
  job.updatedAt = Date.now();
  await deps.store.save(job);
}

export async function cancelJob(
  jobId: string,
  deps: Pick<PublishDatasetDeps, "store">
): Promise<void> {
  await deps.store.delete(jobId);
}
