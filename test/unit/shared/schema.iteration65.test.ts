import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys } from '../../utils/bun-test-compat';
import { getTableConfig } from 'drizzle-orm/pg-core';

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

describe('shared/schema.js iteration 65 - stubborn proofs + useful behavior', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('proves line 1538 callback uses current financialCategories.id on each reference() call', () => {
    const tableConfig = getTableConfig(schema.financialForecasts);
    const foreignKey = tableConfig.foreignKeys[0];
    const originalId = schema.financialCategories.id;

    expect(tableConfig.foreignKeys).toHaveLength(1);

    const sentinelA = { name: 'iteration65-id-a' };
    const sentinelB = { name: 'iteration65-id-b' };

    Reflect.set(schema.financialCategories, 'id', sentinelA);
    const refA = foreignKey?.reference();
    Reflect.set(schema.financialCategories, 'id', sentinelB);
    const refB = foreignKey?.reference();
    Reflect.set(schema.financialCategories, 'id', originalId);
    const refOriginal = foreignKey?.reference();

    expect(Object.is(refA?.foreignColumns[0], sentinelA)).toBe(true);
    expect(Object.is(refB?.foreignColumns[0], sentinelB)).toBe(true);
    expect(refOriginal?.foreignColumns[0]).toBe(originalId);
    expect(refA?.columns[0]?.name).toBe('category');
  });

  it('proves lines 1600-1605 through JSON.parse success and catch branches', () => {
    const nativeParse: (text: string) => unknown = JSON.parse;
    const parseSpy = vi.spyOn(JSON, 'parse').mockImplementation((text: string): unknown => {
      if (text === 'iteration65-force-catch') {
        throw new Error('iteration65 forced catch');
      }
      return nativeParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration65-valid',
      config: '{"theme":"iteration65"}',
    });
    const forced = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration65-forced',
      config: 'iteration65-force-catch',
    });
    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration65-malformed',
      config: '{"theme":}',
    });

    expect(valid.success).toBe(true);
    expect(forced.success).toBe(false);
    expect(malformed.success).toBe(false);
    expect(parseSpy).toHaveBeenCalledWith('{"theme":"iteration65"}');
    expect(parseSpy).toHaveBeenCalledWith('iteration65-force-catch');
    expect(parseSpy).toHaveBeenCalledWith('{"theme":}');
  });

  it('adds useful behavior: insertPatronDonationSchema transforms date and rejects negative amount', () => {
    const valid = schema.insertPatronDonationSchema.safeParse({
      patronId: '3b241101-e2bb-4255-8caf-4136c566a962',
      donatedAt: '2026-05-02',
      amount: 1200,
      occasion: 'Gala annuel',
      recordedBy: 'admin@example.com',
    });

    const invalid = schema.insertPatronDonationSchema.safeParse({
      patronId: '3b241101-e2bb-4255-8caf-4136c566a962',
      donatedAt: '2026-05-02',
      amount: -1,
      occasion: 'Gala annuel',
      recordedBy: 'admin@example.com',
    });

    expect(valid.success).toBe(true);
    expect(invalid.success).toBe(false);

    if (valid.success) {
      expect(valid.data.donatedAt).toBeInstanceOf(Date);
    }
  });
});
