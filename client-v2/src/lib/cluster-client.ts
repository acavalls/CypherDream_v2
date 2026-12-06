// Adaptador del clúster IPFS (S-07) con fetch nativo sobre el proxy /cluster
// (contracts/client-dataset.md §4.2; FR-013, P17). HTTP plano, sin TLS y sin
// añadir el paquete abandonado de cliente de clúster.
import {
  HEALTH_TIMEOUT_MS,
  PIN_TIMEOUT_MS,
  STAT_TIMEOUT_MS,
  withTimeout,
} from "./dataset-config";

export type ClusterPinState =
  | "queued"
  | "pinning"
  | "pinned"
  | "unpinned"
  | "error"
  | (string & {});

export interface PinStatus {
  cid: string;
  status: ClusterPinState;
  name?: string;
  peers?: string[];
}

export interface ClusterClient {
  health(): Promise<void>;
  pinRecursive(cid: string): Promise<void>;
  status(cid: string): Promise<PinStatus>;
}

export interface ClusterClientOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
}

function defaultClusterBase(): string {
  return "/cluster";
}

async function responseError(
  response: Response,
  label: string
): Promise<Error> {
  const body = await response.text().catch(() => "");
  const error = new Error(
    `${label} failed with HTTP ${response.status}${
      body ? `: ${body.slice(0, 200)}` : ""
    }.`
  );
  return Object.assign(error, { status: response.status });
}

interface ClusterPinResponse {
  name?: string;
  peer_map?: Record<string, { status?: string }>;
}

function normalizePinStatus(
  cid: string,
  data: ClusterPinResponse
): PinStatus {
  const peerMap = data.peer_map ?? {};
  const states = Object.values(peerMap).map((peer) => peer.status ?? "");
  const status: ClusterPinState = states.includes("pinned")
    ? "pinned"
    : states.includes("pinning")
      ? "pinning"
      : states.includes("error")
        ? "error"
        : states.includes("queued")
          ? "queued"
          : "unpinned";
  return {
    cid,
    status,
    name: data.name,
    peers: Object.keys(peerMap),
  };
}

export function createClusterClient(
  options: ClusterClientOptions = {}
): ClusterClient {
  const base = (options.baseUrl ?? defaultClusterBase()).replace(/\/$/, "");
  const doFetch = options.fetch ?? fetch;

  return {
    async health(): Promise<void> {
      await withTimeout(
        async (signal) => {
          let response = await doFetch(`${base}/health`, { signal });
          if (response.status === 404) {
            response = await doFetch(`${base}/id`, { signal });
          }
          if (!response.ok) {
            throw await responseError(response, "Cluster health");
          }
          await response.text().catch(() => "");
        },
        HEALTH_TIMEOUT_MS,
        "Cluster health check"
      );
    },

    async pinRecursive(cid: string): Promise<void> {
      await withTimeout(
        async (signal) => {
          const response = await doFetch(
            `${base}/pins/${encodeURIComponent(cid)}?recursive=true`,
            { method: "POST", signal }
          );
          if (!response.ok) {
            throw await responseError(response, `Pin ${cid}`);
          }
          await response.text().catch(() => "");
        },
        PIN_TIMEOUT_MS,
        `Pin ${cid}`
      );
    },

    async status(cid: string): Promise<PinStatus> {
      return withTimeout(
        async (signal) => {
          const response = await doFetch(
            `${base}/pins/${encodeURIComponent(cid)}`,
            { signal }
          );
          if (response.status === 404) {
            return { cid, status: "unpinned" };
          }
          if (!response.ok) {
            throw await responseError(response, `Pin status ${cid}`);
          }
          const data = (await response.json()) as ClusterPinResponse;
          return normalizePinStatus(cid, data);
        },
        STAT_TIMEOUT_MS,
        `Pin status ${cid}`
      );
    },
  };
}
