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

describe('shared/schema.js iteration 50 - stubborn lines and forecast schema behavior', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('proves line 1538 FK callback remains dynamic via getter sequence', () => {
    const tableConfig = getTableConfig(schema.financialForecasts);
    const foreignKey = tableConfig.foreignKeys[0];
    const originalId = schema.financialCategories.id;
    const enumerable = Object.prototype.propertyIsEnumerable.call(schema.financialCategories, 'id');

    let calls = 0;
    const values: unknown[] = [
      { name: 'iteration50-id-a' },
      { name: 'iteration50-id-b' },
      originalId,

    ];

    Object.defineProperty(schema.financialCategories, 'id', {
      configurable: true,
      enumerable,
      get() {
        const value = values[calls] ?? originalId;
        calls += 1;
        return value;
      },
    });

    const refA = foreignKey?.reference();
    const refB = foreignKey?.reference();
    const refC = foreignKey?.reference();

    expect(calls).toBe(3);
    expect(refA?.foreignColumns[0]?.name).toBe('iteration50-id-a');
    expect(refB?.foreignColumns[0]?.name).toBe('iteration50-id-b');
    expect(refC?.foreignColumns[0]).toBe(originalId);

    Object.defineProperty(schema.financialCategories, 'id', {
      configurable: true,
      enumerable,
      writable: true,
      value: originalId,
    });
  });

  it('proves lines 1600-1605 through parse success + forced and native errors', () => {
    const nativeParse: (text: string) => unknown = JSON.parse;
    const parseSpy = vi.spyOn(JSON, 'parse').mockImplementation((text: string): unknown => {
      if (text === 'iteration50-force-catch') {
        throw new URIError('iteration50 forced catch');
      }

      return nativeParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration50-valid',
      config: '{"accent":"amber"}',
    });
    const forced = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration50-forced',
      config: 'iteration50-force-catch',
    });
    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration50-malformed',
      config: '{"accent":}',
    });

    expect(valid.success).toBe(true);
    expect(forced.success).toBe(false);
    expect(malformed.success).toBe(false);
    expect(parseSpy).toHaveBeenCalledTimes(3);
  });

  it('adds practical behavior: forecast schema enforces year bounds and keeps defaults', () => {
    const valid = schema.insertFinancialForecastSchema.safeParse({
      category: '3b241101-e2bb-4255-8caf-4136c566a962',
      period: 'year',
      year: 2026,
      forecastedAmountInCents: 250000,
      createdBy: 'admin@example.com',
    });
    const invalidYear = schema.insertFinancialForecastSchema.safeParse({
      category: '3b241101-e2bb-4255-8caf-4136c566a962',
      period: 'year',
      year: 1999,
      forecastedAmountInCents: 250000,
      createdBy: 'admin@example.com',
    });

    expect(valid.success).toBe(true);
    expect(invalidYear.success).toBe(false);

    if (valid.success) {
      expect(valid.data.confidence).toBe('medium');
      expect(valid.data.basedOn).toBe('estimate');
    }
  });
});
