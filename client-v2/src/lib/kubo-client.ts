// Adaptador de Kubo (S-07) sobre kubo-rpc-client y el proxy /kubo
// (contracts/client-dataset.md §4.1; FR-013, P17). Construye el directorio de
// forma incremental con MFS y usa timeouts con AbortSignal en cada operación.
import { create as createKuboRpc } from "kubo-rpc-client";
import {
  DIRECTORY_TIMEOUT_MS,
  HEALTH_TIMEOUT_MS,
  PART_UPLOAD_TIMEOUT_MS,
  STAT_TIMEOUT_MS,
  TimeoutError,
  withTimeout,
} from "./dataset-config";
import { READ_TIMEOUT_MS } from "./delivery-config";

export interface DirectoryEntry {
  name: string;
  cid: string;
  size: number;
}

export interface KuboClient {
  health(): Promise<void>;
  ensureDirectory(path: string): Promise<void>;
  // Returns the CID of the written part so the job can verify it on resume
  // with blockAvailable (FR-016). MFS files.write returns void, so the adapter
  // resolves it with files.stat(path, { hash: true }).
  writePart(path: string, bytes: Uint8Array): Promise<string>;
  writeManifest(path: string, json: Uint8Array): Promise<void>;
  directoryCid(path: string): Promise<string>;
  blockAvailable(cid: string): Promise<boolean>;
  removeDirectory(path: string): Promise<void>;
  // S-05 download: list a dataset directory and read one link at a time so
  // only a single part is in flight (FR-015).
  listDirectory(cid: string): Promise<DirectoryEntry[]>;
  readFile(cid: string, name: string): Promise<Uint8Array>;
}

interface RpcOptions {
  signal?: AbortSignal;
  parents?: boolean;
  create?: boolean;
  hash?: boolean;
  recursive?: boolean;
}

interface RpcCid {
  toString(): string;
}

export interface KuboRpcLike {
  id(options?: RpcOptions): Promise<unknown>;
  version(options?: RpcOptions): Promise<unknown>;
  files: {
    mkdir(path: string, options?: RpcOptions): Promise<void>;
    write(
      path: string,
      content: Uint8Array,
      options?: RpcOptions
    ): Promise<void>;
    stat(
      path: string,
      options?: RpcOptions
    ): Promise<{ cid: RpcCid }>;
    rm(path: string, options?: RpcOptions): Promise<void>;
  };
  block: {
    stat(cid: string, options?: RpcOptions): Promise<unknown>;
  };
  ls(
    cid: string,
    options?: RpcOptions
  ): AsyncIterable<{ name?: string; cid: RpcCid; size?: number }>;
  cat(path: string, options?: RpcOptions): AsyncIterable<Uint8Array>;
}

export interface KuboClientOptions {
  url?: string | URL;
  client?: KuboRpcLike;
}

function defaultKuboUrl(): string {
  if (typeof location !== "undefined" && location.origin) {
    return new URL("/kubo/api/v0", location.origin).toString();
  }
  return "http://127.0.0.1:5001/api/v0";
}

function isNotFound(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const status = (error as { status?: unknown }).status;
  if (status === 404) {
    return true;
  }
  const message = (error as { message?: unknown }).message;
  return (
    typeof message === "string" &&
    /not found|no such file|does not exist|blockstore: block not found/i.test(
      message
    )
  );
}

export function createKuboClient(
  options: KuboClientOptions = {}
): KuboClient {
  const rpc =
    options.client ??
    (createKuboRpc({
      url: options.url ?? defaultKuboUrl(),
    }) as unknown as KuboRpcLike);

  return {
    async health(): Promise<void> {
      await withTimeout(
        (signal) => rpc.id({ signal }),
        HEALTH_TIMEOUT_MS,
        "Kubo health check"
      );
    },

    async ensureDirectory(path: string): Promise<void> {
      await withTimeout(
        (signal) => rpc.files.mkdir(path, { parents: true, signal }),
        DIRECTORY_TIMEOUT_MS,
        `Kubo mkdir ${path}`
      );
    },

    async writePart(path: string, bytes: Uint8Array): Promise<string> {
      await withTimeout(
        (signal) =>
          rpc.files.write(path, bytes, { create: true, parents: true, signal }),
        PART_UPLOAD_TIMEOUT_MS,
        `Kubo write ${path}`
      );
      const stat = await withTimeout(
        (signal) => rpc.files.stat(path, { hash: true, signal }),
        STAT_TIMEOUT_MS,
        `Kubo stat ${path}`
      );
      return stat.cid.toString();
    },

    async writeManifest(path: string, json: Uint8Array): Promise<void> {
      await withTimeout(
        (signal) =>
          rpc.files.write(path, json, { create: true, parents: true, signal }),
        DIRECTORY_TIMEOUT_MS,
        `Kubo manifest ${path}`
      );
    },

    async directoryCid(path: string): Promise<string> {
      const stat = await withTimeout(
        (signal) => rpc.files.stat(path, { hash: true, signal }),
        DIRECTORY_TIMEOUT_MS,
        `Kubo stat ${path}`
      );
      return stat.cid.toString();
    },

    async blockAvailable(cid: string): Promise<boolean> {
      try {
        await withTimeout(
          (signal) => rpc.block.stat(cid, { signal }),
          STAT_TIMEOUT_MS,
          `Kubo block ${cid}`
        );
        return true;
      } catch (error) {
        if (error instanceof TimeoutError) {
          throw error;
        }
        if (isNotFound(error)) {
          return false;
        }
        throw error;
      }
    },

    async removeDirectory(path: string): Promise<void> {
      await withTimeout(
        (signal) => rpc.files.rm(path, { recursive: true, signal }),
        DIRECTORY_TIMEOUT_MS,
        `Kubo rm ${path}`
      );
    },

    async listDirectory(cid: string): Promise<DirectoryEntry[]> {
      return withTimeout(
        async (signal) => {
          const entries: DirectoryEntry[] = [];
          for await (const entry of rpc.ls(cid, { signal })) {
            entries.push({
              name: String(entry.name ?? ""),
              cid: entry.cid.toString(),
              size: Number(entry.size ?? 0),
            });
          }
          return entries;
        },
        READ_TIMEOUT_MS,
        `Kubo ls ${cid}`
      );
    },

    async readFile(cid: string, name: string): Promise<Uint8Array> {
      return withTimeout(
        async (signal) => {
          const chunks: Uint8Array[] = [];
          let total = 0;
          for await (const chunk of rpc.cat(`${cid}/${name}`, { signal })) {
            const bytes =
              chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
            chunks.push(bytes);
            total += bytes.length;
          }
          const output = new Uint8Array(total);
          let offset = 0;
          for (const chunk of chunks) {
            output.set(chunk, offset);
            offset += chunk.length;
          }
          return output;
        },
        READ_TIMEOUT_MS,
        `Kubo cat ${cid}/${name}`
      );
    },
  };
}
