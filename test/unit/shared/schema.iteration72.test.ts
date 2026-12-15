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

describe('shared/schema.js iteration 72 - stubborn proofs + useful behavior', () => {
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

    const sentinelA = { name: 'iteration72-id-a' };
    const sentinelB = { name: 'iteration72-id-b' };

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
      if (text === 'iteration72-force-catch') {
        throw new Error('iteration72 forced catch');
      }
      return nativeParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration72-valid',
      config: '{"theme":"iteration72"}',
    });
    const forced = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration72-forced',
      config: 'iteration72-force-catch',
    });
    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration72-malformed',
      config: '{"theme":}',
    });

    expect(valid.success).toBe(true);
    expect(forced.success).toBe(false);
    expect(malformed.success).toBe(false);
    expect(parseSpy).toHaveBeenCalledWith('{"theme":"iteration72"}');
    expect(parseSpy).toHaveBeenCalledWith('iteration72-force-catch');
    expect(parseSpy).toHaveBeenCalledWith('{"theme":}');
  });

  it('adds useful behavior: tracking metric schema validates metricType enum', () => {
    const valid = schema.insertTrackingMetricSchema.safeParse({
      entityType: 'member',
      entityId: 'member-1',
      entityEmail: 'member@gmail.com',
      metricType: 'engagement',
      metricValue: 42,
    });

    const invalid = schema.insertTrackingMetricSchema.safeParse({
      entityType: 'member',
      entityId: 'member-1',
      entityEmail: 'member@gmail.com',
      metricType: 'retention',
    });

    expect(valid.success).toBe(true);
    expect(invalid.success).toBe(false);
  });
});
