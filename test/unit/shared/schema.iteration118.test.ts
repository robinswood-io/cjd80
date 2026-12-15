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

describe('shared/schema.js iteration 118', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers updatePatronSchema optional field transforms and referrerId null normalization', () => {
    const result = schema.updatePatronSchema.safeParse({
      role: 'Mécène <VIP>',
      company: 'Société <Alpha>',
      phone: '06<33>44',
      notes: 'Notes <confidentielles>',
      referrerId: ' ',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.role).toBe('Mécène VIP');
      expect(result.data.company).toBe('Société Alpha');
      expect(result.data.phone).toBe('063344');
      expect(result.data.notes).toBe('Notes confidentielles');
      expect(result.data.referrerId).toBeNull();
    }
  });
});
