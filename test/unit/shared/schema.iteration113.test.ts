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

describe('shared/schema.js iteration 113', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers initialInscription optional transform branches for undefined and sanitized values', () => {
    const withUndefinedOptionals = schema.initialInscriptionSchema.safeParse({
      name: 'Alice Martin',
      email: 'alice@example.com',
    });

    expect(withUndefinedOptionals.success).toBe(true);
    if (withUndefinedOptionals.success) {
      expect(withUndefinedOptionals.data.phone).toBeUndefined();
      expect(withUndefinedOptionals.data.comments).toBeUndefined();
    }

    const withFilledOptionals = schema.initialInscriptionSchema.safeParse({
      name: 'Bob Durand',
      email: 'bob@example.com',
      phone: '06<12>34',
      comments: 'Présent <avec> plaisir',
    });

    expect(withFilledOptionals.success).toBe(true);
    if (withFilledOptionals.success) {
      expect(withFilledOptionals.data.phone).toBe('061234');
      expect(withFilledOptionals.data.comments).toBe('Présent avec plaisir');
    }
  });
});
