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

describe('shared/schema.js iteration 98', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes updatePatronSchema referrerId empty string to null', () => {
    const result = schema.updatePatronSchema.safeParse({
      role: 'Directeur',
      company: 'Acme Corp',
      phone: '0601020304',
      email: 'patron@example.com',
      notes: 'Relation historique',
      referrerId: '   ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.referrerId).toBeNull();
      expect(result.data.role).toBe('Directeur');
      expect(result.data.company).toBe('Acme Corp');
    }
  });
});
