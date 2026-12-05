import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Wallet } from "ethers";
import { createPool } from "../src/db.js";
import { applyEvent, readDataset } from "../src/events.js";
import { createServer } from "../src/server.js";
import { canonicalEvent, hashMetadata } from "../src/canonical.js";
import { RpcUnavailableError, VerificationError } from "../src/verify.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(here, "../migrations/001_init.sql");
const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgres://demo:demo@127.0.0.1:5432/indice";

const GENOMICS = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: {
    system: "http://hl7.org/fhir/administrative-gender",
    code: "female",
    display: "Female",
  },
};

let pool = null;
let schema = null;
let databaseReady = false;
let skipReason = "PostgreSQL no disponible";

async function setupDatabase() {
  const probe = createPool(databaseUrl, {
    connectionTimeoutMillis: 1500,
    max: 1,
  });
  try {
    await probe.query("SELECT 1");
    schema = `catalog_test_${process.pid}_${Date.now()}`;
    await probe.query(`CREATE SCHEMA ${schema}`);
  } catch (error) {
    skipReason = `PostgreSQL no disponible: ${error.message}`;
    return;
  } finally {
    await probe.end().catch(() => {});
  }

  pool = createPool(databaseUrl, {
    options: `-c search_path=${schema}`,
    max: 1,
  });
  try {
    await pool.query(await readFile(migrationPath, "utf8"));
    databaseReady = true;
  } catch (error) {
    skipReason = `No se pudo migrar el esquema de test: ${error.message}`;
    await pool.end().catch(() => {});
    pool = null;
  }
}

await setupDatabase();

after(async () => {
  if (pool) await pool.end().catch(() => {});
  if (schema) {
    const cleanup = createPool(databaseUrl, { max: 1 });
    try {
      await cleanup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    } finally {
      await cleanup.end().catch(() => {});
    }
  }
});

beforeEach(async () => {
  if (!databaseReady) return;
  await pool.query("TRUNCATE datasets, catalog_events");
});

function dbTest(name, fn) {
  test(name, { skip: databaseReady ? false : skipReason }, fn);
}

function makeEvent(wallet, overrides = {}) {
  const known = {
    idempotencyKey: randomUUID(),
    type: "PUBLISHED",
    datasetId: `0x${"11".repeat(32)}`,
    owner: wallet.address.toLowerCase(),
    priceWei: "70000000000000000",
    active: true,
    metadata: GENOMICS,
    metadataHash: hashMetadata(GENOMICS),
    blockNumber: 1,
    transactionIndex: 0,
    logIndex: 0,
    txHash: `0x${"22".repeat(32)}`,
  };
  const event = { ...known, ...overrides };
  if (overrides.metadata !== undefined && overrides.metadataHash === undefined) {
    event.metadataHash =
      overrides.metadata === null ? "" : hashMetadata(overrides.metadata);
  }
  return event;
}

async function signedBody(wallet, event) {
  return {
    event,
    signature: await wallet.signMessage(canonicalEvent(event)),
  };
}

async function withServer(verifier, run) {
  const server = createServer({ pool, verifier });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function postEvent(base, body) {
  return fetch(`${base}/catalog-api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const acceptAll = { verifyEvent: async () => {} };

test("GET /catalog-api/health responde ok", async () => {
  await withServer(acceptAll, async (base) => {
    const response = await fetch(`${base}/catalog-api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  });
});

test("rechaza una firma inválida con 401", async () => {
  const owner = Wallet.createRandom();
  const other = Wallet.createRandom();
  const event = makeEvent(owner);
  const body = await signedBody(other, event);
  await withServer(acceptAll, async (base) => {
    const response = await postEvent(base, body);
    assert.equal(response.status, 401);
  });
});

test("rechaza un evento mal formado con 400", async () => {
  const wallet = Wallet.createRandom();
  const event = makeEvent(wallet, { priceWei: "1.5" });
  const body = await signedBody(wallet, event);
  await withServer(acceptAll, async (base) => {
    const response = await postEvent(base, body);
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(payload.error, "invalid event");
    assert.ok(Array.isArray(payload.details));
  });
});

test("devuelve 422 cuando la verificación on-chain falla", async () => {
  const wallet = Wallet.createRandom();
  const body = await signedBody(wallet, makeEvent(wallet));
  const rejecting = {
    verifyEvent: async () => {
      throw new VerificationError("no coincide");
    },
  };
  await withServer(rejecting, async (base) => {
    const response = await postEvent(base, body);
    assert.equal(response.status, 422);
  });
});

test("devuelve 503 cuando el RPC no está disponible", async () => {
  const wallet = Wallet.createRandom();
  const body = await signedBody(wallet, makeEvent(wallet));
  const unavailable = {
    verifyEvent: async () => {
      throw new RpcUnavailableError("sin RPC");
    },
  };
  await withServer(unavailable, async (base) => {
    const response = await postEvent(base, body);
    assert.equal(response.status, 503);
  });
});

test("rechaza un cuerpo mayor de 64 KB con 413", async () => {
  const wallet = Wallet.createRandom();
  const event = makeEvent(wallet);
  const body = {
    event,
    signature: await wallet.signMessage(canonicalEvent(event)),
    padding: "x".repeat(70 * 1024),
  };
  await withServer(acceptAll, async (base) => {
    const response = await postEvent(base, body);
    assert.equal(response.status, 413);
  });
});

dbTest("la migración crea las tablas del índice", async () => {
  const { rows } = await pool.query(
    `SELECT table_name FROM information_schema.tables
      WHERE table_schema = current_schema()
        AND table_name IN ('datasets', 'catalog_events')`
  );
  const names = rows.map((row) => row.table_name).sort();
  assert.deepEqual(names, ["catalog_events", "datasets"]);
});

dbTest("aplica PUBLISHED y lo lee por GET, de forma idempotente", async () => {
  const wallet = Wallet.createRandom();
  const event = makeEvent(wallet);
  const body = await signedBody(wallet, event);

  await withServer(acceptAll, async (base) => {
    const first = await postEvent(base, body);
    assert.equal(first.status, 200);
    assert.deepEqual(await first.json(), {
      applied: true,
      duplicate: false,
      ignored: false,
    });

    const dataset = await fetch(
      `${base}/catalog-api/datasets/${event.datasetId}`
    );
    assert.equal(dataset.status, 200);
    const payload = await dataset.json();
    assert.equal(payload.id, event.datasetId);
    assert.equal(payload.owner, event.owner);
    assert.equal(payload.priceWei, event.priceWei);
    assert.equal(payload.active, true);
    assert.deepEqual(payload.metadata, GENOMICS);
    assert.equal(payload.stateBlock, 1);
    assert.equal(payload.stateLogIndex, 0);

    const duplicate = await postEvent(base, body);
    assert.equal(duplicate.status, 200);
    assert.deepEqual(await duplicate.json(), {
      applied: false,
      duplicate: true,
      ignored: false,
    });
  });

  const { rows } = await pool.query("SELECT count(*) FROM catalog_events");
  assert.equal(Number(rows[0].count), 1);
});

dbTest("un evento antiguo solo actualiza metadatos si son más nuevos", async () => {
  const wallet = Wallet.createRandom();
  const priceEvent = makeEvent(wallet, {
    type: "PRICE_UPDATED",
    priceWei: "50000000000000000",
    active: true,
    metadata: null,
    blockNumber: 10,
    transactionIndex: 0,
    logIndex: 5,
    txHash: `0x${"33".repeat(32)}`,
  });
  const newer = await applyEvent(pool, priceEvent);
  assert.deepEqual(newer, {
    applied: true,
    duplicate: false,
    ignored: false,
  });

  const stalePublish = makeEvent(wallet, {
    blockNumber: 5,
    logIndex: 1,
    txHash: `0x${"44".repeat(32)}`,
  });
  const stale = await applyEvent(pool, stalePublish);
  assert.deepEqual(stale, {
    applied: false,
    duplicate: false,
    ignored: true,
  });

  const dataset = await readDataset(pool, stalePublish.datasetId);
  assert.equal(dataset.priceWei, "50000000000000000");
  assert.deepEqual(dataset.metadata, GENOMICS);
  assert.equal(dataset.stateBlock, 10);
  assert.equal(dataset.stateLogIndex, 5);

  const tooOldPublish = makeEvent(wallet, {
    blockNumber: 4,
    logIndex: 0,
    metadata: {
      ...GENOMICS,
      format: "BAM",
    },
    txHash: `0x${"55".repeat(32)}`,
  });
  const tooOld = await applyEvent(pool, tooOldPublish);
  assert.deepEqual(tooOld, {
    applied: false,
    duplicate: false,
    ignored: true,
  });
  const unchanged = await readDataset(pool, stalePublish.datasetId);
  assert.deepEqual(unchanged.metadata, GENOMICS);
});

dbTest("devuelve 400 para id mal formado y 404 para id desconocido", async () => {
  await withServer(acceptAll, async (base) => {
    const malformed = await fetch(`${base}/catalog-api/datasets/0x1234`);
    assert.equal(malformed.status, 400);

    const unknown = await fetch(
      `${base}/catalog-api/datasets/0x${"99".repeat(32)}`
    );
    assert.equal(unknown.status, 404);
  });
});
