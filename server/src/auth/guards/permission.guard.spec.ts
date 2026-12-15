import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { createIsolatedRequire, loadIsolatedModule } from '../../../../test/utils/bun-test-compat';
import { PERMISSION_KEY } from '../decorators/permissions.decorator';
import type { PermissionGuard as PermissionGuardType } from './permission.guard';

const cjsRequire = createIsolatedRequire(import.meta.url);

const ADMIN_ROLES = {
  SUPER_ADMIN: 'super_admin',
  IDEAS_READER: 'ideas_reader',
  IDEAS_MANAGER: 'ideas_manager',
  EVENTS_READER: 'events_reader',
  EVENTS_MANAGER: 'events_manager',
};

const hasPermission = (userRole: unknown, permission: unknown): boolean => {
  if (typeof userRole !== 'string') return false;
  if (userRole === ADMIN_ROLES.SUPER_ADMIN) return true;
  if (typeof permission !== 'string') return false;

  switch (permission) {
    case 'ideas.read':
      return [ADMIN_ROLES.IDEAS_READER, ADMIN_ROLES.IDEAS_MANAGER].includes(userRole);
    case 'ideas.write':
    case 'ideas.delete':
    case 'ideas.manage':
      return userRole === ADMIN_ROLES.IDEAS_MANAGER;
    case 'events.read':
      return [ADMIN_ROLES.EVENTS_READER, ADMIN_ROLES.EVENTS_MANAGER].includes(userRole);
    case 'events.write':
    case 'events.delete':
    case 'events.manage':
      return userRole === ADMIN_ROLES.EVENTS_MANAGER;
    case 'admin.view':
      return true;
    case 'admin.edit':
      return [ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER].includes(userRole);
    case 'admin.manage':
      return false;
    default:
      return false;
  }
};

describe('PermissionGuard', () => {
  describe('Ideas permissions', () => {
    it('should allow ideas.read for IDEAS_READER', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_READER, 'ideas.read')).toBe(true);
    });

    it('should allow ideas.read for IDEAS_MANAGER', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'ideas.read')).toBe(true);
    });

    it('should allow ideas.write for IDEAS_MANAGER only', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'ideas.write')).toBe(true);
    });

    it('should reject ideas.write for IDEAS_READER', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_READER, 'ideas.write')).toBe(false);
    });

    it('should allow ideas.delete for IDEAS_MANAGER only', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'ideas.delete')).toBe(true);
    });

    it('should reject ideas.delete for IDEAS_READER', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_READER, 'ideas.delete')).toBe(false);
    });

    it('should allow ideas.manage for IDEAS_MANAGER', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'ideas.manage')).toBe(true);
    });
  });

  describe('Events permissions', () => {
    it('should allow events.read for EVENTS_READER', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_READER, 'events.read')).toBe(true);
    });

    it('should allow events.read for EVENTS_MANAGER', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_MANAGER, 'events.read')).toBe(true);
    });

    it('should allow events.write for EVENTS_MANAGER only', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_MANAGER, 'events.write')).toBe(true);
    });

    it('should reject events.write for EVENTS_READER', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_READER, 'events.write')).toBe(false);
    });

    it('should allow events.delete for EVENTS_MANAGER only', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_MANAGER, 'events.delete')).toBe(true);
    });

    it('should reject events.delete for EVENTS_READER', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_READER, 'events.delete')).toBe(false);
    });

    it('should allow events.manage for EVENTS_MANAGER', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_MANAGER, 'events.manage')).toBe(true);
    });
  });

  describe('Admin permissions', () => {
    it('should allow admin.view for all authenticated users', () => {
      const roles = [
        ADMIN_ROLES.SUPER_ADMIN,
        ADMIN_ROLES.IDEAS_READER,
        ADMIN_ROLES.IDEAS_MANAGER,
        ADMIN_ROLES.EVENTS_READER,
        ADMIN_ROLES.EVENTS_MANAGER,
      ];

      roles.forEach((role) => {
        expect(hasPermission(role, 'admin.view')).toBe(true);
      });
    });

    it('should allow admin.edit for managers', () => {
      const managerRoles = [ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER];

      managerRoles.forEach((role) => {
        expect(hasPermission(role, 'admin.edit')).toBe(true);
      });
    });

    it('should reject admin.edit for readers', () => {
      const readerRoles = [ADMIN_ROLES.IDEAS_READER, ADMIN_ROLES.EVENTS_READER];

      readerRoles.forEach((role) => {
        expect(hasPermission(role, 'admin.edit')).toBe(false);
      });
    });

    it('should reject admin.manage for all non-super-admin roles', () => {
      const nonSuperAdminRoles = [
        ADMIN_ROLES.IDEAS_READER,
        ADMIN_ROLES.IDEAS_MANAGER,
        ADMIN_ROLES.EVENTS_READER,
        ADMIN_ROLES.EVENTS_MANAGER,
      ];

      nonSuperAdminRoles.forEach((role) => {
        expect(hasPermission(role, 'admin.manage')).toBe(false);
      });
    });
  });

  describe('Super Admin role', () => {
    it('should allow SUPER_ADMIN access to all permissions', () => {
      const permissions = [
        'ideas.read',
        'ideas.write',
        'ideas.delete',
        'ideas.manage',
        'events.read',
        'events.write',
        'events.delete',
        'events.manage',
        'admin.view',
        'admin.edit',
        'admin.manage',
      ];

      permissions.forEach((permission) => {
        expect(hasPermission(ADMIN_ROLES.SUPER_ADMIN, permission)).toBe(true);
      });
    });
  });

  describe('Unknown permissions', () => {
    it('should allow SUPER_ADMIN unknown permissions', () => {
      expect(hasPermission(ADMIN_ROLES.SUPER_ADMIN, 'unknown.permission')).toBe(true);
    });

    it('should reject unknown permissions for other roles', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'unknown.permission')).toBe(false);
    });

    it('should reject invalid permission strings', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'invalid')).toBe(false);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty role string', () => {
      expect(hasPermission('', 'ideas.read')).toBe(false);
    });

    it('should handle null-like role', () => {
      expect(hasPermission(null, 'ideas.read')).toBe(false);
    });

    it('should handle undefined permission', () => {
      expect(hasPermission(ADMIN_ROLES.SUPER_ADMIN, undefined)).toBe(true);
    });
  });

  describe('Cross-domain permission restrictions', () => {
    it('should not allow IDEAS_MANAGER to access events.write', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_MANAGER, 'events.write')).toBe(false);
    });

    it('should not allow EVENTS_MANAGER to access ideas.write', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_MANAGER, 'ideas.write')).toBe(false);
    });

    it('should not allow IDEAS_READER to access events permissions', () => {
      expect(hasPermission(ADMIN_ROLES.IDEAS_READER, 'events.read')).toBe(false);
    });

    it('should not allow EVENTS_READER to access ideas permissions', () => {
      expect(hasPermission(ADMIN_ROLES.EVENTS_READER, 'ideas.read')).toBe(false);
    });
  });

  describe('Permission matrix validation', () => {
    it('should enforce ideas read-only for IDEAS_READER', () => {
      const ideasPermissions = ['ideas.read', 'ideas.write', 'ideas.delete', 'ideas.manage'];
      const readablePermissions = ideasPermissions.filter((p) =>
        hasPermission(ADMIN_ROLES.IDEAS_READER, p),
      );

      expect(readablePermissions).toEqual(['ideas.read']);
    });

    it('should enforce ideas full access for IDEAS_MANAGER', () => {
      const ideasPermissions = ['ideas.read', 'ideas.write', 'ideas.delete', 'ideas.manage'];
      const accessiblePermissions = ideasPermissions.filter((p) =>
        hasPermission(ADMIN_ROLES.IDEAS_MANAGER, p),
      );

      expect(accessiblePermissions).toEqual(ideasPermissions);
    });

    it('should enforce events read-only for EVENTS_READER', () => {
      const eventsPermissions = ['events.read', 'events.write', 'events.delete', 'events.manage'];
      const readablePermissions = eventsPermissions.filter((p) =>
        hasPermission(ADMIN_ROLES.EVENTS_READER, p),
      );

      expect(readablePermissions).toEqual(['events.read']);
    });

    it('should enforce events full access for EVENTS_MANAGER', () => {
      const eventsPermissions = ['events.read', 'events.write', 'events.delete', 'events.manage'];
      const accessiblePermissions = eventsPermissions.filter((p) =>
        hasPermission(ADMIN_ROLES.EVENTS_MANAGER, p),
      );

      expect(accessiblePermissions).toEqual(eventsPermissions);
    });
  });
});

describe('PermissionGuard canActivate', () => {
  let guard: PermissionGuardType;
  let reflector: Reflector;
  let reflectorGetSpy: Mock<Reflector['get']>;
  let schemaHasPermissionMock: ReturnType<typeof vi.fn>;

  const buildContext = (
    handler: () => void,
    user?: { role: string },
  ): ExecutionContext => {
    const context = new ExecutionContextHost([{ user }, {}, undefined], undefined, handler);
    context.setType('http');
    return context;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    schemaHasPermissionMock = vi.fn();
    cjsRequire.mockModule('../../../../shared/schema', () => ({
      hasPermission: schemaHasPermissionMock,
      ADMIN_ROLES: {
        SUPER_ADMIN: 'super_admin',
      },
    }));

    const { PermissionGuard } = loadIsolatedModule<{ PermissionGuard: typeof PermissionGuardType }>(
      cjsRequire,
      './permission.guard',
      ['PermissionGuard'],
    );

    reflector = new Reflector();
    reflectorGetSpy = spyOn(reflector, 'get');
    guard = new PermissionGuard(reflector);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cjsRequire.resetModules();
  });

  it('should allow access when no permission metadata is defined', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue(undefined);
    const context = buildContext(handler, { role: 'ideas_reader' });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(reflectorGetSpy).toHaveBeenCalledWith(PERMISSION_KEY, handler);
    expect(schemaHasPermissionMock).not.toHaveBeenCalled();
  });

  it('should allow access when permission metadata is empty string', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('');
    const context = buildContext(handler, { role: 'events_reader' });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(schemaHasPermissionMock).not.toHaveBeenCalled();
  });

  it('should throw ForbiddenException when permission is required but user is missing', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('admin.view');
    const context = buildContext(handler);

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(context)).toThrow('Authentication required');
  });

  it('should call hasPermission with user role and required permission', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('ideas.read');
    schemaHasPermissionMock.mockReturnValue(true);
    const context = buildContext(handler, { role: 'ideas_reader' });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(schemaHasPermissionMock).toHaveBeenCalledWith('ideas_reader', 'ideas.read');
  });

  it('should allow super_admin when permission helper grants access', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('admin.manage');
    schemaHasPermissionMock.mockReturnValue(true);
    const context = buildContext(handler, { role: 'super_admin' });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(schemaHasPermissionMock).toHaveBeenCalledWith('super_admin', 'admin.manage');
  });

  it('should throw ForbiddenException when helper denies access', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('events.write');
    schemaHasPermissionMock.mockReturnValue(false);
    const context = buildContext(handler, { role: 'events_reader' });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(context)).toThrow("Permission 'events.write' required");
  });

  it('should deny a user without requested admin permission', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('admin.manage');
    schemaHasPermissionMock.mockReturnValue(false);
    const context = buildContext(handler, { role: 'ideas_manager' });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    expect(schemaHasPermissionMock).toHaveBeenCalledWith('ideas_manager', 'admin.manage');
  });

  it('should evaluate metadata from the current handler branch', () => {
    const handler = () => {};
    reflectorGetSpy.mockReturnValue('ideas.delete');
    schemaHasPermissionMock.mockReturnValue(true);
    const context = buildContext(handler, { role: 'ideas_manager' });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
    expect(reflectorGetSpy).toHaveBeenCalledWith(PERMISSION_KEY, handler);
  });
});
