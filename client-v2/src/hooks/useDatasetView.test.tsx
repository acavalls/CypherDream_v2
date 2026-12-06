import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({ createContract: vi.fn() }));
vi.mock("@/lib/catalog-api", () => ({ fetchIndexedDataset: vi.fn() }));

import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { fetchIndexedDataset } from "@/lib/catalog-api";
import { useDatasetView } from "./useDatasetView";

const ID = `0x${"11".repeat(32)}`;
const OWNER = `0x${"ab".repeat(20)}`;

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

function configureChain(overrides: Partial<{
  owner: string;
  priceWei: bigint;
  active: boolean;
}> = {}) {
  const state = {
    owner: OWNER,
    priceWei: 70_000_000_000_000_000n,
    active: true,
    ...overrides,
  };
  const contract = {
    getDatasetOwner: vi.fn().mockResolvedValue(state.owner),
    getDatasetPrice: vi.fn().mockResolvedValue(state.priceWei),
    isDatasetActive: vi.fn().mockResolvedValue(state.active),
  };
  vi.mocked(createContract).mockReturnValue(
    contract as unknown as ReturnType<typeof createContract>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue({
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: OWNER,
    canWrite: true,
    retry: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
});

describe("useDatasetView (S-03/A-04)", () => {
  it("combines the index with the chain and reports agreement", async () => {
    configureChain();
    vi.mocked(fetchIndexedDataset).mockResolvedValue({
      id: ID,
      owner: OWNER,
      priceWei: "70000000000000000",
      active: true,
      metadata: { type: "genomics" },
      stateBlock: 3,
      stateLogIndex: 0,
    });

    const { result } = renderHook(() => useDatasetView(ID), {
      wrapper: wrapper(),
    });

    await waitFor(() =>
      expect(result.current.consistency).toEqual({
        ok: true,
        valueWei: 70_000_000_000_000_000n,
      })
    );
    expect(result.current.index?.metadata).toMatchObject({ type: "genomics" });
    expect(result.current.chain?.owner).toBe(OWNER);
  });

  it("flags a divergence between the index owner and the chain owner", async () => {
    configureChain({ owner: OWNER });
    vi.mocked(fetchIndexedDataset).mockResolvedValue({
      id: ID,
      owner: `0x${"cd".repeat(20)}`,
      priceWei: "70000000000000000",
      active: true,
      metadata: {},
      stateBlock: 3,
      stateLogIndex: 0,
    });

    const { result } = renderHook(() => useDatasetView(ID), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.consistency).not.toBeNull());
    expect(result.current.consistency?.ok).toBe(false);
  });

  it("reports an invalid identifier without querying", async () => {
    const { result } = renderHook(() => useDatasetView("not-an-id"), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(result.current.idError).not.toBeNull());
    expect(fetchIndexedDataset).not.toHaveBeenCalled();
  });
});
