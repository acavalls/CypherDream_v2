import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BrowserProvider } from "ethers";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createContract, createSignedContract } from "@/lib/contract";

// S-04 owner fees (A-44): getFees() returns ONLY the accumulated
// commissions; getBalance() keeps returning the TOTAL contract balance
// (open custody included), so the two are shown side by side. The
// ownerWithdrawal transfer is a single piece and is idempotent (a second
// call transfers 0 without reverting).

export interface OwnerFeesSnapshot {
  feesWei: bigint;
  balanceWei: bigint;
}

export interface OwnerFeesResult {
  txHash: string;
}

export function useOwnerFees() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  const query = useQuery<OwnerFeesSnapshot>({
    queryKey: ["owner-fees", session.account],
    enabled: session.state === "connected" && !!session.provider,
    queryFn: async () => {
      const contract = createContract(session.provider as BrowserProvider);
      const [fees, balance] = await Promise.all([
        contract.getFees(),
        contract.getBalance(),
      ]);
      return { feesWei: BigInt(fees), balanceWei: BigInt(balance) };
    },
    staleTime: 5_000,
  });

  const withdraw = useMutation<OwnerFeesResult, Error, void>({
    mutationFn: async () => {
      if (!session.canWrite || !session.signer) {
        throw new Error("Connect the owner wallet to withdraw fees.");
      }
      assertMarketActive(paused.state);
      const contract = createSignedContract(session.signer);
      const tx = await contract.ownerWithdrawal();
      const receipt = await tx.wait();
      if (!receipt || Number(receipt.status) !== 1) {
        throw new Error("The fees withdrawal transaction reverted.");
      }
      return { txHash: tx.hash };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["owner-fees"] });
    },
  });

  return {
    feesWei: query.data?.feesWei ?? 0n,
    balanceWei: query.data?.balanceWei ?? 0n,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    withdraw,
  };
}
