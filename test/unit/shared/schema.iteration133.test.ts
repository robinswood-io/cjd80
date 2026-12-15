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

describe('shared/schema.js iteration 133', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers insertInscriptionSchema optional transforms with empty/filled values', () => {
    const minimal = schema.insertInscriptionSchema.safeParse({
      eventId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      name: 'Marie Claire',
      email: 'marie.claire@example.com',
    });

    expect(minimal.success).toBe(true);

    const enriched = schema.insertInscriptionSchema.safeParse({
      eventId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      name: 'Jean Dupont',
      email: 'jean.dupont@example.com',
      company: 'Société <CJD>',
      phone: '06<11>22 33',
      comments: 'Présent <avec invité>',
    });

    expect(enriched.success).toBe(true);
    if (enriched.success) {
      expect(enriched.data.company).toBe('Société CJD');
      expect(enriched.data.phone).toBe('061122 33');
      expect(enriched.data.comments).toBe('Présent avec invité');
    }
  });
});
