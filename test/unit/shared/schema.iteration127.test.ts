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

describe('shared/schema.js iteration 127', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers updatePatronUpdateSchema regex and sanitize transforms', () => {
    const valid = schema.updatePatronUpdateSchema.safeParse({
      startTime: '09:45',
      notes: 'Rappel <important>',
      description: 'Texte <nettoyé>',
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.startTime).toBe('09:45');
      expect(valid.data.notes).toBe('Rappel important');
      expect(valid.data.description).toBe('Texte nettoyé');
    }

    const invalid = schema.updatePatronUpdateSchema.safeParse({
      startTime: '24:70',
    });

    expect(invalid.success).toBe(false);
  });
});
