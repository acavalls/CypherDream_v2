// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  InMemoryJobStore,
  fileFingerprint,
  type DatasetJob,
} from "./job-store";

function makeJob(overrides: Partial<DatasetJob> = {}): DatasetJob {
  return {
    id: "job-1",
    fileFingerprint: { name: "a.txt", size: 5, lastModified: 123 },
    seed: "seed-1",
    keyBytes: Array.from({ length: 32 }, (_, index) => index),
    ivBase: Array.from({ length: 16 }, (_, index) => index),
    partSizeBytes: 4,
    partCount: 2,
    plaintextBytes: 5,
    parts: {
      "0": {
        index: 0,
        status: "anchored",
        cid: "cid-0",
        plaintextBytes: 4,
        ciphertextBytes: 20,
      },
      "1": {
        index: 1,
        status: "pending",
        cid: null,
        plaintextBytes: 1,
        ciphertextBytes: 0,
      },
    },
    directoryCid: null,
    anchored: false,
    status: "encrypting",
    error: null,
    attempts: 0,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe("InMemoryJobStore (FR-016/FR-017)", () => {
  it("saves and loads jobs", async () => {
    const store = new InMemoryJobStore();
    const job = makeJob();
    await store.save(job);
    expect(await store.load("job-1")).toEqual(job);
    expect(await store.load("missing")).toBeNull();
  });

  it("finds a job by fingerprint and seed", async () => {
    const store = new InMemoryJobStore();
    await store.save(makeJob());
    const fingerprint = { name: "a.txt", size: 5, lastModified: 123 };
    expect(await store.findByFingerprint(fingerprint, "seed-1")).toMatchObject({
      id: "job-1",
    });
    expect(await store.findByFingerprint(fingerprint, "other-seed")).toBeNull();
    expect(
      await store.findByFingerprint(
        { name: "a.txt", size: 6, lastModified: 123 },
        "seed-1"
      )
    ).toBeNull();
  });

  it("deletes jobs", async () => {
    const store = new InMemoryJobStore();
    await store.save(makeJob());
    await store.delete("job-1");
    expect(await store.load("job-1")).toBeNull();
  });

  it("clears the sensitive key and IV", async () => {
    const store = new InMemoryJobStore();
    await store.save(makeJob());
    await store.clearSensitive("job-1");
    const job = await store.load("job-1");
    expect(job?.keyBytes).toEqual([]);
    expect(job?.ivBase).toEqual([]);
  });

  it("stores only metadata, never file content", async () => {
    const store = new InMemoryJobStore();
    const job = {
      ...makeJob(),
      content: "PLAINTEXT_SHOULD_NOT_PERSIST",
    } as DatasetJob & { content: string };
    await store.save(job);
    const stored = await store.load("job-1");
    expect(JSON.stringify(stored)).not.toContain(
      "PLAINTEXT_SHOULD_NOT_PERSIST"
    );
    expect(stored).not.toHaveProperty("content");
  });

  it("propagates quota errors instead of swallowing them", async () => {
    const store = new InMemoryJobStore({ quotaBytes: 10 });
    await expect(store.save(makeJob())).rejects.toMatchObject({
      name: "QuotaExceededError",
    });
  });
});

describe("fileFingerprint", () => {
  it("extracts name, size and lastModified from a File", () => {
    const file = new File(["abc"], "x.txt", { lastModified: 99 });
    expect(fileFingerprint(file)).toEqual({
      name: "x.txt",
      size: 3,
      lastModified: 99,
    });
  });
});
