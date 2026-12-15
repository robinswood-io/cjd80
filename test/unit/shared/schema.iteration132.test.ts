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

describe('shared/schema.js iteration 132', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers insertAdminSchema addedBy transform branches (undefined and sanitized)', () => {
    const withoutAddedBy = schema.insertAdminSchema.safeParse({
      email: 'admin132@example.com',
      firstName: 'Alice',
      lastName: 'Martin',
      password: 'SecurePass1',
    });

    expect(withoutAddedBy.success).toBe(true);
    if (withoutAddedBy.success) {
      expect(withoutAddedBy.data.addedBy).toBeUndefined();
    }

    const withAddedBy = schema.insertAdminSchema.safeParse({
      email: 'admin133@example.com',
      firstName: 'Bob',
      lastName: 'Durand',
      password: 'SecurePass1',
      addedBy: 'manager+admin@example.com',
    });

    expect(withAddedBy.success).toBe(true);
    if (withAddedBy.success) {
      expect(withAddedBy.data.addedBy).toBe('manager+admin@example.com');
    }
  });
});
