import { BrowserProvider, JsonRpcSigner, Eip1193Provider } from "ethers";

// A-18 (spec 012, FR-012/FR-013): la conexión de cartera GESTIONA sus
// fallos y verifica la red. Los tres fallos dan estados explícitos y
// dejan la aplicación en modo lectura; nada queda sin capturar
// (getWeb3.js:8-33 del legado dejaba el rechazo sin captura).

// Red esperada por entorno (plan.md decisión 8): Hardhat local por
// defecto (31337); Sepolia (11155111) cuando toque.
export const CHAIN_ID_ESPERADO = BigInt(
  import.meta.env.VITE_CHAIN_ID ?? "31337"
);

export type EstadoConexion =
  | { estado: "sin-cartera"; mensaje: string }
  | { estado: "permiso-rechazado"; mensaje: string }
  | {
      estado: "red-incorrecta";
      mensaje: string;
      chainId: bigint;
      esperada: bigint;
    }
  | {
      estado: "conectada";
      provider: BrowserProvider;
      signer: JsonRpcSigner;
      cuenta: string;
      chainId: bigint;
    };

export function carteraDisponible(): boolean {
  return typeof window !== "undefined" && !!window.ethereum;
}

export async function conectarCartera(): Promise<EstadoConexion> {
  if (!carteraDisponible()) {
    return {
      estado: "sin-cartera",
      mensaje:
        "No se detecta cartera en el navegador. Instala una cartera (por ejemplo, MetaMask) para operar; mientras tanto puedes navegar en modo lectura.",
    };
  }
  const provider = new BrowserProvider(window.ethereum as Eip1193Provider);
  try {
    const cuentas: string[] = await provider.send("eth_requestAccounts", []);
    const signer = await provider.getSigner();
    const chainId = await provider.getNetwork().then((n) => n.chainId);
    if (chainId !== CHAIN_ID_ESPERADO) {
      return {
        estado: "red-incorrecta",
        mensaje: `La cartera está conectada a la red ${chainId}, pero la aplicación espera la red ${CHAIN_ID_ESPERADO}. Cambia de red en tu cartera: la escritura queda bloqueada hasta entonces.`,
        chainId,
        esperada: CHAIN_ID_ESPERADO,
      };
    }
    return {
      estado: "conectada",
      provider,
      signer,
      cuenta: cuentas[0],
      chainId,
    };
  } catch (error) {
    const code = (error as { code?: string | number }).code;
    if (code === 4001 || code === "ACTION_REJECTED") {
      return {
        estado: "permiso-rechazado",
        mensaje:
          "Has rechazado la conexión con tu cartera. Puedes seguir navegando en modo lectura; pulsa «Conectar cartera» cuando quieras operar.",
      };
    }
    return {
      estado: "permiso-rechazado",
      mensaje: `La conexión con la cartera falló: ${
        error instanceof Error ? error.message : String(error)
      }. Sigue navegando en modo lectura.`,
    };
  }
}
