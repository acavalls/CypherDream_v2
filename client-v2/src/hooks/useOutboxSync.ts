import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { BrowserProvider, JsonRpcSigner } from "ethers";
import { useSession } from "@/session";
import { canonicalEvent } from "@/lib/catalog-events";
import {
  CatalogApiError,
  postCatalogEvent,
} from "@/lib/catalog-api";
import {
  getOutboxEntry,
  listOutbox,
  markConfirmed,
  markFailure,
  markRetry,
  markSignature,
  markSynced,
  type OutboxEntry,
} from "@/lib/outbox";
import { orderFromReceipt } from "@/lib/receipts";

const SYNC_INTERVAL_MS = 10_000;
const LOCK_NAME = "cypherdream-catalog-outbox";

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

let localLock: Promise<unknown> = Promise.resolve();

function withOutboxLock<T>(task: () => Promise<T>): Promise<T> {
  const manager =
    typeof navigator !== "undefined"
      ? (
          navigator as Navigator & {
            locks?: {
              request: <R>(
                name: string,
                callback: () => Promise<R>
              ) => Promise<R>;
            };
          }
        ).locks
      : undefined;
  if (manager?.request) {
    return manager.request(LOCK_NAME, task) as Promise<T>;
  }
  const result = localLock.then(task, task);
  localLock = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

async function syncConfirmed(
  entry: OutboxEntry,
  signer: JsonRpcSigner
): Promise<boolean> {
  let current = entry;
  if (!current.signature) {
    try {
      const signature = await signer.signMessage(canonicalEvent(current.event));
      const updated = markSignature(current.id, signature);
      if (updated) current = updated;
    } catch {
      markRetry(current.id, "The event signature is still pending.");
      return true;
    }
  }
  if (!current.signature) {
    markRetry(current.id, "The event signature is still pending.");
    return true;
  }
  try {
    await postCatalogEvent(current.event, current.signature);
    markSynced(current.id);
    return true;
  } catch (error) {
    if (
      error instanceof CatalogApiError &&
      error.status >= 400 &&
      error.status < 500
    ) {
      markFailure(current.id, `${error.message} (${error.status})`);
    } else {
      markRetry(current.id, describeError(error));
    }
    return true;
  }
}

async function processEntry(
  entry: OutboxEntry,
  provider: BrowserProvider,
  signer: JsonRpcSigner
): Promise<boolean> {
  if (entry.status === "confirmed") {
    return syncConfirmed(entry, signer);
  }
  if (entry.status !== "sent" || !entry.txHash) {
    return false;
  }
  try {
    const receipt = await provider.getTransactionReceipt(entry.txHash);
    if (!receipt) {
      markRetry(entry.id, "Waiting for the transaction receipt.");
      return true;
    }
    if (Number(receipt.status) !== 1) {
      markFailure(entry.id, "Transaction reverted.");
      return true;
    }
    const order = orderFromReceipt(
      receipt,
      entry.event.type,
      entry.event.datasetId
    );
    const updated = markConfirmed(entry.id, order) ?? getOutboxEntry(entry.id);
    if (updated) {
      return syncConfirmed(updated, signer);
    }
    return true;
  } catch (error) {
    markRetry(entry.id, describeError(error));
    return true;
  }
}

export async function processOutbox(
  account: string,
  provider: BrowserProvider,
  signer: JsonRpcSigner
): Promise<boolean> {
  const owner = account.toLowerCase();
  const now = Date.now();
  let changed = false;
  for (const entry of listOutbox()) {
    if (entry.event.owner.toLowerCase() !== owner) continue;
    if (entry.nextAttemptAt > now) continue;
    if (entry.status === "draft" || entry.status === "failed") continue;
    const entryChanged = await processEntry(entry, provider, signer);
    changed = changed || entryChanged;
  }
  return changed;
}

export function useOutboxSync(): void {
  const session = useSession();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (
      session.state !== "connected" ||
      !session.account ||
      !session.provider ||
      !session.signer
    ) {
      return;
    }
    const account = session.account;
    const provider = session.provider;
    const signer = session.signer;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function run() {
      if (cancelled) return;
      const changed = await withOutboxLock(() =>
        processOutbox(account, provider, signer)
      ).catch(() => false);
      if (changed && !cancelled) {
        void queryClient.invalidateQueries({
          queryKey: ["seller-datasets", account],
        });
      }
    }

    void run();
    timer = setInterval(() => {
      void run();
    }, SYNC_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [
    session.state,
    session.account,
    session.provider,
    session.signer,
    queryClient,
  ]);
}
