import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { BrowserProvider, JsonRpcSigner } from "ethers";
import { conectarCartera, EstadoConexion } from "@/lib/web3";

// Sesión de cartera de la aplicación (A-18 corregido: los tres fallos
// dan estado explícito y la aplicación queda en modo lectura; nada
// bloquea la navegación).

interface Sesion {
  estado: EstadoConexion["estado"];
  mensaje: string | null;
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  cuenta: string | null;
  puedeEscribir: boolean;
  reintentar: () => void;
}

const SesionContext = createContext<Sesion | null>(null);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [conexion, setConexion] = useState<EstadoConexion | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    conectarCartera().then((r) => {
      if (vigente) setConexion(r);
    });
    return () => {
      vigente = false;
    };
  }, [intento]);

  const reintentar = useCallback(() => setIntento((n) => n + 1), []);

  const sesion: Sesion = {
    estado: conexion ? conexion.estado : "sin-cartera",
    mensaje: conexion && "mensaje" in conexion ? conexion.mensaje : null,
    provider: conexion && conexion.estado === "conectada" ? conexion.provider : null,
    signer: conexion && conexion.estado === "conectada" ? conexion.signer : null,
    cuenta: conexion && conexion.estado === "conectada" ? conexion.cuenta : null,
    puedeEscribir: conexion?.estado === "conectada",
    reintentar,
  };

  return <SesionContext.Provider value={sesion}>{children}</SesionContext.Provider>;
}

export function useSesion(): Sesion {
  const sesion = useContext(SesionContext);
  if (!sesion) {
    throw new Error("useSesion debe usarse dentro de SesionProvider");
  }
  return sesion;
}
