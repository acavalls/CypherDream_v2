import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/session";
import { createSignedContract } from "@/lib/contract";

// S-09 (P11, FR-009; research R7): owner-only emergency controls. The UI
// only renders them for the contract owner (identity, not admin role), but
// the contract is the last line of defence (`onlyOwner`).

export interface EmergencyResult {
  txHash: string;
}

export function useEmergency() {
  const session = useSession();
  const queryClient = useQueryClient();

  function requireOwnerWallet(action: "pause" | "unpause"): void {
    if (!session.canWrite || !session.signer) {
      throw new Error(`Connect the owner wallet to ${action} the market.`);
    }
  }

  function refresh(): void {
    void queryClient.invalidateQueries({ queryKey: ["paused"] });
  }

  const pause = useMutation<EmergencyResult, Error, void>({
    mutationFn: async () => {
      requireOwnerWallet("pause");
      const contract = createSignedContract(session.signer!);
      const tx = await contract.pause();
      const receipt = await tx.wait();
      if (!receipt || Number(receipt.status) !== 1) {
        throw new Error("The pause transaction reverted.");
      }
      return { txHash: tx.hash };
    },
    onSuccess: refresh,
  });

  const unpause = useMutation<EmergencyResult, Error, void>({
    mutationFn: async () => {
      requireOwnerWallet("unpause");
      const contract = createSignedContract(session.signer!);
      const tx = await contract.unpause();
      const receipt = await tx.wait();
      if (!receipt || Number(receipt.status) !== 1) {
        throw new Error("The unpause transaction reverted.");
      }
      return { txHash: tx.hash };
    },
    onSuccess: refresh,
  });

  return { pause, unpause };
}
