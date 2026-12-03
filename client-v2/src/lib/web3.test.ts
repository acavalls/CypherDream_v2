import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { connectWallet, EXPECTED_CHAIN_ID } from "./web3";

// FR-012/FR-013 (A-18 fixed): the three wallet connection failures
// produce explicit states with clear messages and the application stays
// in read-only mode. Nothing is left uncaught (getWeb3.js:8-33 legacy).

type Impl = (request: { method: string; params?: unknown[] }) => Promise<unknown>;

const ACCOUNT = "0x1111111111111111111111111111111111111111";

function installWallet(impl: Impl) {
  (window as unknown as { ethereum: unknown }).ethereum = {
    request: (req: { method: string; params?: unknown[] }) => impl(req),
    on: () => {},
    removeListener: () => {},
  };
}

function happyWallet(chainIdHex: string) {
  return installWallet(({ method }) => {
    if (method === "eth_requestAccounts") return Promise.resolve([ACCOUNT]);
    if (method === "eth_accounts") return Promise.resolve([ACCOUNT]);
    if (method === "eth_chainId") return Promise.resolve(chainIdHex); // 31337 = 0x7a69
    return Promise.reject(new Error(`unexpected method: ${method}`));
  });
}

beforeEach(() => {
  delete (window as unknown as { ethereum?: unknown }).ethereum;
});
afterEach(() => {
  delete (window as unknown as { ethereum?: unknown }).ethereum;
});

describe("wallet connection with failure handling (A-18)", () => {
  it("no wallet: explicit state with installation instruction", async () => {
    const r = await connectWallet();
    expect(r.state).toBe("no-wallet");
    if (r.state === "no-wallet") {
      expect(r.message).toContain("wallet");
    }
  });

  it("permission rejected (code 4001): clear message, no broken promise", async () => {
    installWallet(() => Promise.reject({ code: 4001 }));
    const r = await connectWallet();
    expect(r.state).toBe("permission-rejected");
    if (r.state === "permission-rejected") {
      expect(r.message).toContain("rejected");
    }
  });

  it("wrong network: notice with the expected chain and no writing session", async () => {
    happyWallet("0x1"); // 1 !== 31337
    const r = await connectWallet();
    expect(r.state).toBe("wrong-network");
    if (r.state === "wrong-network") {
      expect(r.expected).toBe(EXPECTED_CHAIN_ID);
      expect(r.message).toContain("blocked");
    }
  });

  it("wallet on the expected network: connected session with the account", async () => {
    happyWallet("0x7a69"); // 31337
    const r = await connectWallet();
    expect(r.state).toBe("connected");
    if (r.state === "connected") {
      expect(r.account.toLowerCase()).toBe(ACCOUNT.toLowerCase());
      expect(r.chainId).toBe(EXPECTED_CHAIN_ID);
    }
  });
});
