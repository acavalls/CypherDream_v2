// Estado local del job de publicación (FR-016/FR-017, data-model.md).
// Guarda solo metadatos y los secretos del job mientras está activo; nunca el
// contenido del fichero. Interfaz con implementación en memoria (tests) e
// IndexedDB (navegador).
export type JobStatus =
  | "idle"
  | "preparing"
  | "encrypting"
  | "uploading"
  | "anchoring"
  | "awaiting_key_confirmation"
  | "completed"
  | "failed"
  | "cancelled";

export type PartStatus =
  | "pending"
  | "encrypting"
  | "uploading"
  | "anchored"
  | "failed";

export interface FileFingerprint {
  name: string;
  size: number;
  lastModified: number;
}

export interface PartRecord {
  index: number;
  status: PartStatus;
  cid: string | null;
  plaintextBytes: number;
  ciphertextBytes: number;
}

export interface DatasetJob {
  id: string;
  fileFingerprint: FileFingerprint;
  seed: string;
  keyBytes: number[];
  ivBase: number[];
  partSizeBytes: number;
  partCount: number;
  plaintextBytes: number;
  parts: Record<string, PartRecord>;
  directoryCid: string | null;
  anchored: boolean;
  status: JobStatus;
  error: string | null;
  attempts: number;
  createdAt: number;
  updatedAt: number;
}

export interface JobStore {
  save(job: DatasetJob): Promise<void>;
  load(id: string): Promise<DatasetJob | null>;
  findByFingerprint(
    fingerprint: FileFingerprint,
    seed: string
  ): Promise<DatasetJob | null>;
  delete(id: string): Promise<void>;
  clearSensitive(id: string): Promise<void>;
}

export function fileFingerprint(file: File): FileFingerprint {
  return {
    name: file.name,
    size: file.size,
    lastModified: file.lastModified,
  };
}

export function sameFingerprint(
  left: FileFingerprint,
  right: FileFingerprint
): boolean {
  return (
    left.name === right.name &&
    left.size === right.size &&
    left.lastModified === right.lastModified
  );
}

// Whitelist the fields that may be persisted: the store must never keep file
// content or arbitrary extra properties.
function sanitizeJob(job: DatasetJob): DatasetJob {
  const parts: Record<string, PartRecord> = {};
  for (const [key, part] of Object.entries(job.parts)) {
    parts[key] = {
      index: part.index,
      status: part.status,
      cid: part.cid,
      plaintextBytes: part.plaintextBytes,
      ciphertextBytes: part.ciphertextBytes,
    };
  }
  return {
    id: job.id,
    fileFingerprint: {
      name: job.fileFingerprint.name,
      size: job.fileFingerprint.size,
      lastModified: job.fileFingerprint.lastModified,
    },
    seed: job.seed,
    keyBytes: [...job.keyBytes],
    ivBase: [...job.ivBase],
    partSizeBytes: job.partSizeBytes,
    partCount: job.partCount,
    plaintextBytes: job.plaintextBytes,
    parts,
    directoryCid: job.directoryCid,
    anchored: job.anchored,
    status: job.status,
    error: job.error,
    attempts: job.attempts,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

function quotaError(): Error {
  const error = new Error("The dataset job store quota was exceeded.");
  error.name = "QuotaExceededError";
  return error;
}

export interface InMemoryJobStoreOptions {
  quotaBytes?: number;
}

export class InMemoryJobStore implements JobStore {
  private readonly jobs = new Map<string, DatasetJob>();
  private readonly quotaBytes?: number;

  constructor(options: InMemoryJobStoreOptions = {}) {
    this.quotaBytes = options.quotaBytes;
  }

  async save(job: DatasetJob): Promise<void> {
    const serialized = JSON.stringify(sanitizeJob(job));
    if (
      this.quotaBytes !== undefined &&
      serialized.length > this.quotaBytes
    ) {
      throw quotaError();
    }
    this.jobs.set(job.id, sanitizeJob(job));
  }

  async load(id: string): Promise<DatasetJob | null> {
    const job = this.jobs.get(id);
    return job ? sanitizeJob(job) : null;
  }

  async findByFingerprint(
    fingerprint: FileFingerprint,
    seed: string
  ): Promise<DatasetJob | null> {
    for (const job of this.jobs.values()) {
      if (job.seed === seed && sameFingerprint(job.fileFingerprint, fingerprint)) {
        return sanitizeJob(job);
      }
    }
    return null;
  }

  async delete(id: string): Promise<void> {
    this.jobs.delete(id);
  }

  async clearSensitive(id: string): Promise<void> {
    const job = this.jobs.get(id);
    if (!job) {
      return;
    }
    job.keyBytes = [];
    job.ivBase = [];
    job.updatedAt = Date.now();
  }
}

export interface IndexedDbJobStoreOptions {
  factory?: IDBFactory;
  databaseName?: string;
  storeName?: string;
}

const DATABASE_NAME = "cypherdream.dataset.v1";
const STORE_NAME = "jobs";

export class IndexedDbJobStore implements JobStore {
  private databasePromise: Promise<IDBDatabase> | null = null;
  private readonly factory?: IDBFactory;
  private readonly databaseName: string;
  private readonly storeName: string;

  constructor(options: IndexedDbJobStoreOptions = {}) {
    this.factory =
      options.factory ??
      (typeof indexedDB !== "undefined" ? indexedDB : undefined);
    this.databaseName = options.databaseName ?? DATABASE_NAME;
    this.storeName = options.storeName ?? STORE_NAME;
  }

  private open(): Promise<IDBDatabase> {
    if (this.databasePromise) {
      return this.databasePromise;
    }
    if (!this.factory) {
      return Promise.reject(
        new Error("IndexedDB is not available in this browser.")
      );
    }
    this.databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.factory!.open(this.databaseName, 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(this.storeName)) {
          database.createObjectStore(this.storeName, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Could not open IndexedDB."));
    });
    return this.databasePromise;
  }

  private async run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest
  ): Promise<T> {
    const database = await this.open();
    return new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(this.storeName, mode);
      const store = transaction.objectStore(this.storeName);
      let request: IDBRequest;
      try {
        request = action(store);
      } catch (error) {
        reject(error);
        return;
      }
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () =>
        reject(request.error ?? new Error("IndexedDB request failed."));
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("IndexedDB transaction failed."));
    });
  }

  async save(job: DatasetJob): Promise<void> {
    await this.run<void>("readwrite", (store) => store.put(sanitizeJob(job)));
  }

  async load(id: string): Promise<DatasetJob | null> {
    const value = await this.run<DatasetJob | undefined>("readonly", (store) =>
      store.get(id)
    );
    return value ? sanitizeJob(value) : null;
  }

  async findByFingerprint(
    fingerprint: FileFingerprint,
    seed: string
  ): Promise<DatasetJob | null> {
    const all = await this.run<DatasetJob[]>("readonly", (store) =>
      store.getAll()
    );
    const match = all.find(
      (job) => job.seed === seed && sameFingerprint(job.fileFingerprint, fingerprint)
    );
    return match ? sanitizeJob(match) : null;
  }

  async delete(id: string): Promise<void> {
    await this.run<void>("readwrite", (store) => store.delete(id));
  }

  async clearSensitive(id: string): Promise<void> {
    const job = await this.load(id);
    if (!job) {
      return;
    }
    job.keyBytes = [];
    job.ivBase = [];
    job.updatedAt = Date.now();
    await this.save(job);
  }
}
