import { verifyMessage, Wallet } from "ethers";
import { describe, expect, it } from "vitest";
import { hashMetadata as hashFromMetadata } from "./catalog-metadata";
import { SEX_CODES } from "./catalog-metadata";
import {
  canonicalEvent,
  hashMetadata,
  signCatalogEvent,
  type CatalogEvent,
} from "./catalog-events";

const METADATA = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: SEX_CODES[0],
} as const;

const wallet = new Wallet(`0x${"59".repeat(32)}`);

function buildEvent(overrides: Partial<CatalogEvent> = {}): CatalogEvent {
  return {
    idempotencyKey: "11111111-1111-4111-8111-111111111111",
    type: "PUBLISHED",
    datasetId: `0x${"11".repeat(32)}`,
    owner: wallet.address.toLowerCase(),
    priceWei: "70000000000000000",
    active: true,
    metadata: METADATA,
    metadataHash: hashMetadata(METADATA as CatalogEvent["metadata"]),
    blockNumber: 42,
    transactionIndex: 3,
    logIndex: 7,
    txHash: `0x${"22".repeat(32)}`,
    ...overrides,
  };
}

describe("canonicalEvent", () => {
  it("serializes the fixed field order with newlines", () => {
    expect(canonicalEvent(buildEvent())).toBe(
      [
        "cypherdream-catalog-v1",
        "idempotencyKey:11111111-1111-4111-8111-111111111111",
        "type:PUBLISHED",
        `datasetId:0x${"11".repeat(32)}`,
        `owner:${wallet.address.toLowerCase()}`,
        "priceWei:70000000000000000",
        "active:true",
        `metadataHash:${hashMetadata(METADATA as CatalogEvent["metadata"])}`,
        "blockNumber:42",
        "transactionIndex:3",
        "logIndex:7",
        `txHash:0x${"22".repeat(32)}`,
      ].join("\n")
    );
  });

  it("renders inactive events as false", () => {
    const canonical = canonicalEvent(
      buildEvent({
        type: "REMOVED",
        active: false,
        metadata: null,
        metadataHash: "",
        priceWei: "0",
      })
    );
    expect(canonical).toContain("\nactive:false\n");
    expect(canonical).toContain("\npriceWei:0\n");
  });

  it("changes when any signed field changes", () => {
    const base = canonicalEvent(buildEvent());
    expect(
      canonicalEvent(buildEvent({ txHash: `0x${"33".repeat(32)}` }))
    ).not.toBe(base);
    expect(canonicalEvent(buildEvent({ priceWei: "1" }))).not.toBe(base);
  });
});

describe("signCatalogEvent", () => {
  it("signs the canonical string so the owner is recovered (EIP-191)", async () => {
    const event = buildEvent();
    const signature = await signCatalogEvent(wallet, event);
    expect(verifyMessage(canonicalEvent(event), signature).toLowerCase()).toBe(
      wallet.address.toLowerCase()
    );
  });

  it("delegates to the signer with the canonical string", async () => {
    const event = buildEvent();
    let seen = "";
    const signer = {
      async signMessage(message: string) {
        seen = message;
        return "0xdeadbeef";
      },
    };
    await signCatalogEvent(signer, event);
    expect(seen).toBe(canonicalEvent(event));
  });
});

describe("hashMetadata re-export", () => {
  it("matches the value from catalog-metadata", () => {
    expect(hashMetadata(METADATA as CatalogEvent["metadata"])).toBe(
      hashFromMetadata(METADATA as CatalogEvent["metadata"])
    );
  });
});
