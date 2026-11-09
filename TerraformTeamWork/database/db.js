const { Pool } = require("pg");

function readBoolean(value) {
  return value === "true" || value === "1";
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: readBoolean(process.env.DB_SSL) ? { rejectUnauthorized: true } : false,
  max: Number(process.env.DB_POOL_MAX || 10),
  idleTimeoutMillis: 30_000,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error", error);
});

async function query(text, values) {
  return pool.query(text, values);
}

async function transaction(work) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function closePool() {
  await pool.end();
}

module.exports = {
  closePool,
  query,
  transaction,
};
