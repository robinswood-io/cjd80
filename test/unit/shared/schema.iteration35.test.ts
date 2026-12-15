import { beforeEach, describe, expect, it } from 'bun:test';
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

describe('shared/schema.js iteration 35 - focused branches around financial forecasts and branding config', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('resolves financialForecasts category foreign key reference callback', () => {
    const forecastsTableConfig = getTableConfig(schema.financialForecasts);
    expect(forecastsTableConfig.foreignKeys).toHaveLength(1);

    const fkReference = forecastsTableConfig.foreignKeys[0]?.reference();
    expect(fkReference?.foreignTable).toBe(schema.financialCategories);
    expect(fkReference?.columns.map((column) => column.name)).toEqual(['category']);
    expect(fkReference?.foreignColumns.map((column) => column.name)).toEqual(['id']);
  });

  it('accepts valid JSON object and array strings in branding config refine success branch', () => {
    const objectConfig = schema.insertBrandingConfigSchema.parse({
      key: 'branding-object',
      config: '{"theme":"sunrise","primary":"#f97316"}',
    });
    expect(objectConfig.key).toBe('branding-object');

    const arrayConfig = schema.insertBrandingConfigSchema.parse({
      key: 'branding-array',
      config: '["header","footer"]',
    });
    expect(arrayConfig.config).toBe('["header","footer"]');
  });

  it('rejects invalid JSON string in branding config refine catch branch', () => {
    const parsed = schema.insertBrandingConfigSchema.safeParse({
      key: 'invalid-json',
      config: '{"theme":}',
    });

    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      expect(parsed.error.issues[0]?.path).toEqual(['config']);
      expect(parsed.error.issues[0]?.message).toBe('Config must be valid JSON');
      return;
    }

    expect.unreachable('Expected invalid JSON in branding config to fail');
  });
});
