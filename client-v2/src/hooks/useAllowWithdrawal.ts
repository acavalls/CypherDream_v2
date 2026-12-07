import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";
import { errorMessage } from "@/hooks/useDeliverKeys";

// S-05 buyer authorization (FR-006; c04 RN-27/A-46).
//
// allowWithdrawal is irreversible and idempotent: the UI only offers it
// after the delivery, but the contract re-checks it and a repeated call
// simply succeeds. No optimistic state is invented.

export interface AllowWithdrawalInput {
  id: string;
  delivered: boolean;
}

export interface AllowWithdrawalResult {
  txHash: string;
}

export function useAllowWithdrawal() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  return useMutation<AllowWithdrawalResult, Error, AllowWithdrawalInput>({
    mutationFn: async ({ id, delivered }: AllowWithdrawalInput) => {
      if (!session.canWrite || !session.signer) {
        throw new Error("Connect a wallet to authorize the payment.");
      }
      assertMarketActive(paused.state);
      if (!delivered) {
        throw new Error(
          "The seller has not delivered the keys yet; authorization is not available."
        );
      }
      try {
        const contract = createSignedContract(session.signer);
        const tx = await contract.allowWithdrawal(id);
        const receipt = await tx.wait();
        if (!receipt || Number(receipt.status) !== 1) {
          throw new Error("The authorization transaction reverted.");
        }
        return { txHash: tx.hash };
      } catch (caught) {
        throw new Error(errorMessage(caught));
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["buyer-datasets"] });
      void queryClient.invalidateQueries({ queryKey: ["seller-sales"] });
    },
  });
}
