import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export type DbOptions = {
  connectionTimeoutMs?: number;
  statementTimeoutMs?: number;
  max?: number;
  onError?: (error: Error) => void;
};

export const API_DB_TIMEOUTS = {
  connectionTimeoutMs: 5_000,
  statementTimeoutMs: 10_000,
} as const;

export function createDb(
  databaseUrl: string,
  options?: DbOptions,
): { db: Db; pool: Pool } {
  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: options?.connectionTimeoutMs,
    statement_timeout: options?.statementTimeoutMs,
    max: options?.max,
  });

  pool.on('connect', (client) => {
    let reported = false;
    client.on('error', (error: Error) => {
      if (reported) return;
      reported = true;
      options?.onError?.(error);
    });
  });
  pool.on('error', () => {
    // Handle idle pool errors here. The client listener reports the loss.
  });

  return { db: drizzle(pool, { schema }), pool };
}
