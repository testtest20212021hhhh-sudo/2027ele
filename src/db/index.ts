import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * 連線採懶建立：模組載入時絕不拋錯，
 * 讓 `next build` 在環境變數尚未填入時仍可順利建置（Build-Safe）。
 */
const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

const globalForDb = globalThis as typeof globalThis & {
  __ew2027Pool?: Pool;
};

export const pool =
  globalForDb.__ew2027Pool ??
  new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__ew2027Pool = pool;
}

export const db = drizzle(pool);

/** 是否有設定正式 DATABASE_URL（Neon）。未設定時系統以降級模式運作。 */
export const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
