import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, expectArrayContaining, expectEqualUnknown, hasObjectKeys } from '../../utils/bun-test-compat';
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

describe('shared/schema.js iteration 33 - focused coverage around financial + config blocks', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers financial forecasts table indexes and foreign key callback branch', () => {
    const forecastsConfig = getTableConfig(schema.financialForecasts);

    expectEqualUnknown(
      forecastsConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'financial_forecasts_category_idx',
        'financial_forecasts_period_idx',
        'financial_forecasts_year_idx',
        'financial_forecasts_period_year_idx',
      ]),
    );

    expect(forecastsConfig.foreignKeys).toHaveLength(1);

    const forecastFk = forecastsConfig.foreignKeys[0]?.reference();
    expect(forecastFk?.foreignTable).toBe(schema.financialCategories);
    expect(forecastFk?.columns.map((column) => column.name)).toEqual(['category']);
    expect(forecastFk?.foreignColumns.map((column) => column.name)).toEqual(['id']);
  });

  it('covers financial expenses dual foreign keys and related indexes', () => {
    const expensesConfig = getTableConfig(schema.financialExpenses);

    expectEqualUnknown(
      expensesConfig.indexes.map((indexDef) => indexDef.config.name),
      expectArrayContaining([
        'financial_expenses_category_idx',
        'financial_expenses_expense_date_idx',
        'financial_expenses_budget_id_idx',
        'financial_expenses_created_by_idx',
      ]),
    );

    expect(expensesConfig.foreignKeys).toHaveLength(2);

    const foreignTables = expensesConfig.foreignKeys.map((fk) => fk.reference()?.foreignTable);
    expectEqualUnknown(foreignTables, expectArrayContaining([schema.financialCategories, schema.financialBudgets]));

    const foreignColumns = expensesConfig.foreignKeys.map((fk) => fk.reference()?.foreignColumns.map((c) => c.name));
    expectEqualUnknown(foreignColumns, expectArrayContaining([['id'], ['id']]));
  });

  it('covers branding JSON refine success/failure and nearby config schema paths', () => {
    const brandingValid = schema.insertBrandingConfigSchema.parse({
      key: 'dashboard-theme',
      config: '{"palette":{"primary":"#123456"}}',
      createdAt: new Date('2036-06-01T08:00:00.000Z'),
    });

    expect(brandingValid.key).toBe('dashboard-theme');
    expect(brandingValid.config).toContain('palette');

    const brandingInvalid = schema.insertBrandingConfigSchema.safeParse({
      key: 'broken-json',
      config: '{"palette":,}',
    });
    expect(brandingInvalid.success).toBe(false);

    const emailConfig = schema.insertEmailConfigSchema.parse({
      host: 'smtp.example.org',
      port: 587,
      secure: false,
      fromEmail: 'ops@example.org',
      provider: 'ovh',
      createdAt: new Date('2036-06-01T09:00:00.000Z'),
    });
    expect(emailConfig.provider).toBe('ovh');

    const featureWithDefaults = schema.insertFeatureConfigSchema.parse({
      featureKey: 'beta-widget',
    });
    expect(featureWithDefaults.enabled).toBe(true);

    const invalidFeature = schema.insertFeatureConfigSchema.safeParse({
      featureKey: '',
    });
    expect(invalidFeature.success).toBe(false);
  });
});
