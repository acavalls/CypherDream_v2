import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPool } from "../src/db.js";
import { searchDatasets, SearchParamError } from "../src/search.js";
import { createServer } from "../src/server.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(here, "../migrations/001_init.sql");
const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgres://demo:demo@127.0.0.1:5432/indice";

const FEMALE = {
  system: "http://hl7.org/fhir/administrative-gender",
  code: "female",
  display: "Female",
};

function genomics(overrides = {}) {
  return {
    schemaVersion: "1.0",
    type: "genomics",
    format: "VCF",
    sex: FEMALE,
    ...overrides,
  };
}

const IMAGING = {
  schemaVersion: "1.0",
  type: "imaging",
  format: "DICOM",
  modality: {
    system: "http://dicom.nema.org/resources/ontology/DCM",
    code: "XR",
    display: "X-ray",
  },
  anatomy: {
    system: "http://snomed.info/sct",
    code: "30021000",
    display: "Leg",
  },
  device: { manufacturer: "Shimadzu" },
};

const ID = {
  r1: `0x${"11".repeat(32)}`,
  r2: `0x${"22".repeat(32)}`,
  r3: `0x${"33".repeat(32)}`,
  img: `0x${"44".repeat(32)}`,
  retired: `0x${"55".repeat(32)}`,
};

const OWNER = {
  a: `0x${"aa".repeat(20)}`,
  b: `0x${"bb".repeat(20)}`,
  c: `0x${"cc".repeat(20)}`,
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
    schema = `catalog_search_test_${process.pid}_${Date.now()}`;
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
  await seed();
});

function dbTest(name, fn) {
  test(name, { skip: databaseReady ? false : skipReason }, fn);
}

async function seed() {
  const rows = [
    [ID.r1, OWNER.a, "10000000000000000", true, genomics({ age: 30, country: "España" }), 1, 0],
    [ID.r2, OWNER.a, "20000000000000000", true, genomics({ age: 40, country: "Francia" }), 1, 1],
    [ID.r3, OWNER.a, "30000000000000000", true, genomics({ age: 30, country: "SPAIN", format: "BAM" }), 1, 2],
    [ID.img, OWNER.b, "40000000000000000", true, IMAGING, 1, 3],
    [ID.retired, OWNER.c, "50000000000000000", false, genomics({ age: 30, country: "España" }), 1, 4],
  ];
  for (const [id, owner, price, active, metadata, block, logIndex] of rows) {
    await pool.query(
      `INSERT INTO datasets
         (id, owner, price_wei, active, metadata, state_block, state_log_index, last_tx_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, owner, price, active, metadata, block, logIndex, `0x${"ab".repeat(32)}`]
    );
  }
}

function q(values) {
  return new URLSearchParams(values);
}

function ids(page) {
  return page.items.map((item) => item.id).sort();
}

dbTest("total con 3 criterios devuelve la intersección (ninguno)", async () => {
  const page = await searchDatasets(
    pool,
    q({
      type: "genomics",
      mode: "total",
      age: "30",
      country: "Francia",
      format: "VCF",
    })
  );
  assert.equal(page.total, 0);
  assert.deepEqual(page.items, []);
});

dbTest("partial con 3 criterios devuelve la unión deduplicada (R1, R2, R3)", async () => {
  const page = await searchDatasets(
    pool,
    q({
      type: "genomics",
      mode: "partial",
      age: "30",
      country: "Francia",
      format: "VCF",
    })
  );
  assert.equal(page.total, 3);
  assert.deepEqual(ids(page), [ID.r1, ID.r2, ID.r3].sort());
});

dbTest("un criterio converge: total y partial devuelven lo mismo", async () => {
  const total = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "total", format: "VCF" })
  );
  const partial = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "partial", format: "VCF" })
  );
  assert.deepEqual(ids(total), ids(partial));
  assert.deepEqual(ids(total), [ID.r1, ID.r2].sort());
});

dbTest("cero criterios devuelve el catálogo activo del tipo en ambos modos (A-58)", async () => {
  const total = await searchDatasets(pool, q({ type: "genomics", mode: "total" }));
  const partial = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "partial" })
  );
  assert.deepEqual(ids(total), [ID.r1, ID.r2, ID.r3].sort());
  assert.deepEqual(ids(partial), ids(total));
});

dbTest("igualdad exacta sin normalizar mayúsculas (España ≠ SPAIN)", async () => {
  const page = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "total", country: "España" })
  );
  assert.deepEqual(ids(page), [ID.r1]);
  assert.equal(page.items.some((item) => item.id === ID.r3), false);
});

dbTest("un criterio vacío no filtra", async () => {
  const page = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "total", format: "VCF", country: "" })
  );
  assert.deepEqual(ids(page), [ID.r1, ID.r2].sort());
});

dbTest("solo devuelve datasets activos", async () => {
  const page = await searchDatasets(pool, q({ type: "genomics", mode: "total" }));
  assert.equal(page.items.some((item) => item.id === ID.retired), false);
  assert.equal(page.total, 3);
});

dbTest("filtra por owner", async () => {
  const page = await searchDatasets(
    pool,
    q({ type: "imaging", mode: "total", owner: OWNER.b.toUpperCase().replace("0X", "0x") })
  );
  assert.deepEqual(ids(page), [ID.img]);
});

dbTest("pagina sin duplicados ni huecos", async () => {
  const first = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "total", page: "1", pageSize: "2" })
  );
  const second = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "total", page: "2", pageSize: "2" })
  );

  assert.equal(first.total, 3);
  assert.equal(first.items.length, 2);
  assert.equal(second.items.length, 1);
  const all = [...first.items, ...second.items].map((item) => item.id).sort();
  assert.deepEqual(all, [ID.r1, ID.r2, ID.r3].sort());
  assert.equal(new Set(all).size, all.length);
});

dbTest("el item tiene la misma forma que GET /datasets/{id}", async () => {
  const page = await searchDatasets(
    pool,
    q({ type: "genomics", mode: "total", format: "BAM" })
  );
  assert.equal(page.items.length, 1);
  const item = page.items[0];
  assert.equal(item.id, ID.r3);
  assert.equal(item.owner, OWNER.a);
  assert.equal(item.priceWei, "30000000000000000");
  assert.equal(item.active, true);
  assert.equal(item.metadata.format, "BAM");
  assert.equal(item.stateBlock, 1);
  assert.equal(item.stateLogIndex, 2);
});

dbTest("rechaza parámetros inválidos con SearchParamError", async () => {
  await assert.rejects(
    () => searchDatasets(pool, q({ type: "other" })),
    SearchParamError
  );
  await assert.rejects(
    () => searchDatasets(pool, q({ mode: "some" })),
    SearchParamError
  );
  await assert.rejects(
    () => searchDatasets(pool, q({ page: "0" })),
    SearchParamError
  );
  await assert.rejects(
    () => searchDatasets(pool, q({ pageSize: "1000" })),
    SearchParamError
  );
});

async function withServer(run) {
  const server = createServer({
    pool,
    verifier: { verifyEvent: async () => {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

dbTest("GET /catalog-api/datasets responde 200 sin autenticación", async () => {
  await withServer(async (base) => {
    const response = await fetch(
      `${base}/catalog-api/datasets?type=genomics&mode=total&format=VCF`
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.total, 2);
    assert.equal(payload.page, 1);
    assert.equal(payload.pageSize, 20);
    assert.equal(payload.items.length, 2);
  });
});

dbTest("GET /catalog-api/datasets valida los parámetros con 400", async () => {
  await withServer(async (base) => {
    const badType = await fetch(`${base}/catalog-api/datasets?type=other`);
    assert.equal(badType.status, 400);
    assert.deepEqual(await badType.json(), {
      error: "type must be genomics or imaging",
    });

    const badPage = await fetch(`${base}/catalog-api/datasets?page=0`);
    assert.equal(badPage.status, 400);
  });
});
