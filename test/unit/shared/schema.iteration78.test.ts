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

describe('shared/schema.js iteration 78 - stubborn proofs + useful behavior', () => {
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

    const sentinelA = { name: 'iteration78-id-a' };
    const sentinelB = { name: 'iteration78-id-b' };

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
      if (text === 'iteration78-force-catch') {
        throw new Error('iteration78 forced catch');
      }
      return nativeParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration78-valid',
      config: '{"theme":"iteration78"}',
    });
    const forced = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration78-forced',
      config: 'iteration78-force-catch',
    });
    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration78-malformed',
      config: '{"theme":}',
    });

    expect(valid.success).toBe(true);
    expect(forced.success).toBe(false);
    expect(malformed.success).toBe(false);
    expect(parseSpy).toHaveBeenCalledWith('{"theme":"iteration78"}');
    expect(parseSpy).toHaveBeenCalledWith('iteration78-force-catch');
    expect(parseSpy).toHaveBeenCalledWith('{"theme":}');
  });

  it('adds useful behavior: event sponsorship schema applies defaults and validates logoUrl', () => {
    const valid = schema.insertEventSponsorshipSchema.safeParse({
      eventId: '3b241101-e2bb-4255-8caf-4136c566a962',
      patronId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      level: 'gold',
      amount: 2500,
      proposedByAdminEmail: 'admin@example.com',
    });

    const invalidLogo = schema.insertEventSponsorshipSchema.safeParse({
      eventId: '3b241101-e2bb-4255-8caf-4136c566a962',
      patronId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      level: 'gold',
      amount: 2500,
      logoUrl: 'not-an-url',
      proposedByAdminEmail: 'admin@example.com',
    });

    expect(valid.success).toBe(true);
    expect(invalidLogo.success).toBe(false);

    if (valid.success) {
      expect(valid.data.isPubliclyVisible).toBe(true);
      expect(valid.data.status).toBe('proposed');
    }
  });
});
