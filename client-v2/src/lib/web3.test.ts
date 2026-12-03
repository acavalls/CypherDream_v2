import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { connectWallet, EXPECTED_CHAIN_ID } from "./web3";

// FR-012/FR-013 (A-18 corregido): los tres fallos de conexión de cartera
// producen estados explícitos con mensajes claros y la aplicación queda
// en modo lectura. Nada queda sin capturar (getWeb3.js:8-33 del legado).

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
    return Promise.reject(new Error(`método inesperado: ${method}`));
  });
}

beforeEach(() => {
  delete (window as unknown as { ethereum?: unknown }).ethereum;
});
afterEach(() => {
  delete (window as unknown as { ethereum?: unknown }).ethereum;
});

describe("conexión de cartera con gestión de fallos (A-18)", () => {
  it("sin cartera: estado explícito con instrucción de instalación", async () => {
    const r = await connectWallet();
    expect(r.state).toBe("no-wallet");
    if (r.state === "no-wallet") {
      expect(r.message).toContain("cartera");
    }
  });

  it("permiso rechazado (código 4001): mensaje claro, sin promesa rota", async () => {
    installWallet(() => Promise.reject({ code: 4001 }));
    const r = await connectWallet();
    expect(r.state).toBe("permission-rejected");
    if (r.state === "permission-rejected") {
      expect(r.message).toContain("rechazado");
    }
  });

  it("red incorrecta: aviso con la red esperada y sin sesión de escritura", async () => {
    happyWallet("0x1"); // 1 !== 31337
    const r = await connectWallet();
    expect(r.state).toBe("wrong-network");
    if (r.state === "wrong-network") {
      expect(r.expected).toBe(EXPECTED_CHAIN_ID);
      expect(r.message).toContain("bloqueada");
    }
  });

  it("cartera en la red esperada: sesión conectada con la cuenta", async () => {
    happyWallet("0x7a69"); // 31337
    const r = await connectWallet();
    expect(r.state).toBe("connected");
    if (r.state === "connected") {
      expect(r.account.toLowerCase()).toBe(ACCOUNT.toLowerCase());
      expect(r.chainId).toBe(EXPECTED_CHAIN_ID);
    }
  });
});
