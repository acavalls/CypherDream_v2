import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { createReadOnlyContract } from "@/lib/read-provider";

// S-09 (P11, FR-008; research R5): single source of truth for the
// emergency pause. The state is read with TanStack Query through the
// public read-only provider (so it also works without a wallet) and is
// shared with every mutation surface via a context. Outside a
// `PauseProvider` the default is "active", which keeps isolated unit
// tests (components/hooks rendered on their own) unaffected.

export type PauseState = "unknown" | "active" | "paused";

export interface PauseSnapshot {
  state: PauseState;
  paused: boolean | undefined;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

interface PauseReading {
  paused: boolean;
}

export function usePausedQuery() {
  return useQuery<PauseReading>({
    queryKey: ["paused"],
    queryFn: async () => {
      const contract = createReadOnlyContract();
      return { paused: Boolean(await contract.paused()) };
    },
    staleTime: 5_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

const ACTIVE: PauseSnapshot = {
  state: "active",
  paused: false,
  isLoading: false,
  error: null,
  refetch: () => {},
};

const PauseContext = createContext<PauseSnapshot>(ACTIVE);

export function PauseProvider({ children }: { children: ReactNode }) {
  const query = usePausedQuery();

  const value = useMemo<PauseSnapshot>(() => {
    const state: PauseState = query.isError
      ? "unknown"
      : query.data
        ? query.data.paused
          ? "paused"
          : "active"
        : "unknown";
    return {
      state,
      paused: state === "unknown" ? undefined : state === "paused",
      isLoading: query.isLoading,
      error: (query.error as Error | null) ?? null,
      refetch: () => {
        void query.refetch();
      },
    };
  }, [query.isError, query.data, query.isLoading, query.error, query.refetch]);

  return <PauseContext.Provider value={value}>{children}</PauseContext.Provider>;
}

export function usePaused(): PauseSnapshot {
  return useContext(PauseContext);
}

// Fail-safe: only an explicitly "active" market allows a mutation.
export function assertMarketActive(state: PauseState): void {
  if (state !== "active") {
    throw new Error("Market is paused.");
  }
}
