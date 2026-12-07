import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";

// S-04 seller collection: withdrawTransactionBalance for one buyer/deal.
// The contract re-checks both doors and the rejection guard, so the UI
// never becomes the source of truth; errors are surfaced explicitly and
// no optimistic state is invented.

export interface WithdrawSaleInput {
  id: string;
  buyer: string;
}

export interface WithdrawSaleResult {
  txHash: string;
}

export function useWithdrawSale() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  return useMutation<WithdrawSaleResult, Error, WithdrawSaleInput>({
    mutationFn: async ({ id, buyer }: WithdrawSaleInput) => {
      if (!session.canWrite || !session.signer) {
        throw new Error("Connect a wallet to collect this sale.");
      }
      assertMarketActive(paused.state);
      const contract = createSignedContract(session.signer);
      const tx = await contract.withdrawTransactionBalance(buyer, id);
      const receipt = await tx.wait();
      if (!receipt || Number(receipt.status) !== 1) {
        throw new Error("The withdrawal transaction reverted.");
      }
      return { txHash: tx.hash };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["seller-sales"] });
      void queryClient.invalidateQueries({ queryKey: ["owner-fees"] });
    },
  });
}
