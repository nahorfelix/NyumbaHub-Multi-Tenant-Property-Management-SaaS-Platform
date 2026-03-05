import { Pool } from "pg";
import { config } from "./config.js";

export const db = new Pool({
  connectionString: config.databaseUrl
});

export type QueryParams = (string | number | boolean | null | Date)[];
