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

describe('shared/schema.js iteration 131', () => {
  let schema: SchemaModule;

  beforeEach(() => {
    schema = loadSchemaModule();
  });

  it('covers error constructors and remaining role helper switch branches', () => {
    const dbError = new schema.DatabaseError('db error');
    const notFoundError = new schema.NotFoundError('missing');

    expect(dbError.name).toBe('DatabaseError');
    expect(notFoundError.name).toBe('NotFoundError');

    expect(schema.hasPermission(schema.ADMIN_ROLES.SUPER_ADMIN, 'admin.manage')).toBe(true);
    expect(schema.hasPermission(schema.ADMIN_ROLES.EVENTS_READER, 'events.read')).toBe(true);
    expect(schema.hasPermission(schema.ADMIN_ROLES.EVENTS_MANAGER, 'events.manage')).toBe(true);
    expect(schema.hasPermission(schema.ADMIN_ROLES.IDEAS_MANAGER, 'ideas.manage')).toBe(true);
    expect(schema.hasPermission(schema.ADMIN_ROLES.IDEAS_READER, 'ideas.read')).toBe(true);
    expect(schema.hasPermission(schema.ADMIN_ROLES.IDEAS_READER, 'unknown.permission')).toBe(false);

    expect(schema.getRoleDisplayName(schema.ADMIN_ROLES.EVENTS_READER)).toBe('Consultation des événements');
    expect(schema.getRoleDisplayName(schema.ADMIN_ROLES.EVENTS_MANAGER)).toBe('Gestion des événements');

    const ideasManagerPermissions = schema.getRolePermissions(schema.ADMIN_ROLES.IDEAS_MANAGER);
    const eventsManagerPermissions = schema.getRolePermissions(schema.ADMIN_ROLES.EVENTS_MANAGER);

    expect(ideasManagerPermissions).toContain('Gestion des votes');
    expect(eventsManagerPermissions).toContain('Gestion des inscriptions et absences');
    expect(schema.getRolePermissions('role-inconnu')).toEqual([]);
  });
});
