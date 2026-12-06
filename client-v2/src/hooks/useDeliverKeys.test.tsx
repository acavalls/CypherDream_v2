import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({
  createContract: vi.fn(),
  createSignedContract: vi.fn(),
}));
vi.mock("@/lib/delivery-crypto", () => ({
  encryptToPublicKey: vi.fn(),
}));

import { useSession } from "@/session";
import { createSignedContract } from "@/lib/contract";
import { encryptToPublicKey } from "@/lib/delivery-crypto";
import { useDeliverKeys } from "./useDeliverKeys";

const ID = `0x${"11".repeat(32)}`;
const BUYER = `0x${"cd".repeat(20)}`;
const PUBLIC_KEY = "0x04abcd";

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
    getPublicKey: vi.fn().mockResolvedValue(PUBLIC_KEY),
    passwordUpload: vi.fn().mockResolvedValue({
      hash: "0xdeliver",
      wait: vi.fn().mockResolvedValue({ status: 1 }),
    }),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
  vi.mocked(encryptToPublicKey).mockImplementation(
    async (_publicKey, bytes) =>
      bytes.length === 16 ? "encrypted-iv" : "encrypted-key"
  );
  vi.spyOn(QueryClient.prototype, "invalidateQueries").mockResolvedValue(
    undefined
  );
});

describe("useDeliverKeys (S-05 US1)", () => {
  it("encrypts both secrets and calls passwordUpload once", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useDeliverKeys(), {
      wrapper: wrapper(),
    });

    const ivHex = "00".repeat(16);
    const keyHex = "11".repeat(32);
    const output = await result.current.mutateAsync({
      id: ID,
      buyer: BUYER,
      ivHex,
      keyHex,
    });

    expect(output.txHash).toBe("0xdeliver");
    expect(contract.getPublicKey).toHaveBeenCalledWith(BUYER);
    expect(encryptToPublicKey).toHaveBeenCalledTimes(2);
    expect(vi.mocked(encryptToPublicKey).mock.calls[0][0]).toBe(PUBLIC_KEY);
    expect(contract.passwordUpload).toHaveBeenCalledTimes(1);
    expect(contract.passwordUpload).toHaveBeenCalledWith(
      BUYER,
      ID,
      "encrypted-iv",
      "encrypted-key"
    );
  });

  it("refuses to deliver when the buyer has no public key (RN-22)", async () => {
    const contract = signedContract({
      getPublicKey: vi.fn().mockResolvedValue(""),
    });
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useDeliverKeys(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({
        id: ID,
        buyer: BUYER,
        ivHex: "00".repeat(16),
        keyHex: "11".repeat(32),
      })
    ).rejects.toThrow(/public key/i);
    expect(contract.passwordUpload).not.toHaveBeenCalled();
  });

  it("rejects malformed IV or key hex before touching the contract", async () => {
    const contract = signedContract();
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useDeliverKeys(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({
        id: ID,
        buyer: BUYER,
        ivHex: "zz",
        keyHex: "11".repeat(32),
      })
    ).rejects.toThrow(/IV must be 16 bytes/i);
    expect(contract.getPublicKey).not.toHaveBeenCalled();
  });

  it("surfaces a reverted delivery as a visible error", async () => {
    const contract = signedContract({
      passwordUpload: vi.fn().mockResolvedValue({
        hash: "0xbad",
        wait: vi.fn().mockResolvedValue({ status: 0 }),
      }),
    });
    vi.mocked(createSignedContract).mockReturnValue(
      contract as unknown as ReturnType<typeof createSignedContract>
    );

    const { result } = renderHook(() => useDeliverKeys(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({
        id: ID,
        buyer: BUYER,
        ivHex: "00".repeat(16),
        keyHex: "11".repeat(32),
      })
    ).rejects.toThrow(/reverted/i);
  });

  it("refuses without a write session", async () => {
    vi.mocked(useSession).mockReturnValue(
      session({ provider: null, signer: null, canWrite: false })
    );

    const { result } = renderHook(() => useDeliverKeys(), {
      wrapper: wrapper(),
    });

    await expect(
      result.current.mutateAsync({
        id: ID,
        buyer: BUYER,
        ivHex: "00".repeat(16),
        keyHex: "11".repeat(32),
      })
    ).rejects.toThrow(/Connect a wallet/i);
    expect(createSignedContract).not.toHaveBeenCalled();
  });
});
