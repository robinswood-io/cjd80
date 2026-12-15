import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys, toUnknownArray } from '../../utils/bun-test-compat';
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

type RelationConfigShape = {
  fields?: Array<{ name: string }>;
  references?: Array<{ name: string }>;
  relationName?: string;
};

type RelationStub = {
  kind: 'one' | 'many';
  table: unknown;
  config: RelationConfigShape | undefined;
  fieldName: string | null;
  withFieldName: (name: string) => RelationStub;
};

function makeRelation(kind: 'one' | 'many', table: unknown, config?: RelationConfigShape): RelationStub {
  const relation: RelationStub = {
    kind,
    table,
    config,
    fieldName: null,
    withFieldName(name: string): RelationStub {
      relation.fieldName = name;
      return relation;
    },
  };

  return relation;
}

function toNamedColumns(value: unknown): Array<{ name: string }> | undefined {
  if (!Array.isArray(value)) return undefined;
  return toUnknownArray(value).flatMap((item) => {
    if (typeof item !== 'object' || item === null) return [];
    const name: unknown = Reflect.get(item, 'name');
    return typeof name === 'string' ? [{ name }] : [];
  });
}

function toRelationStub(v: unknown): RelationStub | null {
  if (typeof v !== 'object' || v === null) return null;
  const kind: unknown = Reflect.get(v, 'kind');
  const table: unknown = Reflect.get(v, 'table');
  const config: unknown = Reflect.get(v, 'config');
  const fieldName: unknown = Reflect.get(v, 'fieldName');
  const withFieldName: unknown = Reflect.get(v, 'withFieldName');
  if ((kind !== 'one' && kind !== 'many') || typeof withFieldName !== 'function') return null;
  let parsedConfig: RelationConfigShape | undefined;
  if (typeof config === 'object' && config !== null) {
    const fields = toNamedColumns(Reflect.get(config, 'fields'));
    const references = toNamedColumns(Reflect.get(config, 'references'));
    const relationName: unknown = Reflect.get(config, 'relationName');
    parsedConfig = {
      ...(fields ? { fields } : {}),
      ...(references ? { references } : {}),
      ...(typeof relationName === 'string' ? { relationName } : {}),
    };
  }
  return {
    kind,
    table,
    config: parsedConfig,
    fieldName: typeof fieldName === 'string' ? fieldName : null,
    withFieldName: (name: string) => {
      Reflect.apply(withFieldName, v, [name]);
      return makeRelation(kind, table, parsedConfig);
    },
  };
}

function evalRelationsMap(
  relation: object,
  one: (table: unknown, config?: RelationConfigShape) => RelationStub,
  many: (table: unknown, config?: RelationConfigShape) => RelationStub,
): Record<string, RelationStub> {
  const cfgFn: unknown = Reflect.get(relation, 'config');
  if (typeof cfgFn !== 'function') return {};
  const raw: unknown = Reflect.apply(cfgFn, relation, [{ one, many }]);
  if (typeof raw !== 'object' || raw === null) return {};
  const out: Record<string, RelationStub> = {};
  for (const k of Object.keys(raw)) {
    const v: unknown = Reflect.get(raw, k);
    const stub = toRelationStub(v);
    if (stub) out[k] = stub;
  }
  return out;
}

describe('shared/schema.js iteration 39 - practical gains around forecasts relations and branding refine', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('executes financial category + forecast relation config callbacks with explicit field wiring', () => {
    const one = (table: unknown, config?: RelationConfigShape) => makeRelation('one', table, config);
    const many = (table: unknown, config?: RelationConfigShape) => makeRelation('many', table, config);

    const forecastsRelations = evalRelationsMap(schema.financialForecastsRelations, one, many);
    const categoriesRelations = evalRelationsMap(schema.financialCategoriesRelations, one, many);

    expect(Object.keys(forecastsRelations)).toEqual(['category']);
    expect(forecastsRelations['category']?.fieldName).toBe('category');
    expect(forecastsRelations['category']?.kind).toBe('one');

    const forecastCategoryConfig = forecastsRelations['category']?.config;

    expect((forecastCategoryConfig?.fields ?? []).map((column) => column.name)).toEqual(['category']);
    expect((forecastCategoryConfig?.references ?? []).map((column) => column.name)).toEqual(['id']);

    expect(categoriesRelations['forecasts']?.fieldName).toBe('forecasts');
    expect(categoriesRelations['forecasts']?.kind).toBe('many');
    expect(categoriesRelations['forecasts']?.table).toBe(schema.financialForecasts);

    const parentConfig = categoriesRelations['parent']?.config;
    const childrenConfig = categoriesRelations['children']?.config;

    expect(parentConfig?.relationName).toBe('categoryParent');
    expect(childrenConfig?.relationName).toBe('categoryParent');
  });

  it('revalidates financialForecasts FK callback path with temporary sentinel target', () => {
    const forecastConfig = getTableConfig(schema.financialForecasts);
    const foreignKey = forecastConfig.foreignKeys[0];

    expect(forecastConfig.foreignKeys).toHaveLength(1);
    expect(foreignKey?.onDelete).toBe('restrict');

    const originalId = schema.financialCategories.id;
    const sentinelColumn = { name: 'iteration39-sentinel-id' };

    Reflect.set(schema.financialCategories, 'id', sentinelColumn);

    const mutatedReference = foreignKey?.reference();
    expect(Object.is(mutatedReference?.foreignColumns[0], sentinelColumn)).toBe(true);

    Reflect.set(schema.financialCategories, 'id', originalId);

    const restoredReference = foreignKey?.reference();
    expect(restoredReference?.foreignColumns[0]).toBe(originalId);
  });

  it('validates branding config refine with createdAt pass-through and malformed JSON failure', () => {
    const parseSpy = vi.spyOn(JSON, 'parse');

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration39-branding',
      config: '{"layout":"cards","accent":"#10b981"}',
      createdAt: new Date('2039-01-01T00:00:00.000Z'),
    });

    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration39-branding-invalid',
      config: '{"layout":}',
    });

    expect(valid.success).toBe(true);
    expect(malformed.success).toBe(false);
    expect(parseSpy).toHaveBeenCalledWith('{"layout":"cards","accent":"#10b981"}');
    expect(parseSpy).toHaveBeenCalledWith('{"layout":}');

    if (valid.success) {
      expect(valid.data.createdAt?.toISOString()).toBe('2039-01-01T00:00:00.000Z');
    }

    if (!malformed.success) {
      const configIssue = malformed.error.issues.find((issue) => issue.path.join('.') === 'config');
      expect(configIssue?.message).toBe('Config must be valid JSON');
      return;
    }

    expect.unreachable('Expected malformed JSON to fail branding config parsing');
  });
});
