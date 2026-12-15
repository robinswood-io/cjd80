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

describe('shared/schema.js iteration 64 - stubborn proofs + useful behavior', () => {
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

    const sentinelA = { name: 'iteration64-id-a' };
    const sentinelB = { name: 'iteration64-id-b' };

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
      if (text === 'iteration64-force-catch') {
        throw new Error('iteration64 forced catch');
      }
      return nativeParse(text);
    });

    const valid = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration64-valid',
      config: '{"theme":"iteration64"}',
    });
    const forced = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration64-forced',
      config: 'iteration64-force-catch',
    });
    const malformed = schema.insertBrandingConfigSchema.safeParse({
      key: 'iteration64-malformed',
      config: '{"theme":}',
    });

    expect(valid.success).toBe(true);
    expect(forced.success).toBe(false);
    expect(malformed.success).toBe(false);
    expect(parseSpy).toHaveBeenCalledWith('{"theme":"iteration64"}');
    expect(parseSpy).toHaveBeenCalledWith('iteration64-force-catch');
    expect(parseSpy).toHaveBeenCalledWith('{"theme":}');
  });

  it('adds useful behavior: insertEventSchema validates helloAsso link domain rule', () => {
    const valid = schema.insertEventSchema.safeParse({
      title: 'Atelier IA',
      date: '2026-05-02T10:00:00.000Z',
      helloAssoLink: 'https://www.helloasso.com/associations/test/events/demo',
    });

    const invalid = schema.insertEventSchema.safeParse({
      title: 'Atelier IA',
      date: '2026-05-02T10:00:00.000Z',
      helloAssoLink: 'https://example.com/events/demo',
    });

    expect(valid.success).toBe(true);
    expect(invalid.success).toBe(false);
  });
});
