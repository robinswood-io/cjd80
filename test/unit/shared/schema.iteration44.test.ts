import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys, toUnknownArray } from '../../utils/bun-test-compat';
import { getTableConfig } from 'drizzle-orm/pg-core';

type SchemaModule = typeof import('../../../shared/schema');

type NamedColumn = { name: string };

type RelationConfigShape = {
  fields?: NamedColumn[];
  references?: NamedColumn[];
  relationName?: string;
};

type RelationStub = {
  kind: 'one' | 'many';
  table: unknown;
  config: RelationConfigShape | undefined;
  fieldName: string | null;
  withFieldName: (name: string) => RelationStub;
};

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

function toNamedColumns(value: unknown): NamedColumn[] | undefined {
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

describe('shared/schema.js iteration 44 - targeted stubborn lines + practical relation/schema checks', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('executes FK callback around line 1538 with two dynamic foreign id sources', () => {
    const forecastsConfig = getTableConfig(schema.financialForecasts);
    const fk = forecastsConfig.foreignKeys[0];

    expect(forecastsConfig.foreignKeys).toHaveLength(1);
    expect(fk?.onDelete).toBe('restrict');

    const original = schema.financialCategories.id;
    const sentinelA = { name: 'iteration44-id-a' };
    const sentinelB = { name: 'iteration44-id-b' };

    Reflect.set(schema.financialCategories, 'id', sentinelA);
    const refA = fk?.reference();

    Reflect.set(schema.financialCategories, 'id', sentinelB);
    const refB = fk?.reference();

    Reflect.set(schema.financialCategories, 'id', original);
    const refOriginal = fk?.reference();

    expect(refA?.columns[0]?.name).toBe('category');
    expect(Object.is(refA?.foreignColumns[0], sentinelA)).toBe(true);
    expect(Object.is(refB?.foreignColumns[0], sentinelB)).toBe(true);
    expect(refOriginal?.foreignColumns[0]).toBe(original);
  });

  it('executes refine JSON.parse success and catch paths around lines 1600-1605', () => {
    const realParse: (text: string) => unknown = JSON.parse;
    const parseSpy = vi.spyOn(JSON, 'parse').mockImplementation((text: string): unknown => {
      if (text === 'iteration44-force-catch') {
        throw new SyntaxError('iteration44 forced catch');
      }

      return realParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration44-valid',
      config: '{"layout":"grid"}',
    });

    const forcedCatch = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration44-catch',
      config: 'iteration44-force-catch',
    });

    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration44-malformed',
      config: '{"layout":}',
    });

    expect(valid.success).toBe(true);
    expect(forcedCatch.success).toBe(false);
    expect(malformed.success).toBe(false);

    expect(parseSpy).toHaveBeenCalledWith('{"layout":"grid"}');
    expect(parseSpy).toHaveBeenCalledWith('iteration44-force-catch');
    expect(parseSpy).toHaveBeenCalledWith('{"layout":}');
  });

  it('executes relation config callbacks for budgets and expenses', () => {
    const one = (table: unknown, config?: RelationConfigShape) => makeRelation('one', table, config);
    const many = (table: unknown, config?: RelationConfigShape) => makeRelation('many', table, config);

    const budgetsRelations = evalRelationsMap(schema.financialBudgetsRelations, one, many);
    const expensesRelations = evalRelationsMap(schema.financialExpensesRelations, one, many);

    expect(budgetsRelations['category']?.fieldName).toBe('category');
    expect(budgetsRelations['expenses']?.fieldName).toBe('expenses');
    expect(expensesRelations['category']?.fieldName).toBe('category');
    expect(expensesRelations['budget']?.fieldName).toBe('budget');

    const budgetCategory = budgetsRelations['category']?.config;
    const expenseBudget = expensesRelations['budget']?.config;

    expect((budgetCategory?.fields ?? []).map((column) => column.name)).toEqual(['category']);
    expect((budgetCategory?.references ?? []).map((column) => column.name)).toEqual(['id']);
    expect((expenseBudget?.fields ?? []).map((column) => column.name)).toEqual(['budget_id']);
    expect((expenseBudget?.references ?? []).map((column) => column.name)).toEqual(['id']);
  });

  it('covers practical forecast schema behavior: defaults + invalid quarter rejection', () => {
    const valid = schema.insertFinancialForecastSchema.safeParse({
      category: '3b241101-e2bb-4255-8caf-4136c566a962',
      period: 'year',
      year: 2044,
      forecastedAmountInCents: 99000,
      createdBy: 'admin@example.com',
    });

    const invalidQuarter = schema.insertFinancialForecastSchema.safeParse({
      category: '3b241101-e2bb-4255-8caf-4136c566a962',
      period: 'quarter',
      year: 2044,
      quarter: 5,
      forecastedAmountInCents: 100,
      createdBy: 'admin@example.com',
    });

    expect(valid.success).toBe(true);

    if (valid.success) {
      expect(valid.data.confidence).toBe('medium');
      expect(valid.data.basedOn).toBe('estimate');
    }

    expect(invalidQuarter.success).toBe(false);
  });
});
