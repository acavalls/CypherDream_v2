// API/index smoke validation for domain S-02 (catalog index).
// Specs: specs/002-catalogo (inverse) / specs/014-catalogo-publicacion-precio
// (target). Exercises the HTTP API against a DEDICATED PostgreSQL schema:
// health, publish, read, idempotency, out-of-order delivery, retry after the
// index is down, invalid signature and unknown dataset.
//
// The on-chain receipt is stubbed (the verifier accepts), so this script does
// NOT need a node or a deployed contract; it validates the index contract and
// ordering rules. A full on-chain run is covered by onchain-validation.cjs
// plus the UI kit.
//
// Usage:
//   DATABASE_URL=postgres://demo:demo@127.0.0.1:5432/indice \
//     node api-validation.cjs
//
// Requires PostgreSQL (docker compose up -d postgres) and `npm install` in
// catalog-api/. The script creates and drops its own schema.
const path = require("path");
const { ethers } = require(
  path.join(__dirname, "..", "..", "catalog-api", "node_modules", "ethers")
);

let passed = 0;
let failed = 0;
function report(id, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`ok - ${id}`);
  } else {
    failed += 1;
    console.log(`FAIL - ${id}${detail ? `: ${detail}` : ""}`);
  }
}

async function main() {
  const apiRoot = path.join(
    __dirname,
    "..",
    "..",
    "catalog-api",
    "src"
  );
  const { createPool } = await import(path.join(apiRoot, "db.js"));
  const { migrate } = await import(path.join(apiRoot, "migrate.js"));
  const { createServer } = await import(path.join(apiRoot, "server.js"));
  const { canonicalEvent, hashMetadata } = await import(
    path.join(apiRoot, "canonical.js")
  );

  const databaseUrl =
    process.env.DATABASE_URL ?? "postgres://demo:demo@127.0.0.1:5432/indice";
  const schema = `catalog_validation_${Date.now()}`;

  const probe = createPool(databaseUrl, { max: 1 });
  await probe.query(`CREATE SCHEMA ${schema}`);
  const pool = createPool(databaseUrl, {
    max: 1,
    options: `-c search_path=${schema}`,
  });
  await migrate(pool);
  console.log(`Validation schema ${schema}`);

  const wallet = new ethers.Wallet(`0x${"59".repeat(32)}`);
  const other = new ethers.Wallet(`0x${"58".repeat(32)}`);
  const ID = `0x${"d1".repeat(32)}`;
  const TX = `0x${"a1".repeat(32)}`;
  const METADATA = {
    schemaVersion: "1.0",
    type: "genomics",
    format: "VCF",
    sex: {
      system: "http://hl7.org/fhir/administrative-gender",
      code: "female",
      display: "Female",
    },
  };

  function buildEvent(overrides = {}) {
    const metadata =
      overrides.metadata === undefined ? METADATA : overrides.metadata;
    const event = {
      idempotencyKey: require("crypto").randomUUID(),
      type: "PUBLISHED",
      datasetId: ID,
      owner: wallet.address.toLowerCase(),
      priceWei: "70000000000000000",
      active: true,
      metadata,
      metadataHash: metadata === null ? "" : hashMetadata(metadata),
      blockNumber: 10,
      transactionIndex: 0,
      logIndex: 1,
      txHash: TX,
      ...overrides,
    };
    if (overrides.metadata !== undefined && overrides.metadataHash === undefined) {
      event.metadataHash = metadata === null ? "" : hashMetadata(metadata);
    }
    return event;
  }

  async function startServer() {
    const server = createServer({
      pool,
      verifier: { verifyEvent: async () => {} },
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    return { server, base: `http://127.0.0.1:${port}` };
  }

  async function post(base, event, signature) {
    const response = await fetch(`${base}/catalog-api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, signature }),
    });
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { status: response.status, body };
  }

  async function getDataset(base, id) {
    const response = await fetch(`${base}/catalog-api/datasets/${id}`);
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { status: response.status, body };
  }

  let current = await startServer();
  try {
    const health = await fetch(`${current.base}/catalog-api/health`);
    report("health responds ok", health.status === 200);

    const publish = buildEvent();
    const publishSignature = await wallet.signMessage(canonicalEvent(publish));
    const first = await post(current.base, publish, publishSignature);
    report(
      "a signed PUBLISHED event is applied",
      first.status === 200 && first.body?.applied === true
    );

    const read = await getDataset(current.base, ID);
    report(
      "GET /datasets/:id returns the indexed state",
      read.status === 200 &&
        read.body?.priceWei === publish.priceWei &&
        read.body?.active === true &&
        read.body?.metadata?.type === "genomics"
    );

    const duplicate = await post(current.base, publish, publishSignature);
    report(
      "the same idempotencyKey is a duplicate",
      duplicate.status === 200 && duplicate.body?.duplicate === true
    );

    const priceEvent = buildEvent({
      type: "PRICE_UPDATED",
      priceWei: "50000000000000000",
      metadata: null,
      blockNumber: 20,
      logIndex: 2,
      txHash: `0x${"a2".repeat(32)}`,
    });
    const priceResult = await post(
      current.base,
      priceEvent,
      await wallet.signMessage(canonicalEvent(priceEvent))
    );
    report(
      "a newer PRICE_UPDATED event is applied",
      priceResult.status === 200 && priceResult.body?.applied === true
    );

    const stale = buildEvent({
      blockNumber: 15,
      logIndex: 3,
      txHash: `0x${"a3".repeat(32)}`,
      metadata: { ...METADATA, format: "BAM" },
    });
    const staleResult = await post(
      current.base,
      stale,
      await wallet.signMessage(canonicalEvent(stale))
    );
    const afterStale = await getDataset(current.base, ID);
    report(
      "an older state event is ignored but refreshes metadata",
      staleResult.status === 200 &&
        staleResult.body?.ignored === true &&
        afterStale.body?.priceWei === "50000000000000000" &&
        afterStale.body?.metadata?.format === "BAM"
    );

    const invalidSignature = await post(
      current.base,
      buildEvent({ txHash: `0x${"a4".repeat(32)}` }),
      await other.signMessage("not the event")
    );
    report(
      "an invalid signature is rejected with 401",
      invalidSignature.status === 401
    );

    const unknown = await getDataset(current.base, `0x${"ff".repeat(32)}`);
    report("an unknown dataset returns 404", unknown.status === 404);

    // Index down: stop the server; the retry path is a later successful POST.
    await new Promise((resolve) => current.server.close(resolve));
    const downEvent = buildEvent({
      txHash: `0x${"a5".repeat(32)}`,
      blockNumber: 30,
      logIndex: 4,
    });
    const downSignature = await wallet.signMessage(canonicalEvent(downEvent));
    let downFailed = false;
    try {
      await post(current.base, downEvent, downSignature);
    } catch {
      downFailed = true;
    }
    report("with the index down the POST fails (outbox retries)", downFailed);

    current = await startServer();
    const retried = await post(current.base, downEvent, downSignature);
    report(
      "the retried POST succeeds without duplicating",
      retried.status === 200 && retried.body?.applied === true
    );
  } finally {
    await new Promise((resolve) => current.server.close(resolve)).catch(
      () => {}
    );
    await pool.end().catch(() => {});
    await probe.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await probe.end().catch(() => {});
  }

  console.log(`S-02 API smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
