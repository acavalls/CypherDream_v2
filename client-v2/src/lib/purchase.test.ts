import { Transaction, Wallet } from "ethers";
import { describe, expect, it } from "vitest";
import {
  checkDatasetConsistency,
  publicKeyFromSignedTransaction,
} from "./purchase";
import type { IndexedDataset } from "./catalog-api";

const OWNER = `0x${"ab".repeat(20)}`;
const OTHER = `0x${"cd".repeat(20)}`;

function indexed(overrides: Partial<IndexedDataset> = {}): IndexedDataset {
  return {
    id: `0x${"11".repeat(32)}`,
    owner: OWNER,
    priceWei: "70000000000000000",
    active: true,
    metadata: {},
    stateBlock: 1,
    stateLogIndex: 0,
    ...overrides,
  };
}

describe("checkDatasetConsistency (A-04)", () => {
  it("accepts an index that agrees with the chain and returns the wei value", () => {
    const result = checkDatasetConsistency(indexed(), {
      owner: OWNER,
      priceWei: 70_000_000_000_000_000n,
      active: true,
    });
    expect(result).toEqual({ ok: true, valueWei: 70_000_000_000_000_000n });
  });

  it("blocks a missing index entry", () => {
    const result = checkDatasetConsistency(null, {
      owner: OWNER,
      priceWei: 1n,
      active: true,
    });
    expect(result.ok).toBe(false);
  });

  it("blocks an owner mismatch", () => {
    const result = checkDatasetConsistency(indexed({ owner: OTHER }), {
      owner: OWNER,
      priceWei: 70_000_000_000_000_000n,
      active: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("owner");
  });

  it("blocks an active-flag mismatch", () => {
    const result = checkDatasetConsistency(indexed({ active: false }), {
      owner: OWNER,
      priceWei: 70_000_000_000_000_000n,
      active: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("state");
  });

  it("blocks a price mismatch so the client never signs a divergent amount", () => {
    const result = checkDatasetConsistency(indexed({ priceWei: "1" }), {
      owner: OWNER,
      priceWei: 70_000_000_000_000_000n,
      active: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("price");
  });
});

describe("publicKeyFromSignedTransaction (A-02/RN-21)", () => {
  it("recovers the signer public key as hex without 0x", async () => {
    const wallet = new Wallet(
      "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
    );
    const raw = await wallet.signTransaction({
      to: wallet.address,
      value: 1n,
      nonce: 3,
      gasLimit: 21_000n,
      maxFeePerGas: 1_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      chainId: 31337,
      type: 2,
    });
    const tx = Transaction.from(raw);

    const publicKey = publicKeyFromSignedTransaction(tx);

    expect(publicKey).toBe(wallet.signingKey.publicKey.replace(/^0x/, "").toLowerCase());
    expect(publicKey.startsWith("0x")).toBe(false);
  });

  it("uses the fallback chain id when the provider response omits it (A-56)", async () => {
    const wallet = new Wallet(
      "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
    );
    const raw = await wallet.signTransaction({
      to: wallet.address,
      value: 1n,
      nonce: 3,
      gasLimit: 21_000n,
      maxFeePerGas: 1_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      chainId: 31337,
      type: 2,
    });
    const signed = Transaction.from(raw);
    // Simulates a browser provider that returns `chainId: null`.
    const response = {
      type: signed.type,
      nonce: signed.nonce,
      gasLimit: signed.gasLimit,
      gasPrice: signed.gasPrice,
      maxFeePerGas: signed.maxFeePerGas,
      maxPriorityFeePerGas: signed.maxPriorityFeePerGas,
      to: signed.to,
      value: signed.value,
      data: signed.data,
      chainId: null,
      accessList: signed.accessList,
      signature: signed.signature,
    };

    const publicKey = publicKeyFromSignedTransaction(response, 31337);

    expect(publicKey).toBe(
      wallet.signingKey.publicKey.replace(/^0x/, "").toLowerCase()
    );
  });

  it("refuses to recover a key without any chain id (A-56)", async () => {
    const wallet = new Wallet(
      "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
    );
    const raw = await wallet.signTransaction({
      to: wallet.address,
      value: 1n,
      nonce: 3,
      gasLimit: 21_000n,
      maxFeePerGas: 1_000_000_000n,
      maxPriorityFeePerGas: 1_000_000_000n,
      chainId: 31337,
      type: 2,
    });
    const signed = Transaction.from(raw);

    expect(() =>
      publicKeyFromSignedTransaction(
        { chainId: null, signature: signed.signature },
        undefined
      )
    ).toThrow(/chain id/i);
  });

  it("throws when the transaction has no signature", () => {
    expect(() =>
      publicKeyFromSignedTransaction({ signature: null })
    ).toThrow();
  });
});
