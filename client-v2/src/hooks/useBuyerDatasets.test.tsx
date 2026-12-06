import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({ createContract: vi.fn() }));

import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { useBuyerDatasets } from "./useBuyerDatasets";

const BUYER = `0x${"cd".repeat(20)}`;
const OWNER = `0x${"ab".repeat(20)}`;
const ID = `0x${"11".repeat(32)}`;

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

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue({
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: BUYER,
    canWrite: true,
    retry: vi.fn(),
  } as unknown as ReturnType<typeof useSession>);
});

describe("useBuyerDatasets (S-03)", () => {
  it("reads purchases with price and recovery checkpoint", async () => {
    const contract = {
      getBuyerDatasetsList: vi.fn().mockResolvedValue([ID]),
      getDatasetOwner: vi.fn().mockResolvedValue(OWNER),
      getDatasetPrice: vi.fn().mockResolvedValue(2_000_000_000_000_000_000n),
      isDatasetActive: vi.fn().mockResolvedValue(true),
      getWithdrawalCheckpointStartBuyer: vi.fn().mockResolvedValue(3200n),
      getPasswordUploadStatus: vi.fn().mockResolvedValue(false),
      getWithdrawalStatus: vi.fn().mockResolvedValue(false),
    };
    vi.mocked(createContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createContract>
    );

    const { result } = renderHook(() => useBuyerDatasets(BUYER), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.datasets).toHaveLength(1));
    expect(result.current.datasets[0]).toEqual({
      id: ID,
      owner: OWNER,
      priceWei: "2000000000000000000",
      active: true,
      checkpoint: 3200n,
      delivered: false,
      authorized: false,
    });
  });
});
