import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({
  createContract: vi.fn(),
  createSignedContract: vi.fn(),
}));

import { useSession } from "@/session";
import { createSignedContract } from "@/lib/contract";
import { useWithdrawSale } from "./useWithdrawSale";

const ID = `0x${"11".repeat(32)}`;
const BUYER = `0x${"cd".repeat(20)}`;

function session(overrides: Record<string, unknown> = {}) {
  return {
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: `0x${"ab".repeat(20)}`,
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
  vi.spyOn(QueryClient.prototype, "invalidateQueries").mockResolvedValue(
    undefined
  );
});

describe("useWithdrawSale (S-04, T1)", () => {
  it("collects a sale through withdrawTransactionBalance and refreshes", async () => {
    const signed = {
      withdrawTransactionBalance: vi.fn().mockResolvedValue({
        hash: "0xabc",
        wait: vi.fn().mockResolvedValue({ status: 1 }),
      }),
    };
    vi.mocked(createSignedContract).mockReturnValue(
      signed as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useWithdrawSale(), {
      wrapper: wrapper(),
    });

    const output = await result.current.mutateAsync({ id: ID, buyer: BUYER });

    expect(output.txHash).toBe("0xabc");
    expect(signed.withdrawTransactionBalance).toHaveBeenCalledWith(BUYER, ID);
    expect(QueryClient.prototype.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["seller-sales"],
    });
    expect(QueryClient.prototype.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["owner-fees"],
    });
  });

  it("refuses to collect without a write session", async () => {
    vi.mocked(useSession).mockReturnValue(
      session({ provider: null, signer: null, canWrite: false })
    );

    const { result } = renderHook(() => useWithdrawSale(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({ id: ID, buyer: BUYER })
    ).rejects.toThrow("Connect a wallet to collect this sale.");
    expect(createSignedContract).not.toHaveBeenCalled();
  });

  it("reports a reverted receipt as an error", async () => {
    const signed = {
      withdrawTransactionBalance: vi.fn().mockResolvedValue({
        hash: "0xdef",
        wait: vi.fn().mockResolvedValue({ status: 0 }),
      }),
    };
    vi.mocked(createSignedContract).mockReturnValue(
      signed as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useWithdrawSale(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({ id: ID, buyer: BUYER })
    ).rejects.toThrow("The withdrawal transaction reverted.");
  });
});
