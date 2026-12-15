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

describe('shared/schema.js iteration 124', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers initialInscription optional transforms for both undefined and truthy values', () => {
    const withoutOptionalFields = schema.initialInscriptionSchema.safeParse({
      name: 'Alice Bernard',
      email: 'alice.bernard@example.com',
    });

    expect(withoutOptionalFields.success).toBe(true);
    if (withoutOptionalFields.success) {
      expect(withoutOptionalFields.data.company).toBeUndefined();
      expect(withoutOptionalFields.data.phone).toBeUndefined();
      expect(withoutOptionalFields.data.comments).toBeUndefined();
    }

    const withOptionalFields = schema.initialInscriptionSchema.safeParse({
      name: 'Paul Martin',
      email: 'paul.martin@example.com',
      company: 'Société <Delta>',
      phone: '06<12>34 56',
      comments: 'Présent <avec> accompagnant',
    });

    expect(withOptionalFields.success).toBe(true);
    if (withOptionalFields.success) {
      expect(withOptionalFields.data.company).toBe('Société Delta');
      expect(withOptionalFields.data.phone).toBe('061234 56');
      expect(withOptionalFields.data.comments).toBe('Présent avec accompagnant');
    }
  });
});
