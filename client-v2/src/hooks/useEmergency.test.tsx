import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({ createSignedContract: vi.fn() }));

import { useSession } from "@/session";
import { createSignedContract } from "@/lib/contract";
import { useEmergency } from "./useEmergency";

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

describe("useEmergency (S-09, P11)", () => {
  it("pauses through the signed contract and refreshes the state", async () => {
    const signed = {
      pause: vi.fn().mockResolvedValue({
        hash: "0xpause",
        wait: vi.fn().mockResolvedValue({ status: 1 }),
      }),
    };
    vi.mocked(createSignedContract).mockReturnValue(
      signed as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useEmergency(), {
      wrapper: wrapper(),
    });

    const output = await result.current.pause.mutateAsync();

    expect(output.txHash).toBe("0xpause");
    expect(signed.pause).toHaveBeenCalledTimes(1);
    expect(QueryClient.prototype.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["paused"],
    });
  });

  it("unpauses through the signed contract and refreshes the state", async () => {
    const signed = {
      unpause: vi.fn().mockResolvedValue({
        hash: "0xunpause",
        wait: vi.fn().mockResolvedValue({ status: 1 }),
      }),
    };
    vi.mocked(createSignedContract).mockReturnValue(
      signed as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useEmergency(), {
      wrapper: wrapper(),
    });

    const output = await result.current.unpause.mutateAsync();

    expect(output.txHash).toBe("0xunpause");
    expect(signed.unpause).toHaveBeenCalledTimes(1);
    expect(QueryClient.prototype.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["paused"],
    });
  });

  it("refuses to pause without a write session", async () => {
    vi.mocked(useSession).mockReturnValue(
      session({ provider: null, signer: null, canWrite: false })
    );

    const { result } = renderHook(() => useEmergency(), {
      wrapper: wrapper(),
    });

    await expect(result.current.pause.mutateAsync()).rejects.toThrow(
      "Connect the owner wallet to pause the market."
    );
    expect(createSignedContract).not.toHaveBeenCalled();
  });

  it("reports a reverted receipt as an error", async () => {
    const signed = {
      pause: vi.fn().mockResolvedValue({
        hash: "0xbad",
        wait: vi.fn().mockResolvedValue({ status: 0 }),
      }),
    };
    vi.mocked(createSignedContract).mockReturnValue(
      signed as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useEmergency(), {
      wrapper: wrapper(),
    });

    await expect(result.current.pause.mutateAsync()).rejects.toThrow(
      "The pause transaction reverted."
    );
  });
});
