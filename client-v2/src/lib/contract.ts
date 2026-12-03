import { BrowserProvider, Contract, JsonRpcSigner } from "ethers";
import abi from "./marketplace-abi.json";

// Instance of the modernized Marketplace contract (Phase 1, spec 012).
// The address is set by environment (VITE_CONTRACT_ADDRESS): the one
// printed by `npm run deploy` in blockchain/.

export const CONTRACT_ADDRESS: string =
  import.meta.env.VITE_CONTRACT_ADDRESS ?? "";

export function contractConfigured(): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS);
}

export function createContract(provider: BrowserProvider): Contract {
  if (!contractConfigured()) {
    throw new Error(
      "Contract address not configured (VITE_CONTRACT_ADDRESS)."
    );
  }
  return new Contract(CONTRACT_ADDRESS, abi, provider);
}

export function createSignedContract(signer: JsonRpcSigner): Contract {
  if (!contractConfigured()) {
    throw new Error(
      "Contract address not configured (VITE_CONTRACT_ADDRESS)."
    );
  }
  return new Contract(CONTRACT_ADDRESS, abi, signer);
}
