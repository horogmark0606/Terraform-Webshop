require("dotenv").config();

const crypto = require("crypto");
const { readdir, readFile } = require("fs/promises");
const path = require("path");
const { closePool, transaction } = require("../TerraformTeamWork/database/db");

const migrationsDirectory = path.join(
  __dirname,
  "..",
  "TerraformTeamWork",
  "database",
  "migrations",
);

function checksum(sql) {
  return crypto.createHash("sha256").update(sql).digest("hex");
}

async function run() {
  const files = (await readdir(migrationsDirectory))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  await transaction(async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const appliedResult = await client.query(
      "SELECT filename, checksum FROM schema_migrations",
    );
    const applied = new Map(appliedResult.rows.map((row) => [row.filename, row.checksum]));

    for (const file of files) {
      const sql = await readFile(path.join(migrationsDirectory, file), "utf8");
      const hash = checksum(sql);

      if (applied.has(file)) {
        if (applied.get(file) !== hash) {
          throw new Error(`Migration ${file} was changed after it had been applied.`);
        }
        continue;
      }

      console.log(`Applying ${file}`);
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)",
        [file, hash],
      );
    }
  });

  console.log("Database migrations are up to date.");
}

run()
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(closePool);
