import { randomUUID } from 'node:crypto';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db/client.js';
import type { Db } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { insertSpace } from '../helpers/factories.js';

type Space = Awaited<ReturnType<typeof insertSpace>>;
type Connection = { db: Db; pool: Pool };

const databaseName = `migration_${randomUUID().replaceAll('-', '')}`;
const previousStatuses = [
  'pending_approval',
  'rejected',
  'approved',
  'in_progress',
  'completed',
];
const previousTypes = [
  'created',
  'approved',
  'rejected',
  'assigned',
  'released',
  'completed',
];

let admin: Connection;
let target: Connection;
let folder: string;
let space: Space;
let requestId: string;
let requestsCreated = 0;
let before: Awaited<ReturnType<typeof readRows>>;

async function createFirstMigrationFolder(): Promise<string> {
  const source = fileURLToPath(new URL('../../drizzle/', import.meta.url));
  const journal = JSON.parse(
    await readFile(join(source, 'meta', '_journal.json'), 'utf8'),
  ) as { entries: { tag: string }[] };
  const first = journal.entries.slice(0, 1);
  const destination = await mkdtemp(join(tmpdir(), 'flowdesk-migration-'));
  await mkdir(join(destination, 'meta'));
  await writeFile(
    join(destination, 'meta', '_journal.json'),
    JSON.stringify({ ...journal, entries: first }),
  );
  for (const { tag } of first) {
    await copyFile(join(source, `${tag}.sql`), join(destination, `${tag}.sql`));
  }
  return destination;
}

async function insertRequest(
  status: string,
  assigneeId: string | null = status === 'in_progress' ? space.agentId : null,
): Promise<string> {
  const id = randomUUID();
  requestsCreated += 1;
  await target.db.execute(sql`
    INSERT INTO requests (
      id, demo_space_id, code, request_type_id, requester_id, approver_id,
      software_name, access_level, justification, status, assignee_id,
      is_sample, version, created_at, updated_at
    ) VALUES (
      ${id}, ${space.spaceId}, ${`FD-${requestsCreated}`}, 1,
      ${space.employeeId}, ${space.approverId}, 'Figma', 'edit',
      'Necesito editar diseños', ${status}, ${assigneeId}, false, 0,
      now(), now()
    )
  `);
  return id;
}

function insertEvent(
  type: string,
  fromStatus: string | null,
  toStatus: string,
) {
  return target.db.execute(sql`
    INSERT INTO request_events (
      demo_space_id, request_id, type, actor_id, from_status, to_status,
      created_at
    ) VALUES (
      ${space.spaceId}, ${requestId}, ${type}, ${space.employeeId},
      ${fromStatus}, ${toStatus}, now()
    )
  `);
}

// Rows as text, so that timestamps keep their microseconds.
async function readRows() {
  const requests = await target.db.execute(
    sql`SELECT to_jsonb(requests)::text AS row FROM requests ORDER BY id`,
  );
  const events = await target.db.execute(
    sql`SELECT to_jsonb(request_events)::text AS row FROM request_events ORDER BY id`,
  );
  return { requests: requests.rows, events: events.rows };
}

async function countMigrations(): Promise<unknown> {
  const result = await target.db.execute(
    sql`SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`,
  );
  return result.rows[0]?.count;
}

beforeAll(async () => {
  admin = createDb(inject('databaseUrl'));
  await admin.db.execute(sql`CREATE DATABASE ${sql.identifier(databaseName)}`);
  const url = new URL(inject('databaseUrl'));
  url.pathname = `/${databaseName}`;
  target = createDb(url.toString());

  folder = await createFirstMigrationFolder();
  await runMigrations(url.toString(), folder);
  space = await insertSpace(target.db);
  for (const status of previousStatuses) {
    requestId = await insertRequest(status);
  }
  // Every previous status appears in both status columns.
  for (const [index, type] of previousTypes.entries()) {
    await insertEvent(
      type,
      previousStatuses[index - 1] ?? null,
      previousStatuses[index % previousStatuses.length]!,
    );
  }
  before = await readRows();

  await runMigrations(url.toString());
});

afterAll(async () => {
  await target?.pool.end();
  await admin?.db.execute(
    sql`DROP DATABASE IF EXISTS ${sql.identifier(databaseName)} WITH (FORCE)`,
  );
  await admin?.pool.end();
  if (folder) await rm(folder, { recursive: true, force: true });
});

it('keeps every existing row', async () => {
  expect(before.requests).toHaveLength(previousStatuses.length);
  expect(before.events).toHaveLength(previousTypes.length);
  expect(await countMigrations()).toBe(2);
  expect(await readRows()).toEqual(before);
});

it('accepts the new values', async () => {
  for (const status of ['needs_info', 'cancelled']) {
    await insertRequest(status);
    await insertEvent('created', status, 'approved');
    await insertEvent('created', 'approved', status);
  }
  for (const type of ['info_requested', 'resubmitted', 'cancelled']) {
    await insertEvent(type, 'pending_approval', 'approved');
  }
});

it('still rejects unknown values', async () => {
  const violation = (constraint: string) => ({
    cause: { code: '23514', constraint },
  });

  await expect(insertRequest('unknown')).rejects.toMatchObject(
    violation('requests_status_check'),
  );
  await expect(
    insertEvent('unknown', 'pending_approval', 'approved'),
  ).rejects.toMatchObject(violation('request_events_type_check'));
  await expect(
    insertEvent('created', 'unknown', 'approved'),
  ).rejects.toMatchObject(violation('request_events_from_status_check'));
  await expect(
    insertEvent('created', 'approved', 'unknown'),
  ).rejects.toMatchObject(violation('request_events_to_status_check'));
  for (const status of ['needs_info', 'cancelled']) {
    await expect(insertRequest(status, space.agentId)).rejects.toMatchObject(
      violation('requests_status_assignee_check'),
    );
  }
});
