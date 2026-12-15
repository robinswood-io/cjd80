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

describe('shared/schema.js iteration 83', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('re-evaluates foreign reference callback after financialCategories.id temporary swap (line 1538)', () => {
    const fk = getTableConfig(schema.financialForecasts).foreignKeys[0];
    const originalId = schema.financialCategories.id;
    const sentinel = { tag: 'iteration83' };

    Reflect.set(schema.financialCategories, 'id', sentinel);
    const swappedRef = fk?.reference();
    Reflect.set(schema.financialCategories, 'id', originalId);
    const restoredRef = fk?.reference();

    expect(Object.is(swappedRef?.foreignColumns[0], sentinel)).toBe(true);
    expect(restoredRef?.foreignColumns[0]).toBe(originalId);
  });
});
