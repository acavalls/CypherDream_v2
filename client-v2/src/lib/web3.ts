import { BrowserProvider, Eip1193Provider, JsonRpcSigner } from "ethers";

// A-18 (spec 012, FR-012/FR-013): la conexión de cartera GESTIONA sus
// fallos y verifica la red. Los tres fallos dan estados explícitos y
// dejan la aplicación en modo lectura; nada queda sin capturar
// (getWeb3.js:8-33 del legado dejaba el rechazo sin captura).

// Red esperada por entorno (plan.md decisión 8): Hardhat local por
// defecto (31337); Sepolia (11155111) cuando toque.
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

export async function connectWallet(): Promise<WalletConnectionState> {
  if (!walletAvailable()) {
    return {
      state: "no-wallet",
      message:
        "No se detecta cartera en el navegador. Instala una cartera (por ejemplo, MetaMask) para operar; mientras tanto puedes navegar en modo lectura.",
    };
  }
  const provider = new BrowserProvider(window.ethereum as Eip1193Provider);
  try {
    const accounts: string[] = await provider.send("eth_requestAccounts", []);
    const signer = await provider.getSigner();
    const chainId = await provider.getNetwork().then((n) => n.chainId);
    if (chainId !== EXPECTED_CHAIN_ID) {
      return {
        state: "wrong-network",
        message: `La cartera está conectada a la red ${chainId}, pero la aplicación espera la red ${EXPECTED_CHAIN_ID}. Cambia de red en tu cartera: la escritura queda bloqueada hasta entonces.`,
        chainId,
        expected: EXPECTED_CHAIN_ID,
      };
    }
    return {
      state: "connected",
      provider,
      signer,
      account: accounts[0],
      chainId,
    };
  } catch (error) {
    const code = (error as { code?: string | number }).code;
    if (code === 4001 || code === "ACTION_REJECTED") {
      return {
        state: "permission-rejected",
        message:
          "Has rechazado la conexión con tu cartera. Puedes seguir navegando en modo lectura; pulsa «Conectar cartera» cuando quieras operar.",
      };
    }
    return {
      state: "permission-rejected",
      message: `La conexión con la cartera falló: ${
        error instanceof Error ? error.message : String(error)
      }. Sigue navegando en modo lectura.`,
    };
  }
}
