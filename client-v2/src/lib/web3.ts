import { BrowserProvider, Eip1193Provider, JsonRpcSigner } from "ethers";

// A-18 (spec 012, FR-012/FR-013): the wallet connection HANDLES its
// failures and verifies the network. The three failures yield explicit
// states and leave the application in read-only mode; nothing is left
// uncaught (getWeb3.js:8-33 of the legacy client left rejection uncaught).
//
// A-50 (spec 023): the session also refreshes on `accountsChanged` and
// `chainChanged` without prompting again (see `refreshWalletConnection`).

// Expected network by environment (plan.md decision 8): local Hardhat
// by default (31337); Sepolia (11155111) when applicable.
export const EXPECTED_CHAIN_ID = BigInt(
  import.meta.env.VITE_CHAIN_ID ?? "31337"
);

export type WalletConnectionState =
  | { state: "no-wallet"; message: string }
  | { state: "permission-rejected"; message: string }
  | {
      state: "wrong-network";
      message: string;
      chainId: bigint;
      expected: bigint;
    }
  | {
      state: "connected";
      provider: BrowserProvider;
      signer: JsonRpcSigner;
      account: string;
      chainId: bigint;
    };

export function walletAvailable(): boolean {
  return typeof window !== "undefined" && !!window.ethereum;
}

function noWalletState(): WalletConnectionState {
  return {
    state: "no-wallet",
    message:
      "No wallet detected in the browser. Install a wallet (e.g. MetaMask) to operate; meanwhile you can browse in read-only mode.",
  };
}

function failureState(
  error: unknown,
  prefix: string
): WalletConnectionState {
  const code = (error as { code?: string | number }).code;
  if (code === 4001 || code === "ACTION_REJECTED") {
    return {
      state: "permission-rejected",
      message:
        "You rejected the wallet connection. You can keep browsing in read-only mode; click \"Connect wallet\" whenever you want to operate.",
    };
  }
  return {
    state: "permission-rejected",
    message: `${prefix}: ${
      error instanceof Error ? error.message : String(error)
    }. You can keep browsing in read-only mode.`,
  };
}

async function describeConnection(
  provider: BrowserProvider,
  accounts: string[]
): Promise<WalletConnectionState> {
  if (accounts.length === 0) {
    return {
      state: "permission-rejected",
      message:
        "The wallet is not connected to this site. Connect again to operate; you can keep browsing in read-only mode.",
    };
  }
  const chainId = await provider.getNetwork().then((n) => n.chainId);
  if (chainId !== EXPECTED_CHAIN_ID) {
    return {
      state: "wrong-network",
      message: `Your wallet is connected to chain ${chainId}, but the application expects chain ${EXPECTED_CHAIN_ID}. Switch networks in your wallet: writing stays blocked until then.`,
      chainId,
      expected: EXPECTED_CHAIN_ID,
    };
  }
  const signer = await provider.getSigner();
  return {
    state: "connected",
    provider,
    signer,
    account: accounts[0],
    chainId,
  };
}

export async function connectWallet(): Promise<WalletConnectionState> {
  if (!walletAvailable()) {
    return noWalletState();
  }
  const provider = new BrowserProvider(window.ethereum as Eip1193Provider);
  try {
    const accounts: string[] = await provider.send("eth_requestAccounts", []);
    return await describeConnection(provider, accounts);
  } catch (error) {
    return failureState(error, "Wallet connection failed");
  }
}

// A-50: refresh the session from the wallet's current permitted accounts
// without prompting. Used by the `accountsChanged` / `chainChanged` listeners.
export async function refreshWalletConnection(): Promise<WalletConnectionState> {
  if (!walletAvailable()) {
    return noWalletState();
  }
  const provider = new BrowserProvider(window.ethereum as Eip1193Provider);
  try {
    const accounts: string[] = await provider.send("eth_accounts", []);
    return await describeConnection(provider, accounts);
  } catch (error) {
    return failureState(error, "Wallet refresh failed");
  }
}
