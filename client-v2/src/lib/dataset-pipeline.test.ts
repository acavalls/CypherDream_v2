// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CancelledError,
  TimeoutError,
} from "./dataset-config";
import { cidToDatasetId } from "./cid";
import {
  cancelJob,
  confirmKeysSaved,
  publishDataset,
  type DatasetEncryptor,
  type PublishDatasetDeps,
} from "./dataset-pipeline";
import { InMemoryJobStore, fileFingerprint, type JobStatus } from "./job-store";
import type { KuboClient } from "./kubo-client";
import type { ClusterClient } from "./cluster-client";

// Isolate the pipeline from real Web Crypto so fake timers can drive timeouts.
// The key/IV generation itself is covered by dataset-crypto.test.ts.
vi.mock("./dataset-crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./dataset-crypto")>();
  return {
    ...actual,
    generateKeyIv: vi.fn(async () => ({
      key: {} as CryptoKey,
      keyRaw: new Uint8Array(32),
      ivBase: new Uint8Array(16),
    })),
  };
});

const DIRECTORY_CID = "QmVvGZ1BsHubjry5zXF5UKb8fN9c4tpnj39xYrUyAcPAVZ";
const PART_CID = "QmNLei78zWmzUdbeRB3CiUfAizWUrbeeZh5K1rhAQKCh51";

afterEach(() => {
  vi.useRealTimers();
});

function makeFile(content: string, name = "data.txt"): File {
  return new File([new TextEncoder().encode(content)], name, {
    lastModified: 1_000,
  });
}

function makeKubo(overrides: Partial<KuboClient> = {}): KuboClient {
  return {
    health: vi.fn(async () => {}),
    ensureDirectory: vi.fn(async () => {}),
    writePart: vi.fn(async () => PART_CID),
    writeManifest: vi.fn(async () => {}),
    directoryCid: vi.fn(async () => DIRECTORY_CID),
    blockAvailable: vi.fn(async () => true),
    removeDirectory: vi.fn(async () => {}),
    listDirectory: vi.fn(async () => []),
    readFile: vi.fn(async () => new Uint8Array()),
    ...overrides,
  };
}

function makeCluster(overrides: Partial<ClusterClient> = {}): ClusterClient {
  return {
    health: vi.fn(async () => {}),
    pinRecursive: vi.fn(async () => {}),
    status: vi.fn(async (cid) => ({ cid, status: "pinned" })),
    ...overrides,
  };
}

function makeEncryptor(): DatasetEncryptor & {
  maxInFlight: () => number;
} {
  let active = 0;
  let maxActive = 0;
  return {
    init: vi.fn(async () => {}),
    encrypt: vi.fn(async (_index: number, plaintext: Uint8Array) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      const ciphertext = new Uint8Array(plaintext.length + 16);
      ciphertext.set(plaintext, 0);
      return ciphertext;
    }),
    maxInFlight: () => maxActive,
  };
}

function makeEvents() {
  const statuses: JobStatus[] = [];
  const progress: Array<{
    processedParts: number;
    totalParts: number;
    bytes: number;
  }> = [];
  const errors: Error[] = [];
  return {
    statuses,
    progress,
    errors,
    events: {
      onStatus: (status: JobStatus) => statuses.push(status),
      onProgress: (value: {
        processedParts: number;
        totalParts: number;
        bytes: number;
      }) => progress.push(value),
      onError: (error: Error) => errors.push(error),
    },
  };
}

function makeDeps(
  overrides: Partial<PublishDatasetDeps> = {}
): PublishDatasetDeps {
  return {
    kubo: makeKubo(),
    cluster: makeCluster(),
    store: new InMemoryJobStore(),
    encryptor: makeEncryptor(),
    ...overrides,
  };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("publishDataset — happy path (T024, FR-012/FR-016/FR-018)", () => {
  it("processes parts sequentially and produces the step-1 result", async () => {
    const operations: string[] = [];
    const kubo = makeKubo({
      writePart: vi.fn(async (path: string) => {
        operations.push(`write:${path.split("/").pop()}`);
        return PART_CID;
      }),
      writeManifest: vi.fn(async () => {
        operations.push("manifest");
      }),
      directoryCid: vi.fn(async () => {
        operations.push("directoryCid");
        return DIRECTORY_CID;
      }),
      removeDirectory: vi.fn(async () => {
        operations.push("remove");
      }),
    });
    const cluster = makeCluster({
      pinRecursive: vi.fn(async () => {
        operations.push("pin");
      }),
    });
    const store = new InMemoryJobStore();
    const encryptor = makeEncryptor();
    const { events, progress, statuses } = makeEvents();

    const result = await publishDataset(
      { file: makeFile("abcdefghij"), seed: "seed-xyz", partSizeBytes: 4 },
      { kubo, cluster, store, encryptor },
      events
    );

    expect(encryptor.maxInFlight()).toBe(1);
    expect(encryptor.init).toHaveBeenCalledTimes(1);
    const [keyRaw, ivBase] = (encryptor.init as ReturnType<typeof vi.fn>).mock
      .calls[0] as [Uint8Array, Uint8Array];
    expect(keyRaw).toHaveLength(32);
    expect(ivBase).toHaveLength(16);

    expect(kubo.writePart).toHaveBeenCalledTimes(3);
    const written = (kubo.writePart as ReturnType<typeof vi.fn>).mock.calls.map(
      (call) => String(call[0]).split("/").pop()
    );
    expect(written).toEqual([
      "part_0000.txt",
      "part_0001.txt",
      "part_0002.txt",
    ]);

    expect(progress).toEqual([
      { processedParts: 1, totalParts: 3, bytes: 4 },
      { processedParts: 2, totalParts: 3, bytes: 8 },
      { processedParts: 3, totalParts: 3, bytes: 10 },
    ]);
    expect(statuses).toContain("preparing");
    expect(statuses).toContain("encrypting");
    expect(statuses).toContain("uploading");
    expect(statuses).toContain("anchoring");
    expect(statuses).toContain("awaiting_key_confirmation");

    expect(operations.indexOf("manifest")).toBeGreaterThan(
      operations.lastIndexOf("write:part_0002.txt")
    );
    expect(operations.indexOf("directoryCid")).toBeGreaterThan(
      operations.indexOf("manifest")
    );
    expect(operations.indexOf("pin")).toBeGreaterThan(
      operations.indexOf("directoryCid")
    );
    expect(operations.indexOf("remove")).toBeGreaterThan(
      operations.indexOf("pin")
    );

    expect(result.directoryCid).toBe(DIRECTORY_CID);
    expect(result.datasetId).toBe(cidToDatasetId(DIRECTORY_CID));
    expect(result.anchored).toBe(true);
    expect(result.keyHex).toMatch(/^[0-9a-f]{64}$/);
    expect(result.ivBaseHex).toMatch(/^[0-9a-f]{32}$/);

    const manifestBytes = (kubo.writeManifest as ReturnType<typeof vi.fn>).mock
      .calls[0][1] as Uint8Array;
    const manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
    expect(manifest.seed).toBe("seed-xyz");
    expect(manifest.encryption.partCount).toBe(3);
    expect(JSON.stringify(manifest)).not.toContain(result.keyHex);
    expect(JSON.stringify(manifest)).not.toContain(result.ivBaseHex);

    const job = await store.load(result.jobId);
    expect(job?.status).toBe("awaiting_key_confirmation");
    expect(job?.keyBytes).toHaveLength(32);
    expect(job?.ivBase).toHaveLength(16);
    expect(job?.anchored).toBe(true);
  });

  it("rejects an empty file, an empty seed and more than 2^32-1 parts", async () => {
    const deps = makeDeps();
    const { events } = makeEvents();
    await expect(
      publishDataset({ file: new File([], "empty.bin"), seed: "s" }, deps, events)
    ).rejects.toThrow();
    await expect(
      publishDataset({ file: makeFile("abc"), seed: "   " }, deps, events)
    ).rejects.toThrow();

    const huge = {
      name: "huge.bin",
      size: 0x1_0000_0000,
      lastModified: 1,
      slice: () => new Blob(),
    } as unknown as File;
    await expect(
      publishDataset({ file: huge, seed: "s", partSizeBytes: 1 }, deps, events)
    ).rejects.toThrow(/parts/);
  });
});

describe("publishDataset — resume, retries, timeout and cancellation (T025)", () => {
  it("resumes by fingerprint + seed and skips verified anchored parts", async () => {
    const store = new InMemoryJobStore();
    let calls = 0;
    const firstKubo = makeKubo({
      writePart: vi.fn(async () => {
        calls += 1;
        if (calls === 2) {
          throw Object.assign(new Error("rejected upload"), { status: 400 });
        }
        return PART_CID;
      }),
    });
    const { events } = makeEvents();
    const file = makeFile("abcdefghij");

    await expect(
      publishDataset(
        { file, seed: "resume-seed", partSizeBytes: 4 },
        { kubo: firstKubo, cluster: makeCluster(), store, encryptor: makeEncryptor() },
        events
      )
    ).rejects.toThrow("rejected upload");

    const saved = await store.findByFingerprint(
      fileFingerprint(file),
      "resume-seed"
    );
    expect(saved?.status).toBe("failed");
    const anchored = Object.values(saved?.parts ?? {}).filter(
      (part) => part.status === "anchored"
    );
    expect(anchored).toHaveLength(1);

    const secondKubo = makeKubo({
      blockAvailable: vi.fn(async () => true),
      directoryCid: vi.fn(async () => DIRECTORY_CID),
    });
    const result = await publishDataset(
      { file, seed: "resume-seed", partSizeBytes: 4 },
      {
        kubo: secondKubo,
        cluster: makeCluster(),
        store,
        encryptor: makeEncryptor(),
      },
      events
    );

    expect(secondKubo.blockAvailable).toHaveBeenCalledTimes(1);
    expect(secondKubo.writePart).toHaveBeenCalledTimes(2);
    expect(result.anchored).toBe(true);
  });

  it("surfaces a non-empty error for an empty-message HTTP error", async () => {
    const store = new InMemoryJobStore();
    const kubo = makeKubo({
      writePart: vi.fn(async () => {
        throw Object.assign(new Error(""), {
          name: "HTTPError",
          response: { status: 400, statusText: "Bad Request" },
        });
      }),
    });
    const { events } = makeEvents();
    const file = makeFile("abcd");

    await expect(
      publishDataset(
        { file, seed: "empty-msg-seed", partSizeBytes: 4 },
        makeDeps({ kubo, store }),
        events
      )
    ).rejects.toThrow("HTTP 400 Bad Request");

    const saved = await store.findByFingerprint(
      fileFingerprint(file),
      "empty-msg-seed"
    );
    expect(saved?.status).toBe("failed");
    expect(saved?.error).toBe("HTTP 400 Bad Request");
  });

  it("retries transient failures with backoff until success", async () => {
    let attempts = 0;
    const delays: number[] = [];
    const kubo = makeKubo({
      writePart: vi.fn(async () => {
        attempts += 1;
        if (attempts < 3) {
          throw Object.assign(new Error("busy"), { status: 503 });
        }
        return PART_CID;
      }),
      directoryCid: vi.fn(async () => DIRECTORY_CID),
    });
    const { events } = makeEvents();
    const result = await publishDataset(
      { file: makeFile("abcd"), seed: "retry-seed", partSizeBytes: 4 },
      makeDeps({
        kubo,
        retry: {
          random: () => 0,
          sleep: async (ms) => {
            delays.push(ms);
          },
        },
      }),
      events
    );
    expect(result.anchored).toBe(true);
    expect(attempts).toBe(3);
    expect(delays).toEqual([1_000, 2_000]);
  });

  it("does not retry validation errors", async () => {
    let attempts = 0;
    const kubo = makeKubo({
      writePart: vi.fn(async () => {
        attempts += 1;
        throw new Error("invalid upload");
      }),
    });
    const { events } = makeEvents();
    await expect(
      publishDataset(
        { file: makeFile("abcd"), seed: "no-retry", partSizeBytes: 4 },
        makeDeps({ kubo }),
        events
      )
    ).rejects.toThrow("invalid upload");
    expect(attempts).toBe(1);
  });

  it("surfaces a timeout as a visible error in finite time", async () => {
    vi.useFakeTimers();
    const kubo = makeKubo({
      writePart: vi.fn(() => new Promise<string>(() => {})),
    });
    const { events, errors } = makeEvents();
    const promise = publishDataset(
      { file: makeFile("abcd"), seed: "timeout-seed", partSizeBytes: 4 },
      makeDeps({ kubo, retry: { attempts: 1 } }),
      events
    );
    const assertion = expect(promise).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(120_000);
    await assertion;
    expect(errors.length).toBeGreaterThan(0);
  });

  it("cancels the loop and cleans the local state", async () => {
    const started = deferred();
    const store = new InMemoryJobStore();
    const kubo = makeKubo({
      writePart: vi.fn(() => {
        started.resolve();
        return new Promise<string>(() => {});
      }),
    });
    const controller = new AbortController();
    const { events } = makeEvents();
    const file = makeFile("abcdefghij");
    const promise = publishDataset(
      { file, seed: "cancel-seed", partSizeBytes: 4 },
      { kubo, cluster: makeCluster(), store, encryptor: makeEncryptor() },
      events,
      controller.signal
    );
    await started.promise;
    controller.abort();
    await expect(promise).rejects.toBeInstanceOf(CancelledError);
    expect(await store.findByFingerprint(fileFingerprint(file), "cancel-seed")).toBeNull();
    // A-53: the partial MFS directory is removed best-effort on cancel.
    expect(kubo.removeDirectory).toHaveBeenCalled();
  });
});

describe("key/IV lifecycle (T026, FR-017)", () => {
  it("keeps the key/IV until explicit confirmation, then clears them", async () => {
    const store = new InMemoryJobStore();
    const { events } = makeEvents();
    const result = await publishDataset(
      { file: makeFile("abcdefghij"), seed: "keys-seed", partSizeBytes: 4 },
      makeDeps({ store }),
      events
    );

    const pending = await store.load(result.jobId);
    expect(pending?.status).toBe("awaiting_key_confirmation");
    expect(pending?.keyBytes).toHaveLength(32);
    expect(pending?.ivBase).toHaveLength(16);

    await confirmKeysSaved(result.jobId, { store });

    const completed = await store.load(result.jobId);
    expect(completed?.status).toBe("completed");
    expect(completed?.keyBytes).toEqual([]);
    expect(completed?.ivBase).toEqual([]);
    expect(completed?.directoryCid).toBe(result.directoryCid);
  });

  it("clears everything on cancel without showing the key/IV", async () => {
    const store = new InMemoryJobStore();
    const { events } = makeEvents();
    const result = await publishDataset(
      { file: makeFile("abcdefghij"), seed: "cancel-keys", partSizeBytes: 4 },
      makeDeps({ store }),
      events
    );
    await cancelJob(result.jobId, { store });
    expect(await store.load(result.jobId)).toBeNull();
  });
});
