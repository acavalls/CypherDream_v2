// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PART_SIZE_BYTES } from "./dataset-config";
import {
  buildNonce,
  decryptPart,
  encryptPart,
  generateKeyIv,
  partName,
  splitRanges,
} from "./dataset-crypto";

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

describe("splitRanges (FR-003, frozen recipe)", () => {
  it("uses 30,000,000 bytes by default", () => {
    expect(PART_SIZE_BYTES).toBe(30_000_000);
    const ranges = splitRanges(30_000_001);
    expect(ranges).toEqual([
      { index: 0, start: 0, end: 30_000_000, length: 30_000_000 },
      { index: 1, start: 30_000_000, end: 30_000_001, length: 1 },
    ]);
  });

  it("honours a reduced part size with a smaller last part", () => {
    const ranges = splitRanges(10, 4);
    expect(ranges.map((range) => range.length)).toEqual([4, 4, 2]);
    expect(ranges.map((range) => range.start)).toEqual([0, 4, 8]);
    expect(ranges.map((range) => range.end)).toEqual([4, 8, 10]);
  });

  it("produces one part when the file is smaller than a part", () => {
    expect(splitRanges(3, 4)).toEqual([
      { index: 0, start: 0, end: 3, length: 3 },
    ]);
  });

  it("rejects an empty file", () => {
    expect(() => splitRanges(0)).toThrow();
  });

  it("rejects invalid sizes and part sizes", () => {
    expect(() => splitRanges(-1)).toThrow();
    expect(() => splitRanges(1.5, 4)).toThrow();
    expect(() => splitRanges(10, 0)).toThrow();
    expect(() => splitRanges(10, -4)).toThrow();
  });

  it("rejects more than 2^32-1 parts", () => {
    expect(() => splitRanges(0x1_0000_0000 * 4, 4)).toThrow();
  });
});

describe("partName (FR-004, thresholds 10/100/1000)", () => {
  it("formats 0-based names with a minimum of four digits", () => {
    expect(partName(0)).toBe("part_0000.txt");
    expect(partName(9)).toBe("part_0009.txt");
    expect(partName(10)).toBe("part_0010.txt");
    expect(partName(11)).toBe("part_0011.txt");
    expect(partName(99)).toBe("part_0099.txt");
    expect(partName(100)).toBe("part_0100.txt");
    expect(partName(101)).toBe("part_0101.txt");
    expect(partName(999)).toBe("part_0999.txt");
    expect(partName(1000)).toBe("part_1000.txt");
    expect(partName(1001)).toBe("part_1001.txt");
  });

  it("rejects negative, fractional or out-of-range indices", () => {
    expect(() => partName(-1)).toThrow();
    expect(() => partName(1.5)).toThrow();
    expect(() => partName(0x1_0000_0000)).toThrow();
  });
});

describe("buildNonce (contract §3.1, FR-010)", () => {
  const ivBase = hexToBytes("000102030405060708090a0b0c0d0e0f");

  it("derives the deterministic nonce examples of the contract", () => {
    expect(Array.from(buildNonce(ivBase, 0))).toEqual(
      Array.from(hexToBytes("000102030405060708090a0b00000000"))
    );
    expect(Array.from(buildNonce(ivBase, 1))).toEqual(
      Array.from(hexToBytes("000102030405060708090a0b00000001"))
    );
    expect(Array.from(buildNonce(ivBase, 2))).toEqual(
      Array.from(hexToBytes("000102030405060708090a0b00000002"))
    );
    expect(Array.from(buildNonce(ivBase, 0x01020304))).toEqual(
      Array.from(hexToBytes("000102030405060708090a0b01020304"))
    );
  });

  it("reserves the last four bytes of the base IV", () => {
    const plain = buildNonce(ivBase, 9);
    const alteredReserved = buildNonce(
      hexToBytes("000102030405060708090a0bffffffff"),
      9
    );
    expect(plain).toEqual(alteredReserved);
  });

  it("is unique per index and rejects invalid inputs", () => {
    expect(buildNonce(ivBase, 1)).not.toEqual(buildNonce(ivBase, 2));
    expect(() => buildNonce(new Uint8Array(15), 0)).toThrow();
    expect(() => buildNonce(ivBase, -1)).toThrow();
    expect(() => buildNonce(ivBase, 0x1_0000_0000)).toThrow();
  });
});

describe("AES-256-GCM per part (FR-009, contract §3.2)", () => {
  it("returns ciphertext || tag with len = plaintext + 16 and decrypts back", async () => {
    const { key, ivBase } = await generateKeyIv();
    const plaintext = new TextEncoder().encode("hello biological dataset");
    const ciphertext = await encryptPart(
      key,
      buildNonce(ivBase, 0),
      plaintext
    );
    expect(ciphertext.length).toBe(plaintext.length + 16);
    await expect(
      decryptPart(key, buildNonce(ivBase, 0), ciphertext)
    ).resolves.toEqual(plaintext);
  });

  it("fails when the ciphertext or the tag is altered", async () => {
    const { key, ivBase } = await generateKeyIv();
    const nonce = buildNonce(ivBase, 7);
    const plaintext = new TextEncoder().encode("tamper me");
    const ciphertext = await encryptPart(key, nonce, plaintext);

    const corruptedTag = ciphertext.slice();
    corruptedTag[corruptedTag.length - 1] ^= 0x01;
    await expect(decryptPart(key, nonce, corruptedTag)).rejects.toThrow();

    const corruptedBody = ciphertext.slice();
    corruptedBody[0] ^= 0x01;
    await expect(decryptPart(key, nonce, corruptedBody)).rejects.toThrow();
  });
});

describe("generateKeyIv (FR-007, FR-010, SC-006)", () => {
  it("generates a 32-byte key and a 16-byte base IV", async () => {
    const { key, keyRaw, ivBase } = await generateKeyIv();
    expect(keyRaw).toHaveLength(32);
    expect(ivBase).toHaveLength(16);
    expect(key.algorithm).toMatchObject({ name: "AES-GCM", length: 256 });
  });

  it("differs between publications (not derived from the seed)", async () => {
    const first = await generateKeyIv();
    const second = await generateKeyIv();
    expect(Buffer.from(first.keyRaw).equals(Buffer.from(second.keyRaw))).toBe(
      false
    );
    expect(Buffer.from(first.ivBase).equals(Buffer.from(second.ivBase))).toBe(
      false
    );
  });
});
