import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

const globalPoolKey = "__fotPgPool" as const;

type GlobalWithPool = typeof globalThis & {
  [globalPoolKey]?: Pool;
};

function isServerlessOrProd(): boolean {
  return process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
}

function sslOption() {
  const ca = process.env.DATABASE_SSL_CA?.trim();
  if (ca) {
    return { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true };
  }
  return process.env.DATABASE_SSL === "true"
    ? { rejectUnauthorized: false }
    : undefined;
}

function poolMaxOption(): number {
  const raw = process.env.DATABASE_POOL_MAX?.trim();
  if (raw) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 50) {
      return parsed;
    }
  }
  return isServerlessOrProd() ? 3 : 10;
}

export function createPool(connectionString?: string): Pool {
  const url = connectionString ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Configure it in .env.local or environment.");
  }
  return new Pool({
    connectionString: url,
    max: poolMaxOption(),
    idleTimeoutMillis: isServerlessOrProd() ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: process.env.VERCEL === "1",
    ssl: sslOption(),
  });
}

export function getPool(): Pool {
  const holder = globalThis as GlobalWithPool;
  if (!holder[globalPoolKey]) {
    holder[globalPoolKey] = createPool();
  }
  return holder[globalPoolKey];
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: readonly unknown[],
  pool?: Pool,
): Promise<QueryResult<T>> {
  const target = pool ?? getPool();
  return target.query<T>(text, params ? [...params] : undefined);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  pool?: Pool,
): Promise<T> {
  const target = pool ?? getPool();
  const client = await target.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve original error if rollback also fails
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  const holder = globalThis as GlobalWithPool;
  const existing = holder[globalPoolKey];
  if (existing) {
    delete holder[globalPoolKey];
    await existing.end();
  }
}
