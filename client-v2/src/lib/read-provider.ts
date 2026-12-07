import { Contract, JsonRpcProvider } from "ethers";
import abi from "./marketplace-abi.json";
import { CONTRACT_ADDRESS, contractConfigured } from "./contract";

// S-09 (P11, FR-008): the pause notice must also be visible in read-only
// mode (no wallet). `session.provider` only exists with a connected wallet,
// so the pause state is read through a public JSON-RPC provider.
// No new dependencies: `ethers.JsonRpcProvider` is already available.

export const DEFAULT_READ_RPC_URL = "http://127.0.0.1:8545";

export function readRpcUrl(): string {
  return import.meta.env.VITE_RPC_URL || DEFAULT_READ_RPC_URL;
}

let readProvider: JsonRpcProvider | null = null;

export function getReadProvider(): JsonRpcProvider {
  if (!readProvider) {
    readProvider = new JsonRpcProvider(readRpcUrl());
  }
  return readProvider;
}

export function createReadOnlyContract(): Contract {
  if (!contractConfigured()) {
    throw new Error(
      "Contract address not configured (VITE_CONTRACT_ADDRESS)."
    );
  }
  return new Contract(CONTRACT_ADDRESS, abi, getReadProvider());
}
