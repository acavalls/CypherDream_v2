import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IndexedDataset } from "@/lib/catalog-api";

const pause = vi.hoisted(() => ({
  state: "active" as "active" | "paused" | "unknown",
}));

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/usePaused", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/usePaused")>();
  return {
    ...actual,
    usePaused: () => ({
      state: pause.state,
      paused: pause.state === "paused",
      isLoading: false,
      error: null,
      refetch: () => {},
    }),
  };
});
vi.mock("@/lib/contract", () => ({ createSignedContract: vi.fn() }));
vi.mock("@/lib/purchase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/purchase")>();
  return { ...actual, recoverPublicKeyFromTransaction: vi.fn() };
});

import { useSession } from "@/session";
import { createSignedContract } from "@/lib/contract";
import { recoverPublicKeyFromTransaction } from "@/lib/purchase";
import { usePurchaseDataset } from "./usePurchaseDataset";

const ID = `0x${"11".repeat(32)}`;
const OWNER = `0x${"ab".repeat(20)}`;
const BUYER = `0x${"cd".repeat(20)}`;

const INDEX: IndexedDataset = {
  id: ID,
  owner: OWNER,
  priceWei: "2000000000000000000",
  active: true,
  metadata: {},
  stateBlock: 1,
  stateLogIndex: 0,
};

const CHAIN = { owner: OWNER, priceWei: 2_000_000_000_000_000_000n, active: true };

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

function configureContract({
  existingKey = "",
  registerFails = false,
}: { existingKey?: string; registerFails?: boolean } = {}) {
  const contract = {
    purchaseDataset: vi.fn().mockResolvedValue({
      hash: "0xpurchase",
      wait: vi.fn().mockResolvedValue({ status: 1 }),
    }),
    getPublicKey: vi.fn().mockResolvedValue(existingKey),
    registerPublicKey: vi.fn().mockResolvedValue({
      wait: registerFails
        ? vi.fn().mockRejectedValue(new Error("User rejected the signature"))
        : vi.fn().mockResolvedValue({ status: 1 }),
    }),
  };
  vi.mocked(createSignedContract).mockReturnValue(
    contract as unknown as ReturnType<typeof createSignedContract>
  );
  return contract;
}

beforeEach(() => {
  vi.clearAllMocks();
  pause.state = "active";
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

describe("usePurchaseDataset (S-03/A-04/A-02)", () => {
  it("pays the verified wei price and registers the public key", async () => {
    const contract = configureContract();
    vi.mocked(recoverPublicKeyFromTransaction).mockResolvedValue("04abcd");

    const { result } = renderHook(() => usePurchaseDataset(), {
      wrapper: wrapper(),
    });
    const outcome = await result.current.mutateAsync({
      id: ID,
      index: INDEX,
      chain: CHAIN,
    });

    expect(contract.purchaseDataset).toHaveBeenCalledWith(ID, OWNER, {
      value: 2_000_000_000_000_000_000n,
    });
    expect(contract.registerPublicKey).toHaveBeenCalledWith(OWNER, ID, "04abcd");
    expect(outcome.publicKeyRegistered).toBe(true);
    expect(outcome.publicKeyError).toBeUndefined();
  });

  it("skips the registration when a public key already exists", async () => {
    const contract = configureContract({ existingKey: "04existing" });
    const { result } = renderHook(() => usePurchaseDataset(), {
      wrapper: wrapper(),
    });
    const outcome = await result.current.mutateAsync({
      id: ID,
      index: INDEX,
      chain: CHAIN,
    });
    expect(contract.registerPublicKey).not.toHaveBeenCalled();
    expect(outcome.publicKeyRegistered).toBe(false);
  });

  it("keeps the purchase valid when the public key signature is rejected", async () => {
    configureContract({ registerFails: true });
    vi.mocked(recoverPublicKeyFromTransaction).mockResolvedValue("04abcd");
    const { result } = renderHook(() => usePurchaseDataset(), {
      wrapper: wrapper(),
    });
    const outcome = await result.current.mutateAsync({
      id: ID,
      index: INDEX,
      chain: CHAIN,
    });
    expect(outcome.publicKeyRegistered).toBe(false);
    expect(outcome.publicKeyError).toContain("rejected");
  });

  it("blocks a purchase to a non-owner before signing (A-04)", async () => {
    const contract = configureContract();
    const { result } = renderHook(() => usePurchaseDataset(), {
      wrapper: wrapper(),
    });
    await expect(
      result.current.mutateAsync({
        id: ID,
        index: { ...INDEX, owner: `0x${"ee".repeat(20)}` },
        chain: CHAIN,
      })
    ).rejects.toThrow(/disagree about the dataset owner/);
    expect(contract.purchaseDataset).not.toHaveBeenCalled();
  });

  it("refuses to buy while the market is paused (S-09, FR-008)", async () => {
    const contract = configureContract();
    pause.state = "paused";
    const { result } = renderHook(() => usePurchaseDataset(), {
      wrapper: wrapper(),
    });
    await expect(
      result.current.mutateAsync({ id: ID, index: INDEX, chain: CHAIN })
    ).rejects.toThrow("Market is paused.");
    expect(contract.purchaseDataset).not.toHaveBeenCalled();
  });

  it("blocks when the connected account is the owner", async () => {
    const contract = configureContract();
    vi.mocked(useSession).mockReturnValue({
      state: "connected",
      message: null,
      provider: {},
      signer: {},
      account: OWNER,
      canWrite: true,
      retry: vi.fn(),
    } as unknown as ReturnType<typeof useSession>);
    const { result } = renderHook(() => usePurchaseDataset(), {
      wrapper: wrapper(),
    });
    await expect(
      result.current.mutateAsync({ id: ID, index: INDEX, chain: CHAIN })
    ).rejects.toThrow(/already own/);
    expect(contract.purchaseDataset).not.toHaveBeenCalled();
  });
});
