import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { UnauthorizedException } from '@nestjs/common';
import { logger } from '../../server/lib/logger';
import { PasswordService } from '../../server/src/auth/password.service';
import { LocalStrategy } from '../../server/src/auth/strategies/local.strategy';
import type { Admin } from '../../shared/schema';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('LocalStrategy', () => {
  let localStrategy: LocalStrategy;
  let getUserMock: Mock<(email: string) => Promise<{ success: boolean; data: Admin | null }>>;
  let verifyPasswordSpy: Mock<PasswordService['verifyPassword']>;

  beforeEach(() => {
    vi.clearAllMocks();
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    getUserMock = vi.fn();
    const storageService = createStubbedStorageService({ getUser: getUserMock });
    const passwordService = new PasswordService();
    verifyPasswordSpy = spyOn(passwordService, 'verifyPassword');
    localStrategy = new LocalStrategy(storageService, passwordService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('validate', () => {
    const validUser: Admin = {
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      password: '$2b$12$hashedPassword',
      role: 'admin',
      status: 'active',
      isActive: true,
      addedBy: null,
      notificationEmail: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    it('should return user for valid credentials', async () => {
      getUserMock.mockResolvedValue({ success: true, data: validUser });
      verifyPasswordSpy.mockResolvedValue(true);
      const result = await localStrategy.validate('test@example.com', 'ValidPass1');
      expect(result).toEqual(validUser);
    });

    it('should throw UnauthorizedException if user not found', async () => {
      getUserMock.mockResolvedValue({ success: false, data: null });
      await expectRejection(localStrategy.validate('unknown@example.com', 'password'), UnauthorizedException);
    });

    it('should throw UnauthorizedException if user has no password', async () => {
      const userWithoutPassword = { ...validUser, password: null };
      getUserMock.mockResolvedValue({ success: true, data: userWithoutPassword });
      await expectRejection(localStrategy.validate('test@example.com', 'password'), UnauthorizedException);
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      getUserMock.mockResolvedValue({ success: true, data: validUser });
      verifyPasswordSpy.mockResolvedValue(false);
      await expectRejection(localStrategy.validate('test@example.com', 'WrongPassword'), UnauthorizedException);
    });

    it('should throw UnauthorizedException for pending user', async () => {
      const pendingUser = { ...validUser, status: 'pending' };
      getUserMock.mockResolvedValue({ success: true, data: pendingUser });
      verifyPasswordSpy.mockResolvedValue(true);
      await expectRejection(localStrategy.validate('test@example.com', 'ValidPass1'), UnauthorizedException);
    });

    it('should throw UnauthorizedException for inactive user', async () => {
      const inactiveUser = { ...validUser, status: 'inactive' };
      getUserMock.mockResolvedValue({ success: true, data: inactiveUser });
      verifyPasswordSpy.mockResolvedValue(true);
      await expectRejection(localStrategy.validate('test@example.com', 'ValidPass1'), UnauthorizedException);
    });

    it('should handle database error gracefully', async () => {
      getUserMock.mockRejectedValue(new Error('Database error'));
      await expectRejection(localStrategy.validate('test@example.com', 'password'));
    });
  });
});
