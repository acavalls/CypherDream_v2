import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletConnectionState } from "@/lib/web3";

vi.mock("@/lib/web3", () => ({
  connectWallet: vi.fn(),
  refreshWalletConnection: vi.fn(),
}));

import { connectWallet, refreshWalletConnection } from "@/lib/web3";
import { SessionProvider, useSession } from "./session";

const ACCOUNT_A = `0x${"aa".repeat(20)}`;
const ACCOUNT_B = `0x${"bb".repeat(20)}`;

function connected(account: string): WalletConnectionState {
  return {
    state: "connected",
    provider: {},
    signer: {},
    account,
    chainId: 31_337n,
  } as unknown as WalletConnectionState;
}

function Probe() {
  const session = useSession();
  return <div data-testid="account">{session.account ?? "none"}</div>;
}

let listeners: Record<string, () => void>;

beforeEach(() => {
  vi.clearAllMocks();
  listeners = {};
  (window as unknown as { ethereum: unknown }).ethereum = {
    request: vi.fn(),
    on: (event: string, listener: () => void) => {
      listeners[event] = listener;
    },
    removeListener: vi.fn((event: string) => {
      delete listeners[event];
    }),
  };
  vi.mocked(connectWallet).mockResolvedValue(connected(ACCOUNT_A));
  vi.mocked(refreshWalletConnection).mockResolvedValue(connected(ACCOUNT_B));
});

describe("SessionProvider wallet listeners (A-50)", () => {
  it("refreshes the session when the wallet changes account", async () => {
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId("account").textContent).toBe(ACCOUNT_A)
    );

    act(() => {
      listeners.accountsChanged();
    });

    await waitFor(() =>
      expect(screen.getByTestId("account").textContent).toBe(ACCOUNT_B)
    );
    expect(refreshWalletConnection).toHaveBeenCalled();
  });
});
