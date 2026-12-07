import type { CatalogEvent } from "./catalog-events";

export const OUTBOX_STORAGE_KEY = "cypherdream.catalog.outbox.v1";
const OUTBOX_VERSION = 1;

const BACKOFF_MS = [5_000, 15_000, 60_000, 300_000];

export type OutboxStatus = "draft" | "sent" | "confirmed" | "failed";

export interface OrderFields {
  txHash: string;
  blockNumber: number;
  transactionIndex: number;
  logIndex: number;
}

export type PendingEvent = Omit<
  CatalogEvent,
  "txHash" | "blockNumber" | "transactionIndex" | "logIndex"
>;

export interface OutboxEntry {
  id: string;
  idempotencyKey: string;
  status: OutboxStatus;
  event: CatalogEvent;
  signature?: string;
  txHash?: string;
  blockNumber?: number;
  transactionIndex?: number;
  logIndex?: number;
  attempts: number;
  nextAttemptAt: number;
  lastError?: string;
}

interface StoredOutbox {
  version: number;
  entries: OutboxEntry[];
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readEntries(): OutboxEntry[] {
  const storage = getStorage();
  if (!storage) return [];
  const raw = storage.getItem(OUTBOX_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as OutboxEntry[];
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      Array.isArray((parsed as StoredOutbox).entries)
    ) {
      return (parsed as StoredOutbox).entries;
    }
    return [];
  } catch {
    return [];
  }
}

function writeEntries(entries: OutboxEntry[]): void {
  const storage = getStorage();
  if (!storage) return;
  const payload: StoredOutbox = { version: OUTBOX_VERSION, entries };
  storage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(payload));
}

export function createIdempotencyKey(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createEntryId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function listOutbox(): OutboxEntry[] {
  return readEntries();
}

export function getOutboxEntry(id: string): OutboxEntry | undefined {
  return readEntries().find((entry) => entry.id === id);
}

export function clearOutbox(): void {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(OUTBOX_STORAGE_KEY);
}

export function enqueueDraft(
  event: PendingEvent,
  now: number = Date.now()
): OutboxEntry {
  const entry: OutboxEntry = {
    id: createEntryId(),
    idempotencyKey: event.idempotencyKey,
    status: "draft",
    event: {
      ...event,
      txHash: "",
      blockNumber: 0,
      transactionIndex: 0,
      logIndex: 0,
    },
    attempts: 0,
    nextAttemptAt: now,
  };
  const entries = readEntries();
  entries.push(entry);
  writeEntries(entries);
  return entry;
}

function updateEntry(
  id: string,
  change: (entry: OutboxEntry) => OutboxEntry
): OutboxEntry | undefined {
  const entries = readEntries();
  const index = entries.findIndex((entry) => entry.id === id);
  if (index === -1) return undefined;
  const updated = change(entries[index]);
  entries[index] = updated;
  writeEntries(entries);
  return updated;
}

export function markSent(
  id: string,
  txHash: string,
  now: number = Date.now()
): OutboxEntry | undefined {
  return updateEntry(id, (entry) => ({
    ...entry,
    status: "sent",
    txHash,
    event: { ...entry.event, txHash },
    nextAttemptAt: now,
    lastError: undefined,
  }));
}

export function markConfirmed(
  id: string,
  order: OrderFields,
  signature?: string,
  now: number = Date.now()
): OutboxEntry | undefined {
  return updateEntry(id, (entry) => ({
    ...entry,
    status: "confirmed",
    txHash: order.txHash,
    blockNumber: order.blockNumber,
    transactionIndex: order.transactionIndex,
    logIndex: order.logIndex,
    signature: signature ?? entry.signature,
    event: {
      ...entry.event,
      txHash: order.txHash,
      blockNumber: order.blockNumber,
      transactionIndex: order.transactionIndex,
      logIndex: order.logIndex,
    },
    nextAttemptAt: now,
    lastError: undefined,
  }));
}

export function markSignature(
  id: string,
  signature: string
): OutboxEntry | undefined {
  return updateEntry(id, (entry) => ({
    ...entry,
    signature,
    lastError: undefined,
  }));
}

export function markSynced(id: string): void {
  const entries = readEntries().filter((entry) => entry.id !== id);
  writeEntries(entries);
}

// A-51: drop an entry that never reached the chain (the wallet rejected it or
// the gas estimate reverted). It must not stay attached to the dataset as a
// permanent "Failed" badge.
export function discardEntry(id: string): void {
  markSynced(id);
}

export function markFailure(
  id: string,
  message: string,
  now: number = Date.now()
): OutboxEntry | undefined {
  return updateEntry(id, (entry) => ({
    ...entry,
    status: "failed",
    attempts: entry.attempts + 1,
    lastError: message,
    nextAttemptAt: now,
  }));
}

export function markRetry(
  id: string,
  message: string,
  now: number = Date.now()
): OutboxEntry | undefined {
  return updateEntry(id, (entry) => {
    const attempts = entry.attempts + 1;
    return {
      ...entry,
      attempts,
      lastError: message,
      nextAttemptAt: now + backoffFor(attempts),
    };
  });
}

export function backoffFor(attempts: number): number {
  const index = Math.min(Math.max(attempts, 1) - 1, BACKOFF_MS.length - 1);
  return BACKOFF_MS[index];
}

export type IndexSyncState =
  | "synced"
  | "pending"
  | "needs-signature"
  | "failed"
  | "not-sent"
  | "not-indexed";

export function indexSyncState(
  entry: OutboxEntry | undefined
): IndexSyncState | null {
  if (!entry) return null;
  if (entry.status === "failed") return "failed";
  if (entry.status === "draft") return "not-sent";
  if (entry.status === "sent") return "pending";
  return entry.signature ? "pending" : "needs-signature";
}

// A-52: a dataset with no outbox entry and no index row will never be indexed
// by this client (it was registered outside the flow, or its outbox was
// cleared). That is a distinct state from a real pending sync. If the index is
// simply unavailable we keep "pending" (the truth is unknown until it answers).
export function resolveIndexSyncState(
  entry: OutboxEntry | undefined,
  indexed: boolean,
  indexUnavailable = false
): IndexSyncState {
  const state = indexSyncState(entry);
  if (state) return state;
  if (indexed) return "synced";
  return indexUnavailable ? "pending" : "not-indexed";
}
