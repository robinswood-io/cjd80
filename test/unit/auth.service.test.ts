import { afterEach, beforeEach, describe, expect, it, setSystemTime, vi } from 'bun:test';
import type { Admin } from '../../shared/schema';
import type { AuthService as AuthServiceType } from '../../server/src/auth/auth.service';
import { createIsolatedRequire, createStubbedStorageService, loadIsolatedModule } from '../utils/bun-test-compat';

const cjsRequire = createIsolatedRequire(import.meta.url);

function createAdminFixture(overrides: Partial<Admin> = {}): Admin {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    password: null,
    addedBy: null,
    role: 'admin',
    status: 'active',
    isActive: true,
    notificationEmail: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('AuthService', () => {
  let authService: AuthServiceType;
  let getUserMock: ReturnType<typeof vi.fn>;
  let baseTime: Date;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    baseTime = new Date('2026-02-01T12:00:00.000Z');
    setSystemTime(baseTime);

    cjsRequire.mockModule('../../server/lib/logger', () => ({
      logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
    }));

    const { AuthService } = loadIsolatedModule<{ AuthService: typeof AuthServiceType }>(
      cjsRequire,
      '../../server/src/auth/auth.service',
      ['AuthService'],
    );

    getUserMock = vi.fn();
    authService = new AuthService(createStubbedStorageService({ getUser: getUserMock }));
  });

  afterEach(() => {
    setSystemTime();
    cjsRequire.resetModules();
  });

  describe('deserializeUser', () => {
    const mockUser = createAdminFixture();

    it('should return user from cache if not expired', async () => {
      getUserMock.mockResolvedValue({ success: true, data: mockUser });
      await authService.deserializeUser('test@example.com');
      getUserMock.mockClear();
      const result = await authService.deserializeUser('test@example.com');
      expect(getUserMock).not.toHaveBeenCalled();
      expect(result).toEqual(mockUser);
    });

    it('should fetch user from database if cache expired', async () => {
      getUserMock.mockResolvedValue({ success: true, data: mockUser });
      await authService.deserializeUser('test@example.com');
      getUserMock.mockClear();
      setSystemTime(new Date(baseTime.getTime() + 6 * 60 * 1000));
      const result = await authService.deserializeUser('test@example.com');
      expect(getUserMock).toHaveBeenCalledWith('test@example.com');
      expect(result).toEqual(mockUser);
    });

    it('should return null if user not found', async () => {
      getUserMock.mockResolvedValue({ success: false, data: null });
      const result = await authService.deserializeUser('unknown@example.com');
      expect(result).toBeNull();
    });

    it('should handle concurrent requests for same user', async () => {
      getUserMock.mockResolvedValue({ success: true, data: mockUser });
      const promises = [
        authService.deserializeUser('test@example.com'),
        authService.deserializeUser('test@example.com'),
        authService.deserializeUser('test@example.com'),
      ];
      const results = await Promise.all(promises);
      expect(results.every((r) => r?.email === 'test@example.com')).toBe(true);
    });
  });

  describe('serializeUser', () => {
    it('should return user email', () => {
      const user = createAdminFixture({ email: 'test@example.com', firstName: 'Test', lastName: 'User' });
      const result = authService.serializeUser(user);
      expect(result).toBe('test@example.com');
    });

    it('should handle user with special characters in email', () => {
      const user = createAdminFixture({ email: 'test+alias@example.com', firstName: 'Test', lastName: 'User' });
      const result = authService.serializeUser(user);
      expect(result).toBe('test+alias@example.com');
    });
  });

  describe('getUserWithoutPassword', () => {
    it('should remove password field from user', () => {
      const user = createAdminFixture({
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        password: 'hashedPassword123',
        role: 'admin',
      });
      const result = authService.getUserWithoutPassword(user);
      expect(result).not.toHaveProperty('password');
      expect(result?.email).toBe('test@example.com');
    });

    it('should return null if user is null', () => {
      const result = authService.getUserWithoutPassword(null);
      expect(result).toBeNull();
    });

    it('should return null if user is undefined', () => {
      const result = authService.getUserWithoutPassword(undefined);
      expect(result).toBeNull();
    });

    it('should handle user without password field', () => {
      const user = createAdminFixture({ email: 'test@example.com', firstName: 'Test', lastName: 'User' });
      const result = authService.getUserWithoutPassword(user);
      expect(result?.email).toBe('test@example.com');
    });
  });
});
