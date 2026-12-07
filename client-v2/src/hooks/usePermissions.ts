import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserProvider, Contract, JsonRpcSigner, isAddress } from "ethers";
import { useSession } from "@/session";
import { usePaused, assertMarketActive } from "@/hooks/usePaused";
import { createContract, createSignedContract } from "@/lib/contract";

// Staff operations BY IDENTITY (FR-005..FR-008, P13/P24): the pending
// list is read from the contract and every mutation refreshes from the
// contract after confirmation. No local copies mutated by index: the
// legacy bug A-43 (Admin.js:94-99, 107-112) has no anchor point here.

export function usePermissions() {
  const session = useSession();
  const paused = usePaused();
  const queryClient = useQueryClient();

  const query = useQuery<string[]>({
    queryKey: ["pending-requests", session.account],
    queryFn: () => {
      const contract = createContract(session.provider as BrowserProvider);
      return contract
        .getDataOwnerRequestStatusArray()
        .then((list: string[]) => list.map((d) => String(d)));
    },
    enabled: session.state === "connected",
    staleTime: 0,
  });

  function buildMutation<TArgs extends string[]>(
    key: string,
    send: (contract: Contract, args: TArgs) => Promise<unknown>
  ) {
    return useMutation({
      mutationFn: async (args: TArgs) => {
        assertMarketActive(paused.state);
        for (const a of args) {
          if (!isAddress(a)) throw new Error(`Invalid address: ${a}`);
        }
        const contract = createSignedContract(session.signer as JsonRpcSigner);
        await send(contract, args);
      },
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ["pending-requests"] });
        void queryClient.invalidateQueries({ queryKey: ["roles"] });
      },
      mutationKey: [key],
    });
  }

  const approveRequest = buildMutation<[string]>("approveRequest", (c, [d]) =>
    c.addDataOwnerStatus(d)
  );
  const rejectRequest = buildMutation<[string]>("rejectRequest", (c, [d]) =>
    c.removeDataOwnerStatusRequest(d)
  );
  const addAdmin = buildMutation<[string]>("addAdmin", (c, [d]) => c.addAdmin(d));
  const removeAdmin = buildMutation<[string]>("removeAdmin", (c, [d]) =>
    c.removeAdmin(d)
  );
  const removeVendor = buildMutation<[string]>("removeVendor", (c, [d]) =>
    c.removeDataOwnerStatus(d)
  );
  const requestVendorRole = buildMutation<[]>("requestVendorRole", (c) =>
    c.requestDataOwnerStatus()
  );

  return {
    pendingRequests: query.data ?? [],
    loading: query.isLoading,
    error: query.error,
    approveRequest,
    rejectRequest,
    addAdmin,
    removeAdmin,
    removeVendor,
    requestVendorRole,
  };
}
