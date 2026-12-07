import { useQuery } from "@tanstack/react-query";
import type { BrowserProvider } from "ethers";
import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { fetchIndexedDataset } from "@/lib/catalog-api";
import {
  validateMetadata,
  type DatasetMetadata,
} from "@/lib/catalog-metadata";
import {
  listOutbox,
  resolveIndexSyncState,
  type IndexSyncState,
} from "@/lib/outbox";

export interface SellerDataset {
  id: string;
  owner: string;
  priceWei: string;
  active: boolean;
  metadata: DatasetMetadata | null;
  indexed: boolean;
  indexState: IndexSyncState;
  outboxId?: string;
  indexError?: string;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

export function useSellerDatasets(account: string | null) {
  const session = useSession();

  const query = useQuery<SellerDataset[]>({
    queryKey: ["seller-datasets", account],
    enabled:
      session.state === "connected" &&
      !!account &&
      !!session.provider,
    queryFn: async () => {
      const contract = createContract(session.provider as BrowserProvider);
      const history: string[] = (await contract.getOwnerDatasetsHistory(
        account as string
      )).map((id: string) => String(id));
      const entries = listOutbox().filter(
        (entry) =>
          entry.event.owner.toLowerCase() === (account as string).toLowerCase()
      );

      return Promise.all(
        history.map(async (id) => {
          const [activeRaw, info, ownerRaw] = await Promise.all([
            contract.isDatasetActive(id),
            contract.getDatasetInfo(id),
            contract.getDatasetOwner(id),
          ]);
          const active = Boolean(activeRaw);
          const priceWei = String(info[0]);
          const owner = String(ownerRaw);
          const entry = [...entries]
            .reverse()
            .find(
              (candidate) =>
                candidate.event.datasetId.toLowerCase() === id.toLowerCase()
            );

          let metadata: DatasetMetadata | null = null;
          let indexed = false;
          let indexError: string | undefined;
          try {
            const indexedDataset = await fetchIndexedDataset(id);
            if (indexedDataset) {
              indexed = indexedDataset.active === active;
              if (validateMetadata(indexedDataset.metadata).length === 0) {
                metadata =
                  indexedDataset.metadata as unknown as DatasetMetadata;
              }
            }
          } catch (error) {
            indexError = errorMessage(error);
          }

          return {
            id: id.toLowerCase(),
            owner,
            priceWei,
            active,
            metadata,
            indexed,
            indexState: resolveIndexSyncState(
              entry,
              indexed,
              indexError !== undefined
            ),
            outboxId: entry?.id,
            indexError,
          } satisfies SellerDataset;
        })
      );
    },
    staleTime: 5_000,
  });

  const datasets = query.data ?? [];
  return {
    datasets,
    active: datasets.filter((dataset) => dataset.active),
    retired: datasets.filter((dataset) => !dataset.active),
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
