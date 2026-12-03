import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { BrowserProvider, JsonRpcSigner } from "ethers";
import { connectWallet, WalletConnectionState } from "@/lib/web3";

// Sesión de cartera de la aplicación (A-18 corregido: los tres fallos
// dan estado explícito y la aplicación queda en modo lectura; nada
// bloquea la navegación).

interface Session {
  state: WalletConnectionState["state"];
  message: string | null;
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  account: string | null;
  canWrite: boolean;
  retry: () => void;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<WalletConnectionState | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let vigente = true;
    connectWallet().then((r) => {
      if (vigente) setConnection(r);
    });
    return () => {
      vigente = false;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const session: Session = {
    state: connection ? connection.state : "no-wallet",
    message: connection && "message" in connection ? connection.message : null,
    provider:
      connection && connection.state === "connected" ? connection.provider : null,
    signer: connection && connection.state === "connected" ? connection.signer : null,
    account:
      connection && connection.state === "connected" ? connection.account : null,
    canWrite: connection?.state === "connected",
    retry,
  };

  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession debe usarse dentro de SessionProvider");
  }
  return session;
}
