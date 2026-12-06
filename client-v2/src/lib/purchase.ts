import { SigningKey, Transaction, type Provider } from "ethers";
import type { IndexedDataset } from "./catalog-api";

// S-03 purchase helpers (decision A-04 and A-02/P4).
//
// A-04: the amount is the integer wei price and the index must agree with
// the chain (owner, active flag and price) before signing. The contract is
// the last line of defence; this only avoids a pointless wallet prompt.
//
// A-02/P4: the buyer's ECIES public key is recovered from the signature of
// its own purchase transaction. The legacy client stored it as hex WITHOUT
// the 0x prefix (GenomicsForm.js:263), format the delivery phase (S-05)
// consumes.

export interface ChainDatasetState {
  owner: string;
  priceWei: bigint;
  active: boolean;
}

export type DatasetConsistency =
  | { ok: true; valueWei: bigint }
  | { ok: false; reason: string };

function sameAddress(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

export function checkDatasetConsistency(
  index: IndexedDataset | null,
  chain: ChainDatasetState
): DatasetConsistency {
  if (!index) {
    return { ok: false, reason: "This dataset is not indexed yet. Reload and try again." };
  }
  if (index.active !== chain.active) {
    return {
      ok: false,
      reason:
        "The index and the chain disagree about the dataset state. Reload and try again.",
    };
  }
  if (!sameAddress(index.owner, chain.owner)) {
    return {
      ok: false,
      reason:
        "The index and the chain disagree about the dataset owner. Reload and try again.",
    };
  }
  let indexPrice: bigint;
  try {
    indexPrice = BigInt(index.priceWei);
  } catch {
    return { ok: false, reason: "The index returned an invalid price." };
  }
  if (indexPrice !== chain.priceWei) {
    return {
      ok: false,
      reason:
        "The index and the chain disagree about the dataset price. Reload and try again.",
    };
  }
  return { ok: true, valueWei: chain.priceWei };
}

/**
 * Recover the uncompressed hex public key (without 0x) from a signed
 * transaction. Rebuilding the transaction lets ethers compute the unsigned
 * hash, the same trick the legacy client used with web3 (RN-21).
 */
export function publicKeyFromSignedTransaction(
  tx: {
    type?: number | null;
    nonce?: number | null;
    gasLimit?: bigint | null;
    gasPrice?: bigint | null;
    maxFeePerGas?: bigint | null;
    maxPriorityFeePerGas?: bigint | null;
    to?: string | null;
    value?: bigint | null;
    data?: string | null;
    chainId?: bigint | number | null;
    accessList?: unknown;
    signature: unknown;
  },
  fallbackChainId?: bigint | number | null
): string {
  if (!tx.signature) {
    throw new Error("The purchase transaction has no signature.");
  }
  // A-56: the chain id must always take part in the unsigned hash. Some
  // browser providers return `chainId: null`, and omitting it recovers a
  // valid-looking key that is not the signer's (delivery would then
  // encrypt to a key nobody controls). Fail loud instead of guessing.
  const chainId = tx.chainId ?? fallbackChainId;
  if (chainId === undefined || chainId === null) {
    throw new Error(
      "The purchase transaction is missing its chain id; cannot recover the buyer's public key."
    );
  }
  const rebuilt = Transaction.from({
    type: tx.type ?? undefined,
    nonce: tx.nonce ?? undefined,
    gasLimit: tx.gasLimit ?? undefined,
    gasPrice: tx.gasPrice ?? undefined,
    maxFeePerGas: tx.maxFeePerGas ?? undefined,
    maxPriorityFeePerGas: tx.maxPriorityFeePerGas ?? undefined,
    to: tx.to ?? undefined,
    value: tx.value ?? undefined,
    data: tx.data ?? undefined,
    chainId,
    accessList: (tx.accessList ?? undefined) as never,
    signature: tx.signature as never,
  });
  const publicKey = SigningKey.recoverPublicKey(
    rebuilt.unsignedHash,
    tx.signature as never
  );
  return publicKey.replace(/^0x/, "").toLowerCase();
}

export async function recoverPublicKeyFromTransaction(
  provider: Provider,
  txHash: string
): Promise<string> {
  const tx = await provider.getTransaction(txHash);
  if (!tx) {
    throw new Error("The purchase transaction was not found.");
  }
  const network = await provider.getNetwork();
  return publicKeyFromSignedTransaction(tx, tx.chainId ?? network.chainId);
}
