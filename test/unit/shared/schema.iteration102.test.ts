import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys } from '../../utils/bun-test-compat';
import { getTableConfig } from 'drizzle-orm/pg-core';

type SchemaModule = typeof import('../../../shared/schema');

const cjsRequire = createIsolatedRequire(import.meta.url);
const schemaModulePath = cjsRequire.resolve('../../../shared/schema.ts');

function loadSchemaModule(): SchemaModule {
  delete cjsRequire.cache[schemaModulePath];
  const loaded = cjsRequire(schemaModulePath);
  if (!hasObjectKeys<SchemaModule>(loaded, ['users', 'ideas'])) {
    throw new Error('Failed to load shared/schema module');
  }
  return loaded;
}

function fkByColumn(_schema: SchemaModule, table: Parameters<typeof getTableConfig>[0], columnName: string) {
  return getTableConfig(table)
    .foreignKeys.find((fk) => fk.reference().columns.some((column) => column.name === columnName));
}

describe('shared/schema.js iteration 102', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('executes top-level foreign-key callbacks for auth/events/patrons tables', () => {
    expect(fkByColumn(schema, schema.passwordResetTokens, 'email')?.reference().foreignColumns[0]).toBe(schema.admins.email);
    expect(fkByColumn(schema, schema.votes, 'idea_id')?.reference().foreignColumns[0]).toBe(schema.ideas.id);
    expect(fkByColumn(schema, schema.inscriptions, 'event_id')?.reference().foreignColumns[0]).toBe(schema.events.id);
    expect(fkByColumn(schema, schema.unsubscriptions, 'event_id')?.reference().foreignColumns[0]).toBe(schema.events.id);
    expect(fkByColumn(schema, schema.patrons, 'referrer_id')?.reference().foreignColumns[0]).toBe(schema.members.id);
    expect(fkByColumn(schema, schema.patronDonations, 'patron_id')?.reference().foreignColumns[0]).toBe(schema.patrons.id);
    expect(fkByColumn(schema, schema.patronUpdates, 'patron_id')?.reference().foreignColumns[0]).toBe(schema.patrons.id);
    expect(fkByColumn(schema, schema.ideaPatronProposals, 'idea_id')?.reference().foreignColumns[0]).toBe(schema.ideas.id);
    expect(fkByColumn(schema, schema.ideaPatronProposals, 'patron_id')?.reference().foreignColumns[0]).toBe(schema.patrons.id);
  });
});
