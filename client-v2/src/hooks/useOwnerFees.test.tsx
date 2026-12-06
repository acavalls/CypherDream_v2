import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({
  createContract: vi.fn(),
  createSignedContract: vi.fn(),
}));

import { useSession } from "@/session";
import { createContract, createSignedContract } from "@/lib/contract";
import { useOwnerFees } from "./useOwnerFees";

const OWNER = `0x${"ee".repeat(20)}`;

function session(overrides: Record<string, unknown> = {}) {
  return {
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: OWNER,
    canWrite: true,
    retry: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useSession>;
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

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
});

describe("useOwnerFees (S-04, A-44)", () => {
  it("reads getFees() and getBalance() separately", async () => {
    const contract = {
      getFees: vi.fn().mockResolvedValue(100_000_000_000_000_000n),
      getBalance: vi.fn().mockResolvedValue(2_100_000_000_000_000_000n),
    };
    vi.mocked(createContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createContract>
    );

    const { result } = renderHook(() => useOwnerFees(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.feesWei).toBe(100_000_000_000_000_000n);
    expect(result.current.balanceWei).toBe(2_100_000_000_000_000_000n);
    expect(result.current.balanceWei > result.current.feesWei).toBe(true);
  });

  it("withdraws the whole accumulator through ownerWithdrawal()", async () => {
    const contract = {
      getFees: vi.fn().mockResolvedValue(100_000_000_000_000_000n),
      getBalance: vi.fn().mockResolvedValue(2_100_000_000_000_000_000n),
    };
    const signed = {
      ownerWithdrawal: vi.fn().mockResolvedValue({
        hash: "0xabc",
        wait: vi.fn().mockResolvedValue({ status: 1 }),
      }),
    };
    vi.mocked(createContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createContract>
    );
    vi.mocked(createSignedContract).mockReturnValue(
      signed as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useOwnerFees(), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const output = await result.current.withdraw.mutateAsync();
    expect(output.txHash).toBe("0xabc");
    expect(signed.ownerWithdrawal).toHaveBeenCalledTimes(1);
  });

  it("refuses to withdraw without a write session", async () => {
    vi.mocked(useSession).mockReturnValue(
      session({
        provider: null,
        signer: null,
        canWrite: false,
      })
    );

    const { result } = renderHook(() => useOwnerFees(), {
      wrapper: wrapper(),
    });

    await expect(result.current.withdraw.mutateAsync()).rejects.toThrow(
      "Connect the owner wallet to withdraw fees."
    );
    expect(createSignedContract).not.toHaveBeenCalled();
  });
});
