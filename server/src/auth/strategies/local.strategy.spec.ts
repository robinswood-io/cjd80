import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { UnauthorizedException } from '@nestjs/common';
import { LocalStrategy } from './local.strategy';
import { PasswordService } from '../password.service';
import type { Admin } from '../../../../shared/schema';
import { createStubbedStorageService, expectRejection } from '../../../../test/utils/bun-test-compat';

type UserLookupResult = {
  success: boolean;
  data: Admin | null;
};

const buildAdmin = (): Admin => ({
  email: 'admin@example.com',
  firstName: 'Admin',
  lastName: 'User',
  password: 'hashed-password',
  role: 'super_admin',
  status: 'active',
  isActive: true,
  notificationEmail: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  addedBy: null,
});

describe('LocalStrategy', () => {
  let strategy: LocalStrategy;
  let getUserMock: ReturnType<typeof vi.fn<(email: string) => Promise<UserLookupResult>>>;
  let verifyPasswordSpy: Mock<PasswordService['verifyPassword']>;

  beforeEach(() => {
    getUserMock = vi.fn<(email: string) => Promise<UserLookupResult>>();
    const storageService = createStubbedStorageService({
      getUser: getUserMock,
    });

    const passwordService = new PasswordService();
    verifyPasswordSpy = spyOn(passwordService, 'verifyPassword');

    strategy = new LocalStrategy(storageService, passwordService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validate retourne l\'admin quand email et mot de passe sont valides', async () => {
    const admin = buildAdmin();

    getUserMock.mockResolvedValue({
      success: true,
      data: admin,
    });
    verifyPasswordSpy.mockResolvedValue(true);

    const result = await strategy.validate('admin@example.com', 'plain-password');

    expect(result).toEqual(admin);
    expect(getUserMock).toHaveBeenCalledWith('admin@example.com');
    expect(verifyPasswordSpy).toHaveBeenCalledWith('plain-password', 'hashed-password');
  });

  it('validate lève UnauthorizedException quand utilisateur introuvable', async () => {
    getUserMock.mockResolvedValue({
      success: false,
      data: null,
    });

    await expectRejection(strategy.validate('missing@example.com', 'plain-password'), UnauthorizedException);
    await expectRejection(strategy.validate('missing@example.com', 'plain-password'), 'Identifiants invalides');
  });

  it('validate lève UnauthorizedException quand mot de passe invalide', async () => {
    const admin = buildAdmin();

    getUserMock.mockResolvedValue({
      success: true,
      data: admin,
    });
    verifyPasswordSpy.mockResolvedValue(false);

    await expectRejection(strategy.validate('admin@example.com', 'wrong-password'), UnauthorizedException);
    await expectRejection(strategy.validate('admin@example.com', 'wrong-password'), 'Identifiants invalides');
  });
});
