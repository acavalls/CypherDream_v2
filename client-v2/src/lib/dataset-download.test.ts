// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { bytes32ToBase58 } from "./cid";
import {
  buildNonce,
  encryptPart,
  importKeyRaw,
  partName,
} from "./dataset-crypto";
import { buildManifest } from "./dataset-manifest";
import { downloadDataset } from "./dataset-download";
import type { DownloadSink } from "./download-sink";

const DIGEST = new Uint8Array(32).map((_, index) => (index + 1) & 0xff);
const DATASET_ID = `0x${Array.from(DIGEST, (value) =>
  value.toString(16).padStart(2, "0")
).join("")}`;
const DIRECTORY_CID = bytes32ToBase58(DIGEST);

const KEY_RAW = new Uint8Array(32).map((_, index) => (index + 7) & 0xff);
const IV_BASE = new Uint8Array(16).map((_, index) => (index + 3) & 0xff);
const PART_SIZE = 5;
const PLAINTEXTS = [
  new TextEncoder().encode("hello"),
  new TextEncoder().encode("world"),
];
const PLAINTEXT_BYTES = PLAINTEXTS.reduce(
  (total, part) => total + part.length,
  0
);
const MANIFEST = buildManifest({
  seed: "seller-seed-1",
  partCount: PLAINTEXTS.length,
  plaintextBytes: PLAINTEXT_BYTES,
  partSizeBytes: PART_SIZE,
});

async function ciphertexts(): Promise<Record<string, Uint8Array>> {
  const key = await importKeyRaw(KEY_RAW);
  const output: Record<string, Uint8Array> = {};
  for (let index = 0; index < PLAINTEXTS.length; index += 1) {
    output[partName(index)] = await encryptPart(
      key,
      buildNonce(IV_BASE, index),
      PLAINTEXTS[index]
    );
  }
  return output;
}

function fakeSink() {
  const written: Uint8Array[] = [];
  let closed = false;
  let aborted = false;
  const sink: DownloadSink = {
    method: "native",
    usesMemoryFallback: false,
    write: vi.fn(async (chunk: Uint8Array) => {
      written.push(Uint8Array.from(chunk));
    }),
    close: vi.fn(async () => {
      closed = true;
    }),
    abort: vi.fn(async () => {
      aborted = true;
    }),
  };
  return { sink, written, isClosed: () => closed, isAborted: () => aborted };
}

describe("downloadDataset (FR-012/FR-015, A-19)", () => {
  it("reads, decrypts and writes every part byte by byte", async () => {
    const parts = await ciphertexts();
    const order: string[] = [];
    const kubo = {
      readFile: vi.fn(async (_cid: string, name: string) => {
        order.push(`read:${name}`);
        if (name === "manifest.json") {
          return new TextEncoder().encode(JSON.stringify(MANIFEST));
        }
        return parts[name];
      }),
    };
    const { sink, written, isClosed } = fakeSink();
    const sinkFactory = vi.fn(async () => sink);

    const result = await downloadDataset(
      {
        datasetId: DATASET_ID,
        key: Uint8Array.from(KEY_RAW),
        ivBase: Uint8Array.from(IV_BASE),
        fileName: "dataset.bin",
      },
      { kubo, sinkFactory }
    );

    expect(result.partCount).toBe(2);
    expect(result.bytesWritten).toBe(PLAINTEXT_BYTES);
    expect(result.method).toBe("native");

    const expected = new Uint8Array(PLAINTEXT_BYTES);
    let offset = 0;
    for (const part of PLAINTEXTS) {
      expected.set(part, offset);
      offset += part.length;
    }
    const actual = new Uint8Array(PLAINTEXT_BYTES);
    offset = 0;
    for (const chunk of written) {
      actual.set(chunk, offset);
      offset += chunk.length;
    }
    expect(actual).toEqual(expected);
    expect(isClosed()).toBe(true);

    expect(kubo.readFile).toHaveBeenCalledWith(DIRECTORY_CID, "manifest.json");
    expect(kubo.readFile).toHaveBeenCalledWith(DIRECTORY_CID, partName(0));
    expect(kubo.readFile).toHaveBeenCalledWith(DIRECTORY_CID, partName(1));
    expect(sinkFactory).toHaveBeenCalledWith({ suggestedName: "dataset.bin" });

    // One part in flight: the second part is read only after the first
    // part has been decrypted and written.
    expect(order).toEqual([
      "read:manifest.json",
      `read:${partName(0)}`,
      `read:${partName(1)}`,
    ]);
  });

  it("wipes the key and the IV after finishing", async () => {
    const parts = await ciphertexts();
    const kubo = {
      readFile: vi.fn(async (_cid: string, name: string) =>
        name === "manifest.json"
          ? new TextEncoder().encode(JSON.stringify(MANIFEST))
          : parts[name]
      ),
    };
    const { sink } = fakeSink();
    const key = Uint8Array.from(KEY_RAW);
    const ivBase = Uint8Array.from(IV_BASE);

    await downloadDataset(
      { datasetId: DATASET_ID, key, ivBase, fileName: "dataset.bin" },
      { kubo, sinkFactory: async () => sink }
    );

    expect(Array.from(key)).toEqual(new Array(32).fill(0));
    expect(Array.from(ivBase)).toEqual(new Array(16).fill(0));
  });

  it("rejects an invalid manifest before opening the sink", async () => {
    const kubo = {
      readFile: vi.fn(async () => new TextEncoder().encode("{}")),
    };
    const sinkFactory = vi.fn();

    await expect(
      downloadDataset(
        {
          datasetId: DATASET_ID,
          key: Uint8Array.from(KEY_RAW),
          ivBase: Uint8Array.from(IV_BASE),
          fileName: "dataset.bin",
        },
        { kubo, sinkFactory }
      )
    ).rejects.toThrow(/schemaVersion/i);
    expect(sinkFactory).not.toHaveBeenCalled();
  });

  it("rejects a malformed dataset identifier", async () => {
    await expect(
      downloadDataset(
        {
          datasetId: "0x1234",
          key: Uint8Array.from(KEY_RAW),
          ivBase: Uint8Array.from(IV_BASE),
          fileName: "dataset.bin",
        },
        { kubo: { readFile: vi.fn() } }
      )
    ).rejects.toThrow(/64 hexadecimal/i);
  });
});
