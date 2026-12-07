import { beforeEach, describe, expect, it } from "vitest";
import { SEX_CODES } from "./catalog-metadata";
import { hashMetadata } from "./catalog-events";
import {
  OUTBOX_STORAGE_KEY,
  backoffFor,
  clearOutbox,
  createIdempotencyKey,
  discardEntry,
  enqueueDraft,
  getOutboxEntry,
  listOutbox,
  markConfirmed,
  markFailure,
  markRetry,
  markSent,
  markSignature,
  markSynced,
  resolveIndexSyncState,
  type PendingEvent,
} from "./outbox";

const METADATA = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: SEX_CODES[0],
} as const;

function pendingEvent(
  overrides: Partial<PendingEvent> = {}
): PendingEvent {
  return {
    idempotencyKey: createIdempotencyKey(),
    type: "PUBLISHED",
    datasetId: `0x${"11".repeat(32)}`,
    owner: `0x${"ab".repeat(20)}`,
    priceWei: "70000000000000000",
    active: true,
    metadata: METADATA,
    metadataHash: hashMetadata(METADATA as PendingEvent["metadata"]),
    ...overrides,
  };
}

beforeEach(() => {
  clearOutbox();
});

describe("outbox lifecycle", () => {
  it("enqueues a draft with placeholder on-chain order", () => {
    const event = pendingEvent();
    const entry = enqueueDraft(event, 1_000);
    expect(entry.status).toBe("draft");
    expect(entry.attempts).toBe(0);
    expect(entry.nextAttemptAt).toBe(1_000);
    expect(entry.event.txHash).toBe("");
    expect(entry.event.blockNumber).toBe(0);

    const stored = listOutbox();
    expect(stored).toHaveLength(1);
    expect(stored[0].idempotencyKey).toBe(event.idempotencyKey);
  });

  it("marks an entry as sent with its transaction hash", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    const sent = markSent(entry.id, `0x${"22".repeat(32)}`, 2_000);
    expect(sent?.status).toBe("sent");
    expect(sent?.txHash).toBe(`0x${"22".repeat(32)}`);
    expect(sent?.event.txHash).toBe(`0x${"22".repeat(32)}`);
    expect(sent?.nextAttemptAt).toBe(2_000);
  });

  it("marks an entry as confirmed with receipt order and signature", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    const order = {
      txHash: `0x${"22".repeat(32)}`,
      blockNumber: 42,
      transactionIndex: 3,
      logIndex: 7,
    };
    const confirmed = markConfirmed(entry.id, order, "0xsig", 3_000);
    expect(confirmed?.status).toBe("confirmed");
    expect(confirmed?.signature).toBe("0xsig");
    expect(confirmed?.event.blockNumber).toBe(42);
    expect(confirmed?.event.transactionIndex).toBe(3);
    expect(confirmed?.event.logIndex).toBe(7);
    expect(confirmed?.event.txHash).toBe(order.txHash);
  });

  it("stores a late signature without changing the status", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    markConfirmed(
      entry.id,
      {
        txHash: `0x${"22".repeat(32)}`,
        blockNumber: 1,
        transactionIndex: 0,
        logIndex: 1,
      },
      undefined,
      2_000
    );
    const signed = markSignature(entry.id, "0xlate");
    expect(signed?.signature).toBe("0xlate");
    expect(signed?.status).toBe("confirmed");
  });

  it("removes the entry when synced", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    markSynced(entry.id);
    expect(getOutboxEntry(entry.id)).toBeUndefined();
    expect(listOutbox()).toHaveLength(0);
  });

  it("marks a definitive failure", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    const failed = markFailure(entry.id, "invalid signature", 5_000);
    expect(failed?.status).toBe("failed");
    expect(failed?.attempts).toBe(1);
    expect(failed?.lastError).toBe("invalid signature");
    expect(failed?.nextAttemptAt).toBe(5_000);
  });

  it("schedules a retry with exponential backoff", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    const retry = markRetry(entry.id, "service unavailable", 10_000);
    expect(retry?.attempts).toBe(1);
    expect(retry?.nextAttemptAt).toBe(10_000 + 5_000);
    expect(retry?.lastError).toBe("service unavailable");
  });
});

describe("discarding drafts and index state (A-51/A-52)", () => {
  it("discardEntry removes an entry that never reached the chain", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    expect(listOutbox()).toHaveLength(1);
    discardEntry(entry.id);
    expect(listOutbox()).toHaveLength(0);
  });

  it("distinguishes synced, not-indexed and unknown (index down)", () => {
    expect(resolveIndexSyncState(undefined, true)).toBe("synced");
    expect(resolveIndexSyncState(undefined, false)).toBe("not-indexed");
    expect(resolveIndexSyncState(undefined, false, true)).toBe("pending");
    const entry = enqueueDraft(pendingEvent(), 1_000);
    expect(resolveIndexSyncState(entry, false)).toBe("not-sent");
  });
});

describe("backoffFor", () => {
  it("follows the 5s, 15s, 60s and 5min schedule", () => {
    expect(backoffFor(1)).toBe(5_000);
    expect(backoffFor(2)).toBe(15_000);
    expect(backoffFor(3)).toBe(60_000);
    expect(backoffFor(4)).toBe(300_000);
    expect(backoffFor(9)).toBe(300_000);
  });
});

describe("storage resilience", () => {
  it("ignores corrupt storage content", () => {
    localStorage.setItem(OUTBOX_STORAGE_KEY, "not-json");
    expect(listOutbox()).toEqual([]);
  });

  it("accepts the legacy bare-array format", () => {
    const entry = enqueueDraft(pendingEvent(), 1_000);
    localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify([entry]));
    expect(listOutbox()).toHaveLength(1);
  });

  it("generates a UUID-shaped idempotency key", () => {
    expect(createIdempotencyKey()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
  });
});
