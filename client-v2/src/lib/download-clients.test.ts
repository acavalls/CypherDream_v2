// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => {
  const rpc = {
    id: vi.fn(),
    version: vi.fn(),
    ls: vi.fn(),
    cat: vi.fn(),
    files: {
      mkdir: vi.fn(),
      write: vi.fn(),
      stat: vi.fn(),
      rm: vi.fn(),
    },
    block: { stat: vi.fn() },
  };
  return { rpc, create: vi.fn(() => rpc) };
});

vi.mock("kubo-rpc-client", () => ({ create: hoisted.create }));

import { createKuboClient } from "./kubo-client";

async function* entries() {
  yield { name: "manifest.json", cid: { toString: () => "bafymanifest" }, size: 2 };
  yield {
    name: "part_0000.txt",
    cid: { toString: () => "bafypart0" },
    size: 3,
  };
}

async function* chunks() {
  yield new Uint8Array([1, 2]);
  yield new Uint8Array([3, 4, 5]);
}

afterEach(() => {
  vi.clearAllMocks();
});

beforeEach(() => {
  hoisted.rpc.ls.mockImplementation(() => entries());
  hoisted.rpc.cat.mockImplementation(() => chunks());
});

describe("KuboClient download reads (FR-015)", () => {
  it("lists a dataset directory with name, cid and size", async () => {
    const kubo = createKuboClient({ url: "http://example/api/v0" });
    const listing = await kubo.listDirectory("bafydir");

    expect(listing).toEqual([
      { name: "manifest.json", cid: "bafymanifest", size: 2 },
      { name: "part_0000.txt", cid: "bafypart0", size: 3 },
    ]);
    expect(hoisted.rpc.ls).toHaveBeenCalledWith(
      "bafydir",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("reads one link and concatenates its chunks", async () => {
    const kubo = createKuboClient({ url: "http://example/api/v0" });
    const bytes = await kubo.readFile("bafydir", "part_0000.txt");

    expect(Array.from(bytes)).toEqual([1, 2, 3, 4, 5]);
    expect(hoisted.rpc.cat).toHaveBeenCalledWith(
      "bafydir/part_0000.txt",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });
});
