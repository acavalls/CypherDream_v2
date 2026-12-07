import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Contract, JsonRpcSigner, TransactionResponse } from "ethers";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";
import { normalizeDatasetId } from "@/lib/identifier";
import { parseEthToWei } from "@/lib/price";
import {
  hashMetadata,
  validateMetadata,
  type DatasetMetadata,
} from "@/lib/catalog-metadata";
import type { CatalogEventType } from "@/lib/catalog-events";
import {
  createIdempotencyKey,
  discardEntry,
  enqueueDraft,
  markConfirmed,
  markFailure,
  markSent,
  type PendingEvent,
} from "@/lib/outbox";
import { orderFromReceipt } from "@/lib/receipts";
import { processOutbox } from "@/hooks/useOutboxSync";

export interface PublishInput {
  id: string;
  price: string;
  metadata: DatasetMetadata;
}

export interface UpdatePriceInput {
  id: string;
  price: string;
}

export interface RemoveInput {
  id: string;
}

interface SignedResult {
  entryId: string;
  txHash: string;
}

function errorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const short = (error as { shortMessage?: unknown }).shortMessage;
    if (typeof short === "string" && short.length > 0) return short;
  }
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

export function useCatalogMutations() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  function requireSigner(): JsonRpcSigner {
    if (!session.canWrite || !session.signer || !session.account) {
      throw new Error("Connect a wallet to operate on the catalog.");
    }
    assertMarketActive(paused.state);
    return session.signer;
  }

  function invalidate() {
    void queryClient.invalidateQueries({
      queryKey: ["seller-datasets", session.account],
    });
    void queryClient.invalidateQueries({ queryKey: ["roles"] });
  }

  async function execute(
    eventType: CatalogEventType,
    pending: PendingEvent,
    send: (contract: Contract) => Promise<TransactionResponse>
  ): Promise<SignedResult> {
    const signer = requireSigner();
    const contract = createSignedContract(signer);
    const entry = enqueueDraft(pending);
    let tx: TransactionResponse | undefined;
    try {
      tx = await send(contract);
      markSent(entry.id, tx.hash);
      const receipt = await tx.wait();
      if (!receipt) {
        throw new Error("Transaction was not mined.");
      }
      if (Number(receipt.status) !== 1) {
        throw new Error("Transaction reverted.");
      }
      const order = orderFromReceipt(
        receipt,
        eventType,
        pending.datasetId
      );
      markConfirmed(entry.id, order);
      invalidate();
      if (session.provider && session.signer && session.account) {
        void processOutbox(
          session.account,
          session.provider,
          session.signer
        ).then(
          () => invalidate(),
          () => {}
        );
      }
      return { entryId: entry.id, txHash: tx.hash };
    } catch (error) {
      if (tx) {
        // The transaction was broadcast and then failed/reverted on-chain:
        // keep it visible as a real failure.
        markFailure(entry.id, errorMessage(error));
      } else {
        // A-51: the transaction never left the wallet (rejected or the gas
        // estimate reverted). Drop the draft so it never sticks to the
        // dataset as a permanent "Failed" badge.
        discardEntry(entry.id);
      }
      throw error;
    }
  }

  function basePending(
    type: CatalogEventType,
    datasetId: string,
    priceWei: string,
    metadata: DatasetMetadata | null
  ): PendingEvent {
    return {
      idempotencyKey: createIdempotencyKey(),
      type,
      datasetId,
      owner: (session.account as string).toLowerCase(),
      priceWei,
      active: type !== "REMOVED",
      metadata,
      metadataHash: hashMetadata(metadata),
    };
  }

  const publish = useMutation<SignedResult, Error, PublishInput>({
    mutationFn: ({ id, price, metadata }) => {
      requireSigner();
      const datasetId = normalizeDatasetId(id);
      const priceWei = parseEthToWei(price);
      const metadataErrors = validateMetadata(metadata);
      if (metadataErrors.length > 0) {
        throw new Error(metadataErrors[0]);
      }
      const pending = basePending(
        "PUBLISHED",
        datasetId,
        priceWei.toString(),
        metadata
      );
      return execute("PUBLISHED", pending, (contract) =>
        contract.registerDataset(datasetId, priceWei)
      );
    },
  });

  const republish = useMutation<SignedResult, Error, PublishInput>({
    mutationFn: ({ id, price, metadata }) => {
      requireSigner();
      const datasetId = normalizeDatasetId(id);
      const priceWei = parseEthToWei(price);
      const metadataErrors = validateMetadata(metadata);
      if (metadataErrors.length > 0) {
        throw new Error(metadataErrors[0]);
      }
      const pending = basePending(
        "REACTIVATED",
        datasetId,
        priceWei.toString(),
        metadata
      );
      return execute("REACTIVATED", pending, (contract) =>
        contract.registerDataset(datasetId, priceWei)
      );
    },
  });

  const updatePrice = useMutation<SignedResult, Error, UpdatePriceInput>({
    mutationFn: ({ id, price }) => {
      requireSigner();
      const datasetId = normalizeDatasetId(id);
      const priceWei = parseEthToWei(price);
      const pending = basePending(
        "PRICE_UPDATED",
        datasetId,
        priceWei.toString(),
        null
      );
      return execute("PRICE_UPDATED", pending, (contract) =>
        contract.updateDatasetPrice(datasetId, priceWei)
      );
    },
  });

  const remove = useMutation<SignedResult, Error, RemoveInput>({
    mutationFn: ({ id }) => {
      requireSigner();
      const datasetId = normalizeDatasetId(id);
      const pending = basePending("REMOVED", datasetId, "0", null);
      return execute("REMOVED", pending, (contract) =>
        contract.removeDataset(datasetId)
      );
    },
  });

  return { publish, republish, updatePrice, remove };
}
