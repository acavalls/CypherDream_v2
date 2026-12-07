import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { BrowserProvider, Eip1193Provider, JsonRpcSigner } from "ethers";
import {
  connectWallet,
  refreshWalletConnection,
  WalletConnectionState,
} from "@/lib/web3";

// Wallet session of the application (A-18 fixed: the three failures
// yield explicit states and the application stays in read-only mode;
// nothing blocks navigation).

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

  // A-50: follow the wallet when the user switches account or network instead
  // of keeping the session anchored to the account read on first load.
  useEffect(() => {
    const ethereum =
      typeof window !== "undefined"
        ? (window.ethereum as
            | (Eip1193Provider & {
                on?: (event: string, listener: () => void) => void;
                removeListener?: (event: string, listener: () => void) => void;
              })
            | undefined)
        : undefined;
    if (!ethereum?.on) return;
    let active = true;
    const refresh = () => {
      refreshWalletConnection().then((r) => {
        if (active) setConnection(r);
      });
    };
    ethereum.on("accountsChanged", refresh);
    ethereum.on("chainChanged", refresh);
    return () => {
      active = false;
      ethereum.removeListener?.("accountsChanged", refresh);
      ethereum.removeListener?.("chainChanged", refresh);
    };
  }, []);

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
    throw new Error("useSession must be used within SessionProvider");
  }
  return session;
}
