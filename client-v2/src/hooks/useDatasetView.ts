import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { fetchIndexedDataset, type IndexedDataset } from "@/lib/catalog-api";
import { normalizeDatasetId } from "@/lib/identifier";
import {
  checkDatasetConsistency,
  type ChainDatasetState,
  type DatasetConsistency,
} from "@/lib/purchase";

// S-03 dataset view: the index provides metadata and price; the chain is the
// source of truth for owner, price and availability (A-04). When both are
// present the hook exposes whether they agree before the buyer can sign.

export interface DatasetView {
  id: string | null;
  idError: string | null;
  index: IndexedDataset | null;
  chain: ChainDatasetState | null;
  consistency: DatasetConsistency | null;
  indexLoading: boolean;
  chainLoading: boolean;
  error: unknown;
  refetch: () => void;
}

function message(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

export function useDatasetView(rawId: string): DatasetView {
  const session = useSession();
  const [id, setId] = useState<string | null>(null);
  const [idError, setIdError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setId(normalizeDatasetId(rawId));
      setIdError(null);
    } catch (error) {
      setId(null);
      setIdError(message(error));
    }
  }, [rawId]);

  const indexQuery = useQuery<IndexedDataset | null>({
    queryKey: ["dataset-index", id],
    enabled: !!id,
    queryFn: () => fetchIndexedDataset(id as string),
    staleTime: 5_000,
  });

  const chainQuery = useQuery<ChainDatasetState>({
    queryKey: ["dataset-chain", id],
    enabled: !!id && !!session.provider,
    queryFn: async () => {
      const contract = createContract(session.provider!);
      const [owner, price, active] = await Promise.all([
        contract.getDatasetOwner(id),
        contract.getDatasetPrice(id),
        contract.isDatasetActive(id),
      ]);
      return {
        owner: String(owner),
        priceWei: BigInt(price),
        active: Boolean(active),
      };
    },
    staleTime: 5_000,
  });

  const chain = chainQuery.data ?? null;
  const consistency = chain
    ? checkDatasetConsistency(indexQuery.data ?? null, chain)
    : null;

  return {
    id,
    idError,
    index: indexQuery.data ?? null,
    chain,
    consistency,
    indexLoading: indexQuery.isLoading,
    chainLoading: chainQuery.isLoading,
    error: indexQuery.error ?? chainQuery.error,
    refetch: () => {
      void indexQuery.refetch();
      void chainQuery.refetch();
    },
  };
}
