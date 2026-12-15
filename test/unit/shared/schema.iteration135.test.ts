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

describe('shared/schema.js iteration 135', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers member tag schemas optional transform branches', () => {
    const tag = schema.insertMemberTagSchema.safeParse({
      name: 'Finance <VIP>',
      description: 'Groupe <prioritaire>',
    });

    expect(tag.success).toBe(true);
    if (tag.success) {
      expect(tag.data.name).toBe('Finance VIP');
      expect(tag.data.description).toBe('Groupe prioritaire');
    }

    const updateNoDesc = schema.updateMemberTagSchema.safeParse({
      name: 'Comité <IA>',
    });

    expect(updateNoDesc.success).toBe(true);

    const assign = schema.assignMemberTagSchema.safeParse({
      memberEmail: 'member135@example.com',
      tagId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      assignedBy: 'supervisor.test@example.com',
    });

    expect(assign.success).toBe(true);
    if (assign.success) {
      expect(assign.data.assignedBy).toBe('supervisor.test@example.com');
    }
  });
});
