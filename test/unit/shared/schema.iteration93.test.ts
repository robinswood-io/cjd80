import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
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

describe('shared/schema.js iteration 93', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes optional patron fields to undefined/null-like values when empty', () => {
    const result = schema.insertPatronSchema.safeParse({
      firstName: 'Marie',
      lastName: 'Durand',
      email: 'marie.durand@example.com',
      role: '',
      company: '',
      phone: '',
      notes: '',
      referrerId: '   ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.role).toBeUndefined();
      expect(result.data.company).toBeUndefined();
      expect(result.data.phone).toBeUndefined();
      expect(result.data.notes).toBeUndefined();
      expect(result.data.referrerId).toBeUndefined();
    }
  });
});
