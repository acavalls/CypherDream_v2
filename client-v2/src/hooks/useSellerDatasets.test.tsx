import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEX_CODES } from "@/lib/catalog-metadata";
import { clearOutbox } from "@/lib/outbox";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({ createContract: vi.fn() }));
vi.mock("@/lib/catalog-api", () => ({ fetchIndexedDataset: vi.fn() }));

import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { fetchIndexedDataset } from "@/lib/catalog-api";
import { useSellerDatasets } from "./useSellerDatasets";

const OWNER = `0x${"ab".repeat(20)}`;
const ACTIVE_ID = `0x${"11".repeat(32)}`;
const RETIRED_ID = `0x${"22".repeat(32)}`;

const METADATA = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: SEX_CODES[0],
};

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

function configureContract() {
  const contract = {
    getOwnerDatasetsHistory: vi.fn().mockResolvedValue([ACTIVE_ID, RETIRED_ID]),
    isDatasetActive: vi.fn(async (id: string) => id === ACTIVE_ID),
    getDatasetInfo: vi.fn(async (id: string) => [
      id === ACTIVE_ID ? 70_000_000_000_000_000n : 0n,
      id,
    ]),
    getDatasetOwner: vi.fn().mockResolvedValue(OWNER),
  };
  vi.mocked(createContract).mockReturnValue(
    contract as unknown as ReturnType<typeof createContract>
  );
  return contract;
}

beforeEach(() => {
  vi.clearAllMocks();
  clearOutbox();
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

describe("useSellerDatasets", () => {
  it("combines on-chain history with the indexed metadata", async () => {
    configureContract();
    vi.mocked(fetchIndexedDataset).mockImplementation(async (id: string) => {
      if (id === ACTIVE_ID) {
        return {
          id: ACTIVE_ID,
          owner: OWNER,
          priceWei: "70000000000000000",
          active: true,
          metadata: METADATA,
          stateBlock: 10,
          stateLogIndex: 1,
        };
      }
      return null;
    });

    const { result } = renderHook(() => useSellerDatasets(OWNER), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.datasets).toHaveLength(2));
    const active = result.current.datasets.find((d) => d.id === ACTIVE_ID)!;
    expect(active.active).toBe(true);
    expect(active.priceWei).toBe("70000000000000000");
    expect(active.metadata).toMatchObject({ type: "genomics" });
    expect(active.indexState).toBe("synced");

    const retired = result.current.datasets.find((d) => d.id === RETIRED_ID)!;
    expect(retired.active).toBe(false);
    expect(retired.metadata).toBeNull();
    // A-52: no outbox entry and no index row means "not indexed", not a
    // pending sync that will ever happen.
    expect(retired.indexState).toBe("not-indexed");
  });

  it("falls back to pending when the index is unavailable", async () => {
    configureContract();
    vi.mocked(fetchIndexedDataset).mockRejectedValue(
      new Error("index down")
    );

    const { result } = renderHook(() => useSellerDatasets(OWNER), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.datasets).toHaveLength(2));
    const active = result.current.datasets.find((d) => d.id === ACTIVE_ID)!;
    expect(active.indexState).toBe("pending");
    expect(active.indexError).toContain("index down");
  });
});
