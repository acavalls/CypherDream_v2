// @vitest-environment node
// Integración opcional con Kubo/Cluster reales (T034). Si los servicios no
// responden en una sonda corta, el bloque se salta con este motivo: requiere
// `docker compose up -d kubo ipfs-cluster`. Nunca genera ni descarga 5 GB: usa
// un fichero sintético pequeño y partSizeBytes reducido.
import { describe, expect, it } from "vitest";
import { create as createKuboRpc } from "kubo-rpc-client";
import { createClusterClient } from "./cluster-client";
import { buildNonce, decryptPart, encryptPart, importKeyRaw } from "./dataset-crypto";
import { publishDataset, type DatasetEncryptor } from "./dataset-pipeline";
import { InMemoryJobStore } from "./job-store";
import { createKuboClient } from "./kubo-client";

const KUBO_URL = process.env.KUBO_URL ?? "http://127.0.0.1:5001/api/v0";
const CLUSTER_URL = process.env.CLUSTER_URL ?? "http://127.0.0.1:9094";

async function probe(url: string, init: RequestInit): Promise<boolean> {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(1_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const kuboUp = await probe(`${KUBO_URL}/id`, { method: "POST" });
const clusterUp = await probe(`${CLUSTER_URL}/health`, { method: "GET" });
const servicesUp = kuboUp && clusterUp;

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

describe.skipIf(!servicesUp)("storage integration (Kubo + Cluster)", () => {
  it("publishes, verifies the manifest and decrypts every part", async () => {
    const kubo = createKuboClient({ url: KUBO_URL });
    const cluster = createClusterClient({ baseUrl: CLUSTER_URL });
    const store = new InMemoryJobStore();

    let activeKey: CryptoKey | null = null;
    let activeIv: Uint8Array | null = null;
    const encryptor: DatasetEncryptor = {
      async init(keyRaw, ivBase) {
        activeKey = await importKeyRaw(keyRaw);
        activeIv = ivBase;
      },
      async encrypt(index, plaintext) {
        if (!activeKey || !activeIv) {
          throw new Error("Encryptor not initialized.");
        }
        return encryptPart(activeKey, buildNonce(activeIv, index), plaintext);
      },
    };

    const original = "hello integration dataset";
    const file = new File([new TextEncoder().encode(original)], "integration.txt", {
      lastModified: 1,
    });

    const result = await publishDataset(
      { file, seed: "integration-seed", partSizeBytes: 5 },
      { kubo, cluster, store, encryptor },
      { onProgress: () => {}, onStatus: () => {}, onError: () => {} }
    );

    expect(result.anchored).toBe(true);

    const raw = createKuboRpc({ url: KUBO_URL });
    const names: string[] = [];
    for await (const entry of raw.ls(result.directoryCid)) {
      names.push(entry.name);
    }
    expect(names).toContain("manifest.json");
    expect(names).toContain("part_0000.txt");

    const manifestChunks: Uint8Array[] = [];
    for await (const chunk of raw.cat(
      `${result.directoryCid}/manifest.json`
    )) {
      manifestChunks.push(chunk);
    }
    const manifestText = new TextDecoder().decode(concat(manifestChunks));
    const manifest = JSON.parse(manifestText);
    expect(manifest.seed).toBe("integration-seed");
    expect(manifestText).not.toContain(result.keyHex);
    expect(manifestText).not.toContain(result.ivBaseHex);

    const key = await importKeyRaw(hexToBytes(result.keyHex));
    const ivBase = hexToBytes(result.ivBaseHex);
    const parts: Uint8Array[] = [];
    for (let index = 0; index < manifest.encryption.partCount; index += 1) {
      const name = `part_${String(index).padStart(4, "0")}.txt`;
      const chunks: Uint8Array[] = [];
      for await (const chunk of raw.cat(`${result.directoryCid}/${name}`)) {
        chunks.push(chunk);
      }
      parts.push(await decryptPart(key, buildNonce(ivBase, index), concat(chunks)));
    }
    expect(new TextDecoder().decode(concat(parts))).toBe(original);

    const status = await cluster.status(result.directoryCid);
    expect(status.cid).toBe(result.directoryCid);
  });
});
