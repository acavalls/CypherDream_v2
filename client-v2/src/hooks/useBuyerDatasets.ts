import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/session";
import { createContract } from "@/lib/contract";

// S-03 buyer view: the datasets this account has purchased. Delivery,
// rejection and recovery actions belong to S-05; here we only show the
// purchased dataset, its price and the recovery countdown checkpoint
// (RN-18/RN-19).

export interface BuyerDataset {
  id: string;
  owner: string;
  priceWei: string;
  active: boolean;
  checkpoint: bigint;
  delivered: boolean;
  authorized: boolean;
}

export function useBuyerDatasets(account: string | null) {
  const session = useSession();

  const query = useQuery<BuyerDataset[]>({
    queryKey: ["buyer-datasets", account],
    enabled:
      session.state === "connected" && !!account && !!session.provider,
    queryFn: async () => {
      const contract = createContract(session.provider!);
      const ids: string[] = (await contract.getBuyerDatasetsList(account)).map(
        (id: string) => String(id)
      );
      return Promise.all(
        ids.map(async (id) => {
          const owner = String(await contract.getDatasetOwner(id));
          const [price, active, checkpoint, delivered, authorized] =
            await Promise.all([
              contract.getDatasetPrice(id),
              contract.isDatasetActive(id),
              contract.getWithdrawalCheckpointStartBuyer(id, account, owner),
              contract.getPasswordUploadStatus(account, id),
              contract.getWithdrawalStatus(account, id),
            ]);
          return {
            id: id.toLowerCase(),
            owner,
            priceWei: String(price),
            active: Boolean(active),
            checkpoint: BigInt(checkpoint),
            delivered: Boolean(delivered),
            authorized: Boolean(authorized),
          } satisfies BuyerDataset;
        })
      );
    },
    staleTime: 5_000,
  });

  return {
    datasets: query.data ?? [],
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
