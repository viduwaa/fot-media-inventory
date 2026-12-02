import fs from "node:fs";
import path from "node:path";
import { createPool } from "../modules/db/client.ts";
import { loadProjectEnv } from "./env.ts";

loadProjectEnv();

async function main() {
  const statusOnly = process.argv.includes("--status");
  const connectionString = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  const pool = createPool(connectionString);
  const migrationsDir = path.join(process.cwd(), "db", "migrations");
  const files = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  const client = await pool.connect();
  try {
    await client.query(`
      create schema if not exists fot_inventory;
      create table if not exists fot_inventory.schema_migrations (
        filename text primary key,
        applied_at timestamptz not null default now()
      );
    `);

    const appliedRows = await client.query<{ filename: string; applied_at: Date }>(
      "select filename, applied_at from fot_inventory.schema_migrations order by filename asc",
    );
    const applied = new Map(appliedRows.rows.map((row) => [row.filename, row.applied_at]));

    if (statusOnly) {
      for (const file of files) {
        const at = applied.get(file);
        console.log(at ? `[applied] ${file} (${at.toISOString()})` : `[pending] ${file}`);
      }
      return;
    }

    let appliedCount = 0;
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`skip ${file} (already applied)`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      console.log(`apply ${file}...`);
      await client.query(sql);
      await client.query(
        "insert into fot_inventory.schema_migrations (filename) values ($1) on conflict do nothing",
        [file],
      );
      appliedCount += 1;
    }

    console.log(
      appliedCount === 0
        ? "Database is up to date."
        : `Applied ${appliedCount} migration${appliedCount === 1 ? "" : "s"}.`,
    );
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
