import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/useChainClock", () => ({ useChainClock: vi.fn() }));
vi.mock("@/lib/contract", () => ({
  createContract: vi.fn(),
  createSignedContract: vi.fn(),
}));

import { useSession } from "@/session";
import { useChainClock } from "@/hooks/useChainClock";
import { createSignedContract } from "@/lib/contract";
import { useRecovery } from "./useRecovery";

const ID = `0x${"11".repeat(32)}`;
const OWNER = `0x${"ab".repeat(20)}`;
const PERIOD = 432_000n;

function session(overrides: Record<string, unknown> = {}) {
  return {
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: `0x${"cd".repeat(20)}`,
    canWrite: true,
    retry: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useSession>;
}

function clock(now: bigint | undefined, period = PERIOD) {
  return {
    period,
    chainTime: now,
    now,
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof useChainClock>;
}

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

function signedContract(overrides: Record<string, unknown> = {}) {
  return {
    recoverTransactionBalance: vi.fn().mockResolvedValue({
      hash: "0xrecover",
      wait: vi.fn().mockResolvedValue({ status: 1 }),
    }),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
  vi.mocked(useChainClock).mockReturnValue(clock(500_000n));
  vi.spyOn(QueryClient.prototype, "invalidateQueries").mockResolvedValue(
    undefined
  );
});

describe("useRecovery (S-05 US3)", () => {
  it("recovers the full custody after the deadline", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    const output = await result.current.mutateAsync({
      id: ID,
      owner: OWNER,
      checkpoint: 1_000n,
      delivered: false,
    });

    expect(output.txHash).toBe("0xrecover");
    expect(contract.recoverTransactionBalance).toHaveBeenCalledWith(OWNER, ID);
  });

  it("treats the deadline as inclusive (c06 RN-34)", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );
    // now == checkpoint + period exactly.
    const checkpoint = 500_000n - PERIOD;
    vi.mocked(useChainClock).mockReturnValue(clock(500_000n));

    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await result.current.mutateAsync({
      id: ID,
      owner: OWNER,
      checkpoint,
      delivered: false,
    });
    expect(contract.recoverTransactionBalance).toHaveBeenCalledTimes(1);
  });

  it("refuses one second before the deadline", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );
    const checkpoint = 500_000n - PERIOD + 1n;

    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await expect(
      result.current.mutateAsync({
        id: ID,
        owner: OWNER,
        checkpoint,
        delivered: false,
      })
    ).rejects.toThrow(/has not ended/i);
    expect(contract.recoverTransactionBalance).not.toHaveBeenCalled();
  });

  it("cannot recover once the keys were delivered (RN-35)", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await expect(
      result.current.mutateAsync({
        id: ID,
        owner: OWNER,
        checkpoint: 1_000n,
        delivered: true,
      })
    ).rejects.toThrow(/delivered/i);
    expect(contract.recoverTransactionBalance).not.toHaveBeenCalled();
  });

  it("refuses when there is no custody", async () => {
    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await expect(
      result.current.mutateAsync({
        id: ID,
        owner: OWNER,
        checkpoint: 0n,
        delivered: false,
      })
    ).rejects.toThrow(/no custody/i);
  });

  it("waits for the chain clock", async () => {
    vi.mocked(useChainClock).mockReturnValue(clock(undefined));
    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await expect(
      result.current.mutateAsync({
        id: ID,
        owner: OWNER,
        checkpoint: 1_000n,
        delivered: false,
      })
    ).rejects.toThrow(/not ready/i);
  });

  it("reports a reverted recovery as a visible error", async () => {
    const contract = signedContract({
      recoverTransactionBalance: vi.fn().mockResolvedValue({
        hash: "0xbad",
        wait: vi.fn().mockResolvedValue({ status: 0 }),
      }),
    });
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await expect(
      result.current.mutateAsync({
        id: ID,
        owner: OWNER,
        checkpoint: 1_000n,
        delivered: false,
      })
    ).rejects.toThrow(/reverted/i);
  });

  it("refuses without a write session", async () => {
    vi.mocked(useSession).mockReturnValue(
      session({ provider: null, signer: null, canWrite: false })
    );
    const { result } = renderHook(() => useRecovery(), { wrapper: wrapper() });

    await expect(
      result.current.mutateAsync({
        id: ID,
        owner: OWNER,
        checkpoint: 1_000n,
        delivered: false,
      })
    ).rejects.toThrow(/Connect a wallet/i);
    expect(createSignedContract).not.toHaveBeenCalled();
  });
});
