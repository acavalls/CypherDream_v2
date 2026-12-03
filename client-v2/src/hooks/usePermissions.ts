import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserProvider, Contract, JsonRpcSigner, isAddress } from "ethers";
import { useSession } from "@/session";
import { createContract, createSignedContract } from "@/lib/contract";

// Operativa de personal POR IDENTIDAD (FR-005..FR-008, P13/P24): la
// lista de pendientes se lee del contrato y cada mutación refresca
// desde el contrato tras confirmarse. Nada de copias locales mutadas
// por índice: el bug A-43 del legado (Admin.js:94-99, 107-112) no tiene
// aquí punto de anclaje.

export function usePermissions() {
  const session = useSession();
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
        for (const a of args) {
          if (!isAddress(a)) throw new Error(`Dirección inválida: ${a}`);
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
