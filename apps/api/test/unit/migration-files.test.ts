import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const checks = {
  requests_status_check: {
    table: 'requests',
    added: ['needs_info', 'cancelled'],
  },
  request_events_type_check: {
    table: 'request_events',
    added: ['info_requested', 'resubmitted', 'cancelled'],
  },
  request_events_from_status_check: {
    table: 'request_events',
    added: ['needs_info', 'cancelled'],
  },
  request_events_to_status_check: {
    table: 'request_events',
    added: ['needs_info', 'cancelled'],
  },
};

function readMigration(tag: string): string {
  return readFileSync(
    new URL(`../../drizzle/${tag}.sql`, import.meta.url),
    'utf8',
  );
}

function lifecycleStatements(): string[] {
  return readMigration('0001_request_lifecycle')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim());
}

function checkList(source: string, name: string) {
  const match = new RegExp(
    `CONSTRAINT "${name}" CHECK \\(("\\w+"\\."\\w+") in \\(([^()]*)\\)\\)`,
  ).exec(source);
  expect(match, name).not.toBeNull();
  return {
    column: match?.[1],
    values: (match?.[2] ?? '')
      .split(',')
      .map((value) => value.trim().replace(/^'(\w+)'$/, '$1')),
  };
}

it('only replaces the four checks', () => {
  const statements = lifecycleStatements();
  expect(statements).toHaveLength(8);

  const changes = statements.map((statement) => {
    const match =
      /^ALTER TABLE "(requests|request_events)" (?:(DROP) CONSTRAINT "(\w+)"|(ADD) CONSTRAINT "(\w+)" CHECK \([^;]*\));$/.exec(
        statement,
      );
    expect(match, statement).not.toBeNull();
    return `${match?.[1]} ${match?.[2] ?? match?.[4]} ${match?.[3] ?? match?.[5]}`;
  });

  const expected = Object.entries(checks).flatMap(([name, { table }]) => [
    `${table} DROP ${name}`,
    `${table} ADD ${name}`,
  ]);
  expect(changes.sort()).toEqual(expected.sort());
});

it('alters requests before request_events', () => {
  const tables = lifecycleStatements().map(
    (statement) => /^ALTER TABLE "(\w+)"/.exec(statement)?.[1],
  );
  expect(tables.lastIndexOf('requests')).toBeGreaterThanOrEqual(0);
  expect(tables.indexOf('request_events')).toBeGreaterThan(
    tables.lastIndexOf('requests'),
  );
});

it('keeps every previous value', () => {
  const previous = readMigration('0000_stale_zeigeist');
  const next = lifecycleStatements().join('\n');

  for (const [name, { added }] of Object.entries(checks)) {
    const before = checkList(previous, name);
    const after = checkList(next, name);
    expect(after.column, name).toBe(before.column);
    expect(after.values.sort(), name).toEqual(
      [...before.values, ...added].sort(),
    );
  }
});
