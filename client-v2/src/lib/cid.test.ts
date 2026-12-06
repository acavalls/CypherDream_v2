// @vitest-environment node
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { base58btc } from "multiformats/bases/base58";
import { CID } from "multiformats/cid";
import { create as createDigest } from "multiformats/hashes/digest";
import { sha256, sha512 } from "multiformats/hashes/sha2";
import { base58ToBytes32, bytes32ToBase58, cidToDatasetId } from "./cid";

const ZERO = new Uint8Array(32);
const MAX = new Uint8Array(32).fill(0xff);
const ZERO_CID_V0 = "QmNLei78zWmzUdbeRB3CiUfAizWUrbeeZh5K1rhAQKCh51";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    ""
  );
}

describe("bytes32ToBase58 / base58ToBytes32 roundtrip (FR-001, A-25)", () => {
  it("roundtrips random digests exactly", () => {
    for (let index = 0; index < 20; index += 1) {
      const digest = new Uint8Array(randomBytes(32));
      expect(base58ToBytes32(bytes32ToBase58(digest))).toEqual(digest);
    }
  });

  it("roundtrips the zero and maximum digests", () => {
    expect(base58ToBytes32(bytes32ToBase58(ZERO))).toEqual(ZERO);
    expect(base58ToBytes32(bytes32ToBase58(MAX))).toEqual(MAX);
  });

  it("prefixes the SHA2-256 multihash 0x12 0x20", () => {
    const text = bytes32ToBase58(ZERO);
    const decoded = base58btc.baseDecode(text);
    expect(Array.from(decoded.slice(0, 2))).toEqual([0x12, 0x20]);
    expect(text).toBe(ZERO_CID_V0);
  });

  it("rejects digests that are not 32 bytes", () => {
    expect(() => bytes32ToBase58(new Uint8Array(31))).toThrow();
    expect(() => bytes32ToBase58(new Uint8Array(33))).toThrow();
  });

  it("rejects a multihash with the wrong prefix or length", () => {
    expect(() =>
      base58ToBytes32(
        base58btc.baseEncode(new Uint8Array([0x12, 0x21, ...ZERO]))
      )
    ).toThrow();
    expect(() =>
      base58ToBytes32(
        base58btc.baseEncode(
          new Uint8Array([0x12, 0x20, ...new Uint8Array(31)])
        )
      )
    ).toThrow();
    expect(() =>
      base58ToBytes32(
        base58btc.baseEncode(new Uint8Array([0x11, 0x20, ...ZERO]))
      )
    ).toThrow();
  });

  it("breaks the roundtrip when a character is altered", () => {
    const digest = new Uint8Array(randomBytes(32));
    const text = bytes32ToBase58(digest);
    const altered =
      text.slice(0, 3) +
      (text[3] === "a" ? "b" : "a") +
      text.slice(4);
    let recovered: Uint8Array | null = null;
    try {
      recovered = base58ToBytes32(altered);
    } catch {
      recovered = null;
    }
    expect(recovered).not.toEqual(digest);
  });
});

describe("cidToDatasetId (FR-002, decision 4)", () => {
  it("returns 0x + 64 hex from a known CIDv0", () => {
    expect(cidToDatasetId(ZERO_CID_V0)).toBe(`0x${"0".repeat(64)}`);
  });

  it("normalizes the equivalent CIDv1 to the same digest", () => {
    const multihash = createDigest(0x12, new Uint8Array(32).fill(7));
    const v0 = CID.createV0(multihash);
    const v1 = CID.createV1(0x70, multihash);
    expect(v1.toString()).not.toBe(v0.toString());
    expect(cidToDatasetId(v1.toString())).toBe(cidToDatasetId(v0.toString()));
    expect(cidToDatasetId(v0.toString())).toBe(`0x${toHex(multihash.digest)}`);
  });

  it("rejects a codec other than dag-pb", async () => {
    const multihash = await sha256.digest(new Uint8Array([1]));
    expect(() => cidToDatasetId(CID.createV1(0x55, multihash).toString())).toThrow();
  });

  it("rejects a hash other than SHA2-256", async () => {
    const multihash = await sha512.digest(new Uint8Array([1]));
    expect(() =>
      cidToDatasetId(CID.createV1(0x70, multihash).toString())
    ).toThrow();
  });

  it("rejects a digest whose length is not 32", () => {
    const multihash = createDigest(0x12, new Uint8Array(31));
    expect(() =>
      cidToDatasetId(CID.createV1(0x70, multihash).toString())
    ).toThrow();
  });
});
