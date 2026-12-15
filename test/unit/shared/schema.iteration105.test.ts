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

describe('shared/schema.js iteration 105', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('covers insertPatronSchema referrerId transform branches: blank to undefined and invalid format rejection', () => {
    const blankReferrer = schema.insertPatronSchema.safeParse({
      firstName: 'Nina',
      lastName: 'Durand',
      email: 'nina.durand@example.com',
      referrerId: '   ',
    });

    expect(blankReferrer.success).toBe(true);
    if (blankReferrer.success) {
      expect(blankReferrer.data.referrerId).toBeUndefined();
    }

    const invalidReferrer = schema.insertPatronSchema.safeParse({
      firstName: 'Nina',
      lastName: 'Durand',
      email: 'nina.durand@example.com',
      referrerId: 'invalid-referrer',
    });

    expect(invalidReferrer.success).toBe(false);
    if (!invalidReferrer.success) {
      expect(invalidReferrer.error.issues.some((issue) => issue.message.includes("n'est pas valide"))).toBe(true);
    }
  });
});
