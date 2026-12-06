// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => {
  const rpc = {
    id: vi.fn(),
    version: vi.fn(),
    files: {
      mkdir: vi.fn(),
      write: vi.fn(),
      stat: vi.fn(),
      rm: vi.fn(),
    },
    block: {
      stat: vi.fn(),
    },
  };
  return { rpc, create: vi.fn(() => rpc) };
});

vi.mock("kubo-rpc-client", () => ({ create: hoisted.create }));

import { create as createKuboRpc } from "kubo-rpc-client";
import { createClusterClient } from "./cluster-client";
import { createKuboClient } from "./kubo-client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("KuboClient adapter (FR-013, P17)", () => {
  beforeEach(() => {
    hoisted.rpc.id.mockResolvedValue({});
    hoisted.rpc.files.mkdir.mockResolvedValue(undefined);
    hoisted.rpc.files.write.mockResolvedValue(undefined);
    hoisted.rpc.files.stat.mockResolvedValue({
      cid: { toString: () => "bafypart" },
    });
    hoisted.rpc.files.rm.mockResolvedValue(undefined);
    hoisted.rpc.block.stat.mockResolvedValue({ size: 1 });
  });

  it("creates the RPC client against the /kubo base URL", () => {
    createKuboClient({ url: "http://localhost:5173/kubo/api/v0" });
    expect(createKuboRpc).toHaveBeenCalledWith({
      url: "http://localhost:5173/kubo/api/v0",
    });
  });

  it("probes health with an AbortSignal", async () => {
    const kubo = createKuboClient({ url: "http://example/api/v0" });
    await kubo.health();
    expect(hoisted.rpc.id).toHaveBeenCalledWith(
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("builds the directory with MFS mkdir/write/stat", async () => {
    const kubo = createKuboClient({ url: "http://example/api/v0" });
    await kubo.ensureDirectory("/dataset-1");
    expect(hoisted.rpc.files.mkdir).toHaveBeenCalledWith(
      "/dataset-1",
      expect.objectContaining({
        parents: true,
        signal: expect.any(AbortSignal),
      })
    );

    const bytes = new Uint8Array([1, 2, 3]);
    const cid = await kubo.writePart("/dataset-1/part_0000.txt", bytes);
    expect(hoisted.rpc.files.write).toHaveBeenCalledWith(
      "/dataset-1/part_0000.txt",
      bytes,
      expect.objectContaining({
        create: true,
        parents: true,
        signal: expect.any(AbortSignal),
      })
    );
    expect(hoisted.rpc.files.stat).toHaveBeenCalledWith(
      "/dataset-1/part_0000.txt",
      expect.objectContaining({ hash: true, signal: expect.any(AbortSignal) })
    );
    expect(cid).toBe("bafypart");

    await kubo.directoryCid("/dataset-1");
    expect(hoisted.rpc.files.stat).toHaveBeenCalledWith(
      "/dataset-1",
      expect.objectContaining({ hash: true })
    );
  });

  it("checks block availability and treats missing blocks as unavailable", async () => {
    const kubo = createKuboClient({ url: "http://example/api/v0" });
    expect(await kubo.blockAvailable("bafypart")).toBe(true);
    hoisted.rpc.block.stat.mockRejectedValueOnce(
      new Error("blockstore: block not found")
    );
    expect(await kubo.blockAvailable("bafymissing")).toBe(false);
  });

  it("removes the working directory recursively", async () => {
    const kubo = createKuboClient({ url: "http://example/api/v0" });
    await kubo.removeDirectory("/dataset-1");
    expect(hoisted.rpc.files.rm).toHaveBeenCalledWith(
      "/dataset-1",
      expect.objectContaining({ recursive: true })
    );
  });
});

describe("ClusterClient adapter (FR-013, P17)", () => {
  it("probes /health", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 200 }));
    const cluster = createClusterClient({
      baseUrl: "http://cluster.test",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await cluster.health();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://cluster.test/health",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("pins the directory recursively with POST", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 200 }));
    const cluster = createClusterClient({
      baseUrl: "http://cluster.test",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await cluster.pinRecursive("QmDirectory");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://cluster.test/pins/QmDirectory?recursive=true",
      expect.objectContaining({
        method: "POST",
        signal: expect.any(AbortSignal),
      })
    );
  });

  it("reads the pin status and normalizes pinned/pinning peers", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            name: "",
            peer_map: {
              peer1: { status: "pinned" },
              peer2: { status: "pinning" },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
    );
    const cluster = createClusterClient({
      baseUrl: "http://cluster.test",
      fetch: fetchMock as unknown as typeof fetch,
    });
    const status = await cluster.status("QmDirectory");
    expect(status).toEqual({
      cid: "QmDirectory",
      status: "pinned",
      name: "",
      peers: ["peer1", "peer2"],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://cluster.test/pins/QmDirectory",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("only talks to the cluster base, never to the legacy server port", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response("", { status: 200 })
    );
    const cluster = createClusterClient({
      baseUrl: "http://cluster.test",
      fetch: fetchMock as unknown as typeof fetch,
    });
    await cluster.health();
    await cluster.pinRecursive("QmDirectory");
    for (const call of fetchMock.mock.calls) {
      expect(String(call[0]).startsWith("http://cluster.test/")).toBe(true);
      expect(String(call[0])).not.toContain("3001");
    }
  });
});
