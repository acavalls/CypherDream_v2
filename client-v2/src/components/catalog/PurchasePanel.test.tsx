import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IndexedDataset } from "@/lib/catalog-api";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/hooks/usePurchaseDataset", () => ({ usePurchaseDataset: vi.fn() }));

import { useSession } from "@/session";
import { usePurchaseDataset } from "@/hooks/usePurchaseDataset";
import PurchasePanel from "./PurchasePanel";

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

function session(overrides: Record<string, unknown> = {}) {
  return {
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: BUYER,
    canWrite: true,
    retry: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useSession>;
}

function mutation(overrides: Record<string, unknown> = {}) {
  return {
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
    isSuccess: false,
    error: null,
    data: undefined,
    ...overrides,
  } as unknown as ReturnType<typeof usePurchaseDataset>;
}

function panel(overrides: Partial<React.ComponentProps<typeof PurchasePanel>> = {}) {
  return (
    <PurchasePanel
      id={ID}
      index={INDEX}
      chain={CHAIN}
      consistency={{ ok: true, valueWei: 2_000_000_000_000_000_000n }}
      loading={false}
      {...overrides}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
  vi.mocked(usePurchaseDataset).mockReturnValue(mutation());
});

describe("PurchasePanel (S-03)", () => {
  it("asks to connect a wallet when there is no write session", () => {
    vi.mocked(useSession).mockReturnValue(
      session({ state: "no-wallet", canWrite: false, message: "No wallet detected." })
    );
    render(panel());
    expect(screen.getByRole("alert").textContent).toMatch("No wallet detected.");
  });

  it("offers the exact wei price and calls the mutation", async () => {
    const mutate = vi.fn();
    vi.mocked(usePurchaseDataset).mockReturnValue(mutation({ mutate }));
    render(panel());
    fireEvent.click(screen.getByRole("button", { name: /buy for 2 eth/i }));
    expect(mutate).toHaveBeenCalledWith({ id: ID, index: INDEX, chain: CHAIN });
  });

  it("blocks a retired dataset", () => {
    render(panel({ chain: { ...CHAIN, active: false } }));
    expect(screen.getByRole("alert").textContent).toMatch("no longer available");
  });

  it("blocks an index/chain divergence", () => {
    render(
      panel({
        consistency: { ok: false, reason: "The index and the chain disagree." },
      })
    );
    expect(screen.getByRole("alert").textContent).toMatch("disagree");
  });

  it("refuses to sell to the owner", () => {
    vi.mocked(useSession).mockReturnValue(session({ account: OWNER }));
    render(panel());
    expect(screen.getByText(/already own this dataset/i)).toBeTruthy();
  });

  it("shows a purchase error explicitly", () => {
    vi.mocked(usePurchaseDataset).mockReturnValue(
      mutation({ isError: true, error: new Error("Purchase reverted") })
    );
    render(panel());
    expect(screen.getByRole("alert").textContent).toMatch(/purchase failed/i);
  });

  it("warns when the public key could not be registered but the purchase is valid", () => {
    vi.mocked(usePurchaseDataset).mockReturnValue(
      mutation({
        isSuccess: true,
        data: { txHash: "0x1", publicKeyRegistered: false, publicKeyError: "rejected" },
      })
    );
    render(panel());
    expect(screen.getByText(/purchase confirmed/i)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/public key could not/i);
  });
});
