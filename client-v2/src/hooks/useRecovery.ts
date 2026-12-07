import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/session";
import { useChainClock } from "@/hooks/useChainClock";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";
import { errorMessage } from "@/hooks/useDeliverKeys";
import { isEmptyCheckpoint, isExpired } from "@/lib/time";

// S-05 buyer recovery (FR-007/FR-009/FR-010; c06 RN-34/RN-35).
//
// recoverTransactionBalance returns the whole custody and undoes the
// purchase. It is only possible before a delivery and once the inclusive
// deadline has passed. The frontier is not reimplemented here: it reuses
// the chain clock and the shared isExpired primitive (S-08). The
// contract remains the last line of defence and enforces "buyer only".

export interface RecoveryInput {
  id: string;
  owner: string;
  checkpoint: bigint;
  delivered: boolean;
}

export interface RecoveryResult {
  txHash: string;
}

export function useRecovery() {
  const session = useSession();
  const clock = useChainClock();
  const paused = usePaused();
  const queryClient = useQueryClient();

  return useMutation<RecoveryResult, Error, RecoveryInput>({
    mutationFn: async ({ id, owner, checkpoint, delivered }: RecoveryInput) => {
      if (!session.canWrite || !session.signer) {
        throw new Error("Connect a wallet to recover the funds.");
      }
      assertMarketActive(paused.state);
      if (delivered) {
        throw new Error(
          "This dataset was delivered; the funds cannot be recovered."
        );
      }
      if (isEmptyCheckpoint(checkpoint)) {
        throw new Error("There is no custody to recover for this purchase.");
      }
      if (clock.now === undefined || clock.period === undefined) {
        throw new Error("The chain clock is not ready yet.");
      }
      if (!isExpired(checkpoint, clock.now, clock.period)) {
        throw new Error("The recovery period has not ended yet.");
      }

      try {
        const contract = createSignedContract(session.signer);
        const tx = await contract.recoverTransactionBalance(owner, id);
        const receipt = await tx.wait();
        if (!receipt || Number(receipt.status) !== 1) {
          throw new Error("The recovery transaction reverted.");
        }
        return { txHash: tx.hash };
      } catch (caught) {
        throw new Error(errorMessage(caught));
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["buyer-datasets"] });
      void queryClient.invalidateQueries({ queryKey: ["seller-sales"] });
      void queryClient.invalidateQueries({ queryKey: ["owner-fees"] });
    },
  });
}
