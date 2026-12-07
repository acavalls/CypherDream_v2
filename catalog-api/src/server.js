import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { createPool } from "./db.js";
import { applyEvent, readDataset } from "./events.js";
import {
  validateEventShape,
  verifyOwnerSignature,
} from "./canonical.js";
import {
  createVerifier,
  RpcUnavailableError,
  VerificationError,
} from "./verify.js";
import { searchDatasets, SearchParamError } from "./search.js";

const MAX_BODY_BYTES = 64 * 1024;
const DATASET_ID_PATTERN = /^0x[0-9a-fA-F]{64}$/;

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let exceeded = false;
    req.on("data", (chunk) => {
      if (exceeded) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        exceeded = true;
        reject(new HttpError(413, "request body exceeds 64 KB"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (exceeded) return;
      if (size === 0) {
        reject(new HttpError(400, "request body is required"));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new HttpError(400, "request body must be valid JSON"));
      }
    });
    req.on("error", (error) => reject(error));
  });
}

function normalizeForStorage(event) {
  return {
    ...event,
    datasetId: event.datasetId.toLowerCase(),
    owner: event.owner.toLowerCase(),
    txHash: event.txHash.toLowerCase(),
  };
}

async function handleEvent(req, res, deps) {
  const body = await readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "body must be an object with event and signature");
  }
  const { event, signature } = body;
  if (typeof signature !== "string" || signature.length === 0) {
    throw new HttpError(400, "signature is required");
  }
  const shapeErrors = validateEventShape(event);
  if (shapeErrors.length > 0) {
    throw new HttpError(400, "invalid event", shapeErrors);
  }
  if (!verifyOwnerSignature(event, signature)) {
    throw new HttpError(401, "signature does not match the event owner");
  }

  const normalized = normalizeForStorage(event);
  try {
    await deps.verifier.verifyEvent(normalized);
  } catch (error) {
    if (error instanceof VerificationError) {
      throw new HttpError(422, error.message);
    }
    if (error instanceof RpcUnavailableError) {
      throw new HttpError(503, error.message);
    }
    throw error;
  }

  const result = await applyEvent(deps.pool, normalized);
  sendJson(res, 200, result);
}

async function handleDataset(res, rawId, deps) {
  if (!DATASET_ID_PATTERN.test(rawId ?? "")) {
    throw new HttpError(400, "dataset id must be 0x followed by 64 hex digits");
  }
  const dataset = await readDataset(deps.pool, rawId.toLowerCase());
  if (!dataset) {
    throw new HttpError(404, "dataset is not indexed");
  }
  sendJson(res, 200, dataset);
}

export function createServer(deps) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const { pathname } = url;

      if (req.method === "GET" && pathname === "/catalog-api/health") {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === "POST" && pathname === "/catalog-api/events") {
        await handleEvent(req, res, deps);
        return;
      }

      if (req.method === "GET" && pathname === "/catalog-api/datasets") {
        const result = await searchDatasets(deps.pool, url.searchParams);
        sendJson(res, 200, result);
        return;
      }

      const datasetMatch = pathname.match(/^\/catalog-api\/datasets\/([^/]+)$/);
      if (req.method === "GET" && datasetMatch) {
        await handleDataset(res, decodeURIComponent(datasetMatch[1]), deps);
        return;
      }

      throw new HttpError(404, "route not found");
    } catch (error) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (error instanceof HttpError) {
        const payload = { error: error.message };
        if (error.details) payload.details = error.details;
        sendJson(res, error.status, payload);
        return;
      }
      if (error instanceof SearchParamError) {
        sendJson(res, 400, { error: error.message });
        return;
      }
      console.error("catalog-api: error no controlado", error);
      sendJson(res, 500, { error: "internal error" });
    }
  });
}

function lazyVerifier() {
  let verifier;
  return {
    async verifyEvent(event) {
      if (!verifier) {
        verifier = createVerifier({
          rpcUrl: config.rpcUrl,
          marketplaceAddress: config.marketplaceAddress,
          artifactPath: config.artifactPath,
          chainId: config.chainId,
        });
      }
      return verifier.verifyEvent(event);
    },
  };
}

export function start() {
  const pool = createPool(config.databaseUrl);
  const server = createServer({ pool, verifier: lazyVerifier() });
  server.listen(config.port, "127.0.0.1", () => {
    console.log(`Índice del catálogo escuchando en 127.0.0.1:${config.port}`);
  });
  return server;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  start();
}
