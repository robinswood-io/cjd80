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

describe('shared/schema.js iteration 141', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers branding config refine branches for valid and invalid JSON payloads', () => {
    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'homepage-layout',
      config: JSON.stringify({ theme: 'light', sections: ['hero', 'cta'] }),
    });

    expect(valid.success).toBe(true);

    const invalid = schema.insertBrandingConfigSchema.safeParse({
      key: 'broken-layout',
      config: '{invalid-json',
    });

    expect(invalid.success).toBe(false);
  });
});
