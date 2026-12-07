import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearOutbox, listOutbox } from "@/lib/outbox";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/usePaused", () => ({
  usePaused: vi.fn(),
  assertMarketActive: vi.fn(),
}));
vi.mock("@/lib/contract", () => ({ createSignedContract: vi.fn() }));
vi.mock("@/hooks/useOutboxSync", () => ({ processOutbox: vi.fn() }));

import { useSession } from "@/session";
import { usePaused } from "@/hooks/usePaused";
import { createSignedContract } from "@/lib/contract";
import { processOutbox } from "@/hooks/useOutboxSync";
import { useCatalogMutations } from "./useCatalogMutations";

const OWNER = `0x${"ab".repeat(20)}`;
const DATASET_ID = `0x${"11".repeat(32)}`;

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

function configureContract(removeDataset: ReturnType<typeof vi.fn>) {
  const contract = { removeDataset };
  vi.mocked(createSignedContract).mockReturnValue(
    contract as unknown as ReturnType<typeof createSignedContract>
  );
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
  vi.mocked(usePaused).mockReturnValue({
    state: "active",
    paused: false,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  });
  vi.mocked(processOutbox).mockResolvedValue(false);
});

describe("useCatalogMutations outbox bookkeeping (A-51)", () => {
  it("drops the draft when the transaction never leaves the wallet", async () => {
    const removeDataset = vi
      .fn()
      .mockRejectedValue(new Error("execution reverted"));
    configureContract(removeDataset);
    const { result } = renderHook(() => useCatalogMutations(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.remove.mutateAsync({ id: DATASET_ID })
    ).rejects.toThrow("execution reverted");

    // The rejected estimate must not leave a permanent "Failed" badge behind.
    expect(listOutbox()).toHaveLength(0);
    expect(processOutbox).not.toHaveBeenCalled();
  });

  it("keeps a failed entry when the mined transaction reverts", async () => {
    const removeDataset = vi.fn().mockResolvedValue({
      hash: `0x${"cd".repeat(32)}`,
      wait: vi.fn().mockResolvedValue({ status: 0 }),
    });
    configureContract(removeDataset);
    const { result } = renderHook(() => useCatalogMutations(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.remove.mutateAsync({ id: DATASET_ID })
    ).rejects.toThrow("reverted");

    const entries = listOutbox();
    expect(entries).toHaveLength(1);
    expect(entries[0].status).toBe("failed");
    expect(entries[0].event.datasetId).toBe(DATASET_ID);
  });
});
