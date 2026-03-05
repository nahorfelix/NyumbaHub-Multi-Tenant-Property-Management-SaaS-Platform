import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const schemaPath = path.resolve(__dirname, "../db/schema.sql");

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL
});

try {
  const sql = await fs.readFile(schemaPath, "utf8");
  await client.connect();
  await client.query(sql);
  console.log("Database migrated successfully.");
} catch (error) {
  console.error("Migration failed:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
