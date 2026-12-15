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

describe('shared/schema.js iteration 140', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers additional role-helper switch branches and invalid role guard', () => {
    expect(schema.hasPermission(schema.ADMIN_ROLES.IDEAS_MANAGER, 'admin.edit')).toBe(true);
    expect(schema.hasPermission(schema.ADMIN_ROLES.EVENTS_READER, 'admin.edit')).toBe(false);
    expect(Reflect.apply(schema.hasPermission, schema, [42, 'ideas.read'])).toBe(false);

    expect(schema.getRoleDisplayName(schema.ADMIN_ROLES.SUPER_ADMIN)).toBe('Super Administrateur');
    expect(schema.getRoleDisplayName('other-role')).toBe('Rôle inconnu');

    expect(schema.getRolePermissions(schema.ADMIN_ROLES.SUPER_ADMIN)).toEqual([
      'Toutes les permissions',
      'Gestion des administrateurs',
    ]);
    expect(schema.getRolePermissions('other-role')).toEqual([]);
  });
});
