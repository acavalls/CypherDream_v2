// API/index smoke validation for domain S-03 (purchase consumption of the
// index). Specs: specs/003-compra-custodia-pago (inverse) /
// specs/015-compra-custodia-pago (target).
//
// The purchase reads identifier, owner, price (integer wei) and active flag
// from GET /catalog-api/datasets/:id and then compares them with the chain
// (A-04). This script validates that projection against a DEDICATED
// PostgreSQL schema with a stubbed verifier; it does not need a node or a
// deployed contract.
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
  const apiRoot = path.join(__dirname, "..", "..", "catalog-api", "src");
  const { createPool } = await import(path.join(apiRoot, "db.js"));
  const { migrate } = await import(path.join(apiRoot, "migrate.js"));
  const { createServer } = await import(path.join(apiRoot, "server.js"));
  const { canonicalEvent, hashMetadata } = await import(
    path.join(apiRoot, "canonical.js")
  );

  const databaseUrl =
    process.env.DATABASE_URL ?? "postgres://demo:demo@127.0.0.1:5432/indice";
  const schema = `purchase_validation_${Date.now()}`;

  const probe = createPool(databaseUrl, { max: 1 });
  await probe.query(`CREATE SCHEMA ${schema}`);
  const pool = createPool(databaseUrl, {
    max: 1,
    options: `-c search_path=${schema}`,
  });
  await migrate(pool);
  console.log(`Validation schema ${schema}`);

  const wallet = new ethers.Wallet(`0x${"59".repeat(32)}`);
  const ID = `0x${"d1".repeat(32)}`;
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

  const event = {
    idempotencyKey: require("crypto").randomUUID(),
    type: "PUBLISHED",
    datasetId: ID,
    owner: wallet.address.toLowerCase(),
    priceWei: "70000000000000000",
    active: true,
    metadata: METADATA,
    metadataHash: hashMetadata(METADATA),
    blockNumber: 10,
    transactionIndex: 0,
    logIndex: 1,
    txHash: `0x${"a1".repeat(32)}`,
  };

  const server = createServer({
    pool,
    verifier: { verifyEvent: async () => {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/catalog-api/health`);
    report("health responds ok", health.status === 200);

    const signature = await wallet.signMessage(canonicalEvent(event));
    const posted = await fetch(`${base}/catalog-api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, signature }),
    });
    const postedBody = await posted.json().catch(() => null);
    report(
      "a signed PUBLISHED event is applied",
      posted.status === 200,
      `${posted.status} ${JSON.stringify(postedBody)}`
    );

    const read = await fetch(`${base}/catalog-api/datasets/${ID}`);
    const body = await read.json();
    report(
      "the purchase reads the owner, the integer wei price and the active flag",
      read.status === 200 &&
        body.owner === event.owner &&
        body.priceWei === event.priceWei &&
        body.active === true
    );
    report(
      "the price is a decimal string, not a float",
      typeof body.priceWei === "string" && /^[0-9]+$/.test(body.priceWei)
    );

    const removed = await fetch(`${base}/catalog-api/datasets/${`0x${"ff".repeat(32)}`}`);
    report("an unknown dataset returns 404", removed.status === 404);
  } finally {
    await new Promise((resolve) => server.close(resolve)).catch(() => {});
    await pool.end().catch(() => {});
    await probe.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await probe.end().catch(() => {});
  }

  console.log(`S-03 API smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
