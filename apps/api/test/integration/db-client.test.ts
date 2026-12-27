import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { expect, inject, it, onTestFinished, vi } from 'vitest';
import { createDb } from '../../src/db/client.js';
import type { DbOptions } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';

function openTestDb(options?: DbOptions) {
  const connection = createDb(inject('databaseUrl'), options);
  onTestFinished(() => connection.pool.end());
  return connection;
}

async function terminateBackend(pool: Pool, pid: number | undefined) {
  expect(pid).toBeTypeOf('number');
  const result = await pool.query<{ terminated: boolean }>(
    'SELECT pg_terminate_backend($1) AS terminated',
    [pid],
  );
  expect(result.rows).toEqual([{ terminated: true }]);
}

it('survives losing an idle connection', async () => {
  const onError = vi.fn();
  const { pool } = openTestDb({ onError });
  const { pool: admin } = openTestDb();

  const result = await pool.query<{ pid: number }>(
    'SELECT pg_backend_pid() AS pid',
  );
  await terminateBackend(admin, result.rows[0]?.pid);

  await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
  const recovered = await pool.query<{ value: number }>('SELECT 1 AS value');
  expect(recovered.rows).toEqual([{ value: 1 }]);
  expect(onError).toHaveBeenCalledOnce();
});

it('survives losing a connection inside a transaction', async () => {
  const onError = vi.fn();
  const { db, pool } = openTestDb({ onError });
  const { pool: admin } = openTestDb();

  await expect(
    db.transaction(async (tx) => {
      const result = await tx.execute<{ pid: number }>(
        sql`SELECT pg_backend_pid() AS pid`,
      );
      await terminateBackend(admin, result.rows[0]?.pid);
      await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
      await tx.execute(sql`SELECT 1`);
    }),
  ).rejects.toThrow();

  const recovered = await pool.query<{ value: number }>('SELECT 1 AS value');
  expect(recovered.rows).toEqual([{ value: 1 }]);
  expect(onError).toHaveBeenCalledOnce();
});

it('cancels statements over the limit', async () => {
  const { pool } = openTestDb({ statementTimeoutMs: 100 });

  await expect(pool.query('SELECT pg_sleep(2)')).rejects.toMatchObject({
    code: '57014',
  });
});

it('fails fast when the pool is exhausted', async () => {
  const { pool } = openTestDb({ max: 1, connectionTimeoutMs: 2_000 });
  const client = await pool.connect();

  try {
    await expect(
      Promise.race([
        pool.query('SELECT 1'),
        setTimeout(2_500, undefined, { ref: false }),
      ]),
    ).rejects.toThrow('timeout exceeded when trying to connect');
  } finally {
    client.release();
  }
});

it('migrations run without a statement timeout', async () => {
  const { pool: admin } = openTestDb();
  const databaseName = `flowdesk_migrate_${randomUUID().replaceAll('-', '')}`;
  const databaseUrl = new URL(inject('databaseUrl'));
  databaseUrl.pathname = `/${databaseName}`;
  const directory = await mkdtemp(join(tmpdir(), 'flowdesk-migrations-'));

  try {
    const meta = join(directory, 'meta');
    await mkdir(meta);
    await writeFile(
      join(meta, '_journal.json'),
      JSON.stringify({
        version: '7',
        dialect: 'postgresql',
        entries: [
          {
            idx: 0,
            version: '7',
            when: 1,
            tag: '0000_check_timeout',
            breakpoints: true,
          },
        ],
      }),
    );
    await writeFile(
      join(directory, '0000_check_timeout.sql'),
      `DO $$
      BEGIN
        IF current_setting('statement_timeout') <> '0' THEN
          RAISE EXCEPTION 'Expected migrations to run without a statement timeout.';
        END IF;
      END;
      $$;`,
    );

    await admin.query(`CREATE DATABASE ${databaseName}`);
    try {
      await runMigrations(databaseUrl.href, directory);
    } finally {
      await admin.query(`DROP DATABASE ${databaseName}`);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 30_000);
