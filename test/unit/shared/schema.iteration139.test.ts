import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys } from '../../utils/bun-test-compat';

type SchemaModule = typeof import('../../../shared/schema');

type ForeignKeyReferenceResult = {
  columns: Array<{ name: string }>;
  foreignColumns: Array<{ name: string }>;
};

type InlineForeignKey = {
  reference: () => ForeignKeyReferenceResult;
};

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

function extractInlineForeignKeys(table: object): InlineForeignKey[] {
  const symbol = Object.getOwnPropertySymbols(table).find((item) =>
    String(item).includes('PgInlineForeignKeys'),
  );

  if (!symbol) {
    return [];
  }

  const value: unknown = Reflect.get(table, symbol);
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (entry: unknown): entry is InlineForeignKey =>
      typeof entry === 'object' && entry !== null && 'reference' in entry,
  );
}

describe('shared/schema.js iteration 139', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('executes financial foreign-key reference callbacks', () => {
    const tables = [
      schema.financialBudgets,
      schema.financialExpenses,
      schema.financialForecasts,
    ];

    let callbackExecutions = 0;

    for (const table of tables) {
      const foreignKeys = extractInlineForeignKeys(table);
      for (const foreignKey of foreignKeys) {
        const reference = foreignKey.reference();
        expect(reference.columns.length).toBeGreaterThan(0);
        expect(reference.foreignColumns.length).toBeGreaterThan(0);
        callbackExecutions += 1;
      }
    }

    expect(callbackExecutions).toBeGreaterThanOrEqual(4);
  });
});
