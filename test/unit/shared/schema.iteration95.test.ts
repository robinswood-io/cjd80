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

describe('shared/schema.js iteration 95', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('transforms donatedAt string into UTC date in insertPatronDonationSchema', () => {
    const result = schema.insertPatronDonationSchema.safeParse({
      patronId: '0f31a9d7-3eb1-4f9f-8742-65d7941fb6af',
      donatedAt: '2026-04-20',
      amount: 4500,
      occasion: 'Dîner annuel',
      recordedBy: 'finance@example.com',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.donatedAt).toBeInstanceOf(Date);
      expect(result.data.donatedAt.toISOString()).toBe('2026-04-20T00:00:00.000Z');
    }
  });
});
