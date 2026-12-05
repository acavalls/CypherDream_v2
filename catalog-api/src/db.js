import pg from "pg";

const { Pool } = pg;

export function createPool(databaseUrl, options = {}) {
  return new Pool({ connectionString: databaseUrl, ...options });
}

export async function withTransaction(pool, run) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
