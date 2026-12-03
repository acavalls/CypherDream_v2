import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { conectarCartera, CHAIN_ID_ESPERADO } from "./web3";

// FR-012/FR-013 (A-18 corregido): los tres fallos de conexión de cartera
// producen estados explícitos con mensajes claros y la aplicación queda
// en modo lectura. Nada queda sin capturar (getWeb3.js:8-33 del legado).

type Impl = (peticion: { method: string; params?: unknown[] }) => Promise<unknown>;

const CUENTA = "0x1111111111111111111111111111111111111111";

function instalarCartera(impl: Impl) {
  (window as unknown as { ethereum: unknown }).ethereum = {
    request: (peticion: { method: string; params?: unknown[] }) => impl(peticion),
    on: () => {},
    removeListener: () => {},
  };
}

function carteraFeliz(metodoEsperado: string) {
  return instalarCartera(({ method }) => {
    if (method === "eth_requestAccounts") return Promise.resolve([CUENTA]);
    if (method === "eth_accounts") return Promise.resolve([CUENTA]);
    if (method === "eth_chainId")
      return Promise.resolve(metodoEsperado === "0x1" ? "0x1" : "0x7a69"); // 31337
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
    const r = await conectarCartera();
    expect(r.estado).toBe("sin-cartera");
    if (r.estado === "sin-cartera") {
      expect(r.mensaje).toContain("cartera");
    }
  });

  it("permiso rechazado (código 4001): mensaje claro, sin promesa rota", async () => {
    instalarCartera(() => Promise.reject({ code: 4001 }));
    const r = await conectarCartera();
    expect(r.estado).toBe("permiso-rechazado");
    if (r.estado === "permiso-rechazado") {
      expect(r.mensaje).toContain("rechazado");
    }
  });

  it("red incorrecta: aviso con la red esperada y sin sesión de escritura", async () => {
    carteraFeliz("0x1"); // 1 !== 31337
    const r = await conectarCartera();
    expect(r.estado).toBe("red-incorrecta");
    if (r.estado === "red-incorrecta") {
      expect(r.esperada).toBe(CHAIN_ID_ESPERADO);
      expect(r.mensaje).toContain("bloqueada");
    }
  });

  it("cartera en la red esperada: sesión conectada con la cuenta", async () => {
    carteraFeliz("0x7a69"); // 31337
    const r = await conectarCartera();
    expect(r.estado).toBe("conectada");
    if (r.estado === "conectada") {
      expect(r.cuenta.toLowerCase()).toBe(CUENTA.toLowerCase());
      expect(r.chainId).toBe(CHAIN_ID_ESPERADO);
    }
  });
});
