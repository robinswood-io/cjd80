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

describe('shared/schema.js iteration 38 - explicit execution proof for stubborn source-map lines', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('proves financialForecasts FK reference callback re-evaluates financialCategories.id (line 1538 path)', () => {
    const forecastConfig = getTableConfig(schema.financialForecasts);
    const foreignKey = forecastConfig.foreignKeys[0];

    expect(forecastConfig.foreignKeys).toHaveLength(1);
    expect(foreignKey?.onDelete).toBe('restrict');

    const originalId = schema.financialCategories.id;
    const sentinelColumn = { name: 'iteration38-sentinel-foreign-id' };

    Reflect.set(schema.financialCategories, 'id', sentinelColumn);

    const evaluated = foreignKey?.reference();

    expect(Object.is(evaluated?.foreignColumns[0], sentinelColumn)).toBe(true);
    expect(evaluated?.columns[0]?.name).toBe('category');

    Reflect.set(schema.financialCategories, 'id', originalId);

    const restored = foreignKey?.reference();
    expect(restored?.foreignColumns[0]).toBe(originalId);
    expect(restored?.foreignColumns[0]?.name).toBe('id');
  });

  it('proves branding config refine executes JSON.parse try and catch branches (line 1600 path)', () => {
    const originalParse: (text: string) => unknown = JSON.parse;
    const parseSpy = vi.spyOn(JSON, 'parse').mockImplementation((text: string): unknown => {
      if (text === 'iteration38-force-catch') {
        throw new SyntaxError('forced-iteration38');
      }

      return originalParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration38-valid',
      config: '{"active":true,"theme":"contrast"}',
    });

    const forcedCatch = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration38-catch',
      config: 'iteration38-force-catch',
    });

    expect(valid.success).toBe(true);
    expect(forcedCatch.success).toBe(false);

    expect(parseSpy).toHaveBeenCalledWith('{"active":true,"theme":"contrast"}');
    expect(parseSpy).toHaveBeenCalledWith('iteration38-force-catch');
    expect(parseSpy).toHaveBeenCalledTimes(2);

    if (!forcedCatch.success) {
      const configIssue = forcedCatch.error.issues.find((issue) => issue.path.join('.') === 'config');
      expect(configIssue?.message).toBe('Config must be valid JSON');
      return;
    }

    expect.unreachable('Expected forced parse failure to hit branding refine catch path');
  });
});
