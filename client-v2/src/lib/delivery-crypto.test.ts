// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SigningKey } from "ethers";
import { decryptWithPrivateKey, encryptToPublicKey } from "./delivery-crypto";

// Fixed key material so the tests are deterministic in their inputs; the
// envelope itself is randomized (ephemeral key + GCM IV) by design.
const RECIPIENT_PRIVATE = `0x${"11".repeat(32)}`;
const OTHER_PRIVATE = `0x${"22".repeat(32)}`;
const RECIPIENT_PUBLIC = new SigningKey(RECIPIENT_PRIVATE).publicKey;

const IV_PLAINTEXT = new Uint8Array([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
]);
const KEY_PLAINTEXT = new Uint8Array(32).map((_, index) => index);

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

describe("delivery ECIES (FR-005, contracts/delivery-format.md)", () => {
  it("round-trips the IV and the key to the recipient", async () => {
    const ivEnvelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC,
      IV_PLAINTEXT
    );
    const keyEnvelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC,
      KEY_PLAINTEXT
    );

    expect(
      await decryptWithPrivateKey(RECIPIENT_PRIVATE, ivEnvelope)
    ).toEqual(IV_PLAINTEXT);
    expect(
      await decryptWithPrivateKey(RECIPIENT_PRIVATE, keyEnvelope)
    ).toEqual(KEY_PLAINTEXT);
  });

  it("accepts a public key without the 0x prefix", async () => {
    const envelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC.replace(/^0x/, ""),
      IV_PLAINTEXT
    );
    expect(
      await decryptWithPrivateKey(RECIPIENT_PRIVATE, envelope)
    ).toEqual(IV_PLAINTEXT);
  });

  it("produces a different envelope every time (random ephemeral key + IV)", async () => {
    const first = await encryptToPublicKey(RECIPIENT_PUBLIC, IV_PLAINTEXT);
    const second = await encryptToPublicKey(RECIPIENT_PUBLIC, IV_PLAINTEXT);
    expect(first).not.toBe(second);
  });

  it("fails with the wrong private key", async () => {
    const envelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC,
      KEY_PLAINTEXT
    );
    await expect(
      decryptWithPrivateKey(OTHER_PRIVATE, envelope)
    ).rejects.toThrow(/wrong key or corrupted/i);
  });

  it("fails when a ciphertext byte is tampered with", async () => {
    const envelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC,
      KEY_PLAINTEXT
    );
    const bytes = base64ToBytes(envelope);
    bytes[bytes.length - 1] ^= 0xff;
    await expect(
      decryptWithPrivateKey(RECIPIENT_PRIVATE, bytesToBase64(bytes))
    ).rejects.toThrow(/wrong key or corrupted/i);
  });

  it("rejects an unknown envelope version", async () => {
    const envelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC,
      IV_PLAINTEXT
    );
    const bytes = base64ToBytes(envelope);
    bytes[0] = 0x02;
    await expect(
      decryptWithPrivateKey(RECIPIENT_PRIVATE, bytesToBase64(bytes))
    ).rejects.toThrow(/unsupported delivery envelope version/i);
  });

  it("rejects an envelope that is too short", async () => {
    await expect(
      decryptWithPrivateKey(RECIPIENT_PRIVATE, bytesToBase64(new Uint8Array(10)))
    ).rejects.toThrow(/too short/i);
  });

  it("rejects an invalid recipient public key", async () => {
    await expect(
      encryptToPublicKey("0x1234", IV_PLAINTEXT)
    ).rejects.toThrow(/public key/i);
  });

  it("packs the documented layout (version, 65B public key, 12B IV)", async () => {
    const envelope = await encryptToPublicKey(
      RECIPIENT_PUBLIC,
      IV_PLAINTEXT
    );
    const bytes = base64ToBytes(envelope);
    expect(bytes[0]).toBe(1);
    expect(bytes[1]).toBe(4);
    expect(bytes.length).toBe(1 + 65 + 12 + IV_PLAINTEXT.length + 16);
  });
});
