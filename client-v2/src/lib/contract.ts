import { BrowserProvider, Contract, JsonRpcSigner } from "ethers";
import abi from "./marketplace-abi.json";

// Instancia del contrato Marketplace modernizado (Fase 1, spec 012).
// La dirección se fija por entorno (VITE_CONTRACT_ADDRESS): es la que
// imprime `npm run deploy` en blockchain/.

export const CONTRACT_ADDRESS: string =
  import.meta.env.VITE_CONTRACT_ADDRESS ?? "";

export function contractConfigured(): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS);
}

export function createContract(provider: BrowserProvider): Contract {
  if (!contractConfigured()) {
    throw new Error(
      "Dirección del contrato no configurada (VITE_CONTRACT_ADDRESS)."
    );
  }
  return new Contract(CONTRACT_ADDRESS, abi, provider);
}

export function createSignedContract(signer: JsonRpcSigner): Contract {
  if (!contractConfigured()) {
    throw new Error(
      "Dirección del contrato no configurada (VITE_CONTRACT_ADDRESS)."
    );
  }
  return new Contract(CONTRACT_ADDRESS, abi, signer);
}
