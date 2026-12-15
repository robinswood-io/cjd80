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

describe('shared/schema.js iteration 111', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('covers branding JSON refine try/catch and custom error constructors', () => {
    const validBranding = schema.insertBrandingConfigSchema.safeParse({
      key: 'branding-111-valid',
      config: '{"theme":"ocean"}',
    });
    expect(validBranding.success).toBe(true);

    const invalidBranding = schema.insertBrandingConfigSchema.safeParse({
      key: 'branding-111-invalid',
      config: '{invalid-json',
    });
    expect(invalidBranding.success).toBe(false);
    if (!invalidBranding.success) {
      expect(invalidBranding.error.issues[0]?.message).toBe('Config must be valid JSON');
    }

    const validationError = new schema.ValidationError('validation failed');
    const duplicateError = new schema.DuplicateError('duplicate');
    const databaseError = new schema.DatabaseError('db');
    const notFoundError = new schema.NotFoundError('not-found');

    expect(validationError.name).toBe('ValidationError');
    expect(duplicateError.name).toBe('DuplicateError');
    expect(databaseError.name).toBe('DatabaseError');
    expect(notFoundError.name).toBe('NotFoundError');
  });
});
