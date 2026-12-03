import { BrowserProvider, Contract, JsonRpcSigner } from "ethers";
import abi from "./marketplace-abi.json";

// Instancia del contrato Marketplace modernizado (Fase 1, spec 012).
// La dirección se fija por entorno (VITE_DIRECCION_CONTRATO): es la que
// imprime `npm run deploy` en blockchain/.

export const DIRECCION_CONTRATO: string =
  import.meta.env.VITE_DIRECCION_CONTRATO ?? "";

export function contratoConfigurado(): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(DIRECCION_CONTRATO);
}

export function crearContrato(provider: BrowserProvider): Contract {
  if (!contratoConfigurado()) {
    throw new Error(
      "Dirección del contrato no configurada (VITE_DIRECCION_CONTRATO)."
    );
  }
  return new Contract(DIRECCION_CONTRATO, abi, provider);
}

export function crearContratoFirmado(signer: JsonRpcSigner): Contract {
  if (!contratoConfigurado()) {
    throw new Error(
      "Dirección del contrato no configurada (VITE_DIRECCION_CONTRATO)."
    );
  }
  return new Contract(DIRECCION_CONTRATO, abi, signer);
}
