import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { createPool } from "./db.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(here, "../migrations/001_init.sql");

export async function migrate(pool) {
  const sql = await readFile(migrationPath, "utf8");
  await pool.query(sql);
}

async function main() {
  const pool = createPool(config.databaseUrl);
  try {
    await migrate(pool);
    console.log("Migración del índice aplicada (001_init.sql).");
  } finally {
    await pool.end();
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main().catch((error) => {
    console.error(`No se pudo aplicar la migración: ${error.message}`);
    process.exitCode = 1;
  });
}
