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
import { useAllowWithdrawal } from "./useAllowWithdrawal";

const ID = `0x${"11".repeat(32)}`;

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

function signedContract(overrides: Record<string, unknown> = {}) {
  return {
    allowWithdrawal: vi.fn().mockResolvedValue({
      hash: "0xallow",
      wait: vi.fn().mockResolvedValue({ status: 1 }),
    }),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
  vi.spyOn(QueryClient.prototype, "invalidateQueries").mockResolvedValue(
    undefined
  );
});

describe("useAllowWithdrawal (S-05 US2)", () => {
  it("authorizes the payment after the delivery", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useAllowWithdrawal(), {
      wrapper: wrapper(),
    });

    const output = await result.current.mutateAsync({
      id: ID,
      delivered: true,
    });

    expect(output.txHash).toBe("0xallow");
    expect(contract.allowWithdrawal).toHaveBeenCalledWith(ID);
    expect(QueryClient.prototype.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["buyer-datasets"],
    });
  });

  it("is idempotent: a repeated authorization also succeeds (RN-27)", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useAllowWithdrawal(), {
      wrapper: wrapper(),
    });

    await result.current.mutateAsync({ id: ID, delivered: true });
    await result.current.mutateAsync({ id: ID, delivered: true });

    expect(contract.allowWithdrawal).toHaveBeenCalledTimes(2);
  });

  it("refuses before the delivery (RN-27)", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useAllowWithdrawal(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({ id: ID, delivered: false })
    ).rejects.toThrow(/not delivered/i);
    expect(contract.allowWithdrawal).not.toHaveBeenCalled();
  });

  it("reports a reverted authorization as a visible error", async () => {
    const contract = signedContract({
      allowWithdrawal: vi.fn().mockResolvedValue({
        hash: "0xbad",
        wait: vi.fn().mockResolvedValue({ status: 0 }),
      }),
    });
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useAllowWithdrawal(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({ id: ID, delivered: true })
    ).rejects.toThrow(/reverted/i);
  });

  it("refuses without a write session", async () => {
    vi.mocked(useSession).mockReturnValue(
      session({ provider: null, signer: null, canWrite: false })
    );

    const { result } = renderHook(() => useAllowWithdrawal(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({ id: ID, delivered: true })
    ).rejects.toThrow(/Connect a wallet/i);
    expect(createSignedContract).not.toHaveBeenCalled();
  });
});
