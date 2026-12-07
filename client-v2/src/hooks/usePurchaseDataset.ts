import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";
import type { IndexedDataset } from "@/lib/catalog-api";
import {
  checkDatasetConsistency,
  recoverPublicKeyFromTransaction,
  type ChainDatasetState,
} from "@/lib/purchase";

// S-03 purchase mutation (A-04 and A-02/P4).
//
// A-04: the buyer can only pay the registered owner with the integer wei
// price; the index must agree with the chain before signing.
// A-02/P4: after the purchase, register the buyer's public key recovered
// from the purchase transaction signature when it is not registered yet.
// A rejection of that second signature does NOT invalidate the purchase.

export interface PurchaseInput {
  id: string;
  index: IndexedDataset | null;
  chain: ChainDatasetState;
}

export interface PurchaseResult {
  txHash: string;
  publicKeyRegistered: boolean;
  publicKeyError?: string;
}

function errorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const short = (error as { shortMessage?: unknown }).shortMessage;
    if (typeof short === "string" && short.length > 0) return short;
    const reason = (error as { reason?: unknown }).reason;
    if (typeof reason === "string" && reason.length > 0) return reason;
  }
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

export function usePurchaseDataset() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  return useMutation<PurchaseResult, Error, PurchaseInput>({
    mutationFn: async ({ id, index, chain }: PurchaseInput) => {
      if (
        !session.canWrite ||
        !session.signer ||
        !session.account ||
        !session.provider
      ) {
        throw new Error("Connect a wallet to buy this dataset.");
      }
      assertMarketActive(paused.state);
      if (session.account.toLowerCase() === chain.owner.toLowerCase()) {
        throw new Error("You already own this dataset.");
      }

      const consistency = checkDatasetConsistency(index, chain);
      if (!consistency.ok) {
        throw new Error(consistency.reason);
      }

      const contract = createSignedContract(session.signer);
      const tx = await contract.purchaseDataset(id, chain.owner, {
        value: consistency.valueWei,
      });
      const receipt = await tx.wait();
      if (!receipt || Number(receipt.status) !== 1) {
        throw new Error("The purchase transaction reverted.");
      }

      let publicKeyRegistered = false;
      let publicKeyError: string | undefined;
      try {
        const existing = String(await contract.getPublicKey(session.account));
        if (!existing) {
          const publicKey = await recoverPublicKeyFromTransaction(
            session.provider,
            tx.hash
          );
          const registerTx = await contract.registerPublicKey(
            chain.owner,
            id,
            publicKey
          );
          const registerReceipt = await registerTx.wait();
          if (!registerReceipt || Number(registerReceipt.status) !== 1) {
            throw new Error("The public key registration reverted.");
          }
          publicKeyRegistered = true;
        }
      } catch (error) {
        publicKeyError = errorMessage(error);
      }

      void queryClient.invalidateQueries({ queryKey: ["dataset-index", id] });
      void queryClient.invalidateQueries({ queryKey: ["dataset-chain", id] });
      void queryClient.invalidateQueries({
        queryKey: ["buyer-datasets", session.account],
      });

      return { txHash: tx.hash, publicKeyRegistered, publicKeyError };
    },
  });
}

export { errorMessage as purchaseErrorMessage };
