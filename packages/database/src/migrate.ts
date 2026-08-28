import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RowDataPacket } from "mysql2/promise";
import { getPool, closePool } from "./index.js";
import { createLogger } from "@ai-business-saas/logger";

const log = createLogger({ module: "migrate" });
const __dirname = dirname(fileURLToPath(import.meta.url));

async function runMigrations(): Promise<void> {
  const migrationsDir = join(__dirname, "../../../infrastructure/migrations");
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const pool = getPool();
  const connection = await pool.getConnection();

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const [applied] = await connection.query<RowDataPacket[]>(
      "SELECT filename FROM schema_migrations"
    );
    const appliedSet = new Set(
      applied.map((r) => r.filename as string)
    );

    for (const file of files) {
      if (appliedSet.has(file)) {
        log.info(`Skipping already applied migration: ${file}`);
        continue;
      }

      const sql = readFileSync(join(migrationsDir, file), "utf-8");
      log.info(`Applying migration: ${file}`);

      await connection.beginTransaction();
      try {
        const statements = sql
          .split(";")
          .map((s) => s.trim())
          .filter((s) => s.length > 0);

        for (const statement of statements) {
          await connection.query(statement);
        }

        await connection.query(
          "INSERT INTO schema_migrations (filename) VALUES (?)",
          [file]
        );
        await connection.commit();
        log.info(`Applied migration: ${file}`);
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    }

    log.info("All migrations complete");
  } finally {
    connection.release();
    await closePool();
  }
}

runMigrations().catch((error) => {
  log.error("Migration failed", { error: String(error) });
  process.exit(1);
});
