import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys } from '../../utils/bun-test-compat';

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

describe('shared/schema.js iteration 116', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers updatePatronUpdateSchema transform branches and strict startTime regex', () => {
    const valid = schema.updatePatronUpdateSchema.safeParse({
      startTime: '08:45',
      notes: 'Note <mise à jour>',
      description: 'Description <mise à jour>',
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.startTime).toBe('08:45');
      expect(valid.data.notes).toBe('Note mise à jour');
    }

    const invalidTime = schema.updatePatronUpdateSchema.safeParse({
      startTime: '25:61',
    });

    expect(invalidTime.success).toBe(false);
  });
});
