import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys } from '../../utils/bun-test-compat';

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

function getProp(target: unknown, key: string): unknown {
  return typeof target === 'object' && target !== null ? Reflect.get(target, key) : undefined;
}

function extractTransform(field: unknown): (value: string | undefined) => string | undefined {
  const unwrap = getProp(field, 'unwrap');
  if (typeof unwrap !== 'function') {
    throw new Error('Expected optional wrapper with unwrap()');
  }
  const unwrapped: unknown = Reflect.apply(unwrap, field, []);
  const def = getProp(unwrapped, ['_', 'def'].join(''));
  const out = getProp(def, 'out');
  const outDef = getProp(out, ['_', 'def'].join(''));
  const transform = getProp(outDef, 'transform');

  if (typeof transform !== 'function') {
    throw new Error('Expected transform function on unwrapped schema');
  }

  return (value: string | undefined) => {
    const res: unknown = Reflect.apply(transform, outDef, [value]);
    return typeof res === 'string' || res === undefined ? res : undefined;
  };
}

describe('shared/schema.js iteration 20 - hard-to-hit transform fallback branches', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('executes logoUrl transform false/true ternary branches directly', () => {
    const def = getProp(schema.insertEventSponsorshipSchema, 'def');
    const inn = getProp(def, 'in');
    const shape = getProp(inn, 'shape');
    const logoTransform = extractTransform(getProp(shape, 'logoUrl'));

    expect(logoTransform(undefined)).toBeUndefined();
    expect(logoTransform('https://example.org/logo.png')).toBe('https://example.org/logo.png');
  });

  it('executes websiteUrl transform false/true ternary branches directly', () => {
    const def = getProp(schema.insertEventSponsorshipSchema, 'def');
    const inn = getProp(def, 'in');
    const shape = getProp(inn, 'shape');
    const websiteTransform = extractTransform(getProp(shape, 'websiteUrl'));

    expect(websiteTransform(undefined)).toBeUndefined();
    expect(websiteTransform('https://example.org')).toBe('https://example.org');
  });
});
