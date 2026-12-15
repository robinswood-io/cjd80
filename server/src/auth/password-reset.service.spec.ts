import { afterEach, beforeEach, describe, expect, it, setSystemTime, spyOn, vi } from 'bun:test';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { emailService } from '../../email-service';
import { logger } from '../../lib/logger';
import { db } from '../../db';
import { StorageService } from '../common/storage/storage.service';
import { patchMethod, restorePatchedMethods } from '../../../test/utils/bun-test-compat';
import { PasswordService } from './password.service';
import { PasswordResetService } from './password-reset.service';

type PasswordResetTokenRecord = {
  id: number;
  email: string;
  token: string;
  expiresAt: Date;
  usedAt: Date | null;
};

type BrandingConfigRow = NonNullable<
  Extract<Awaited<ReturnType<StorageService['storage']['getBrandingConfig']>>, { success: true }>['data']
>;

type UserRow = NonNullable<
  Extract<Awaited<ReturnType<StorageService['storage']['getUser']>>, { success: true }>['data']
>;

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

function makeUserRow(firstName: string, email: string): UserRow {
  return {
    email,
    firstName,
    lastName: 'Test',
    role: 'admin',
    password: 'hashed',
    status: 'active',
    isActive: true,
    notificationEmail: null,
    addedBy: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function expectRejection(
  promise: Promise<unknown>,
  expectedErrorClass?: new (...args: never[]) => Error,
  expectedMessageSubstring?: string,
): Promise<void> {
  try {
    await promise;
    expect.unreachable('Expected promise to reject');
  } catch (error) {
    if (expectedErrorClass) {
      expect(error).toBeInstanceOf(expectedErrorClass);
    }
    if (expectedMessageSubstring) {
      expect(error instanceof Error ? error.message : String(error)).toContain(expectedMessageSubstring);
    }
  }
}

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let storageService: StorageService;
  let passwordService: PasswordService;

  let getUserSpy: ReturnType<typeof spyOn<StorageService['storage'], 'getUser'>>;
  let updateAdminPasswordSpy: ReturnType<typeof spyOn<StorageService['storage'], 'updateAdminPassword'>>;
  let getBrandingConfigSpy: ReturnType<typeof spyOn<StorageService['storage'], 'getBrandingConfig'>>;

  let generateSecureTokenSpy: ReturnType<typeof spyOn<PasswordService, 'generateSecureToken'>>;
  let validatePasswordStrengthSpy: ReturnType<typeof spyOn<PasswordService, 'validatePasswordStrength'>>;
  let hashPasswordSpy: ReturnType<typeof spyOn<PasswordService, 'hashPassword'>>;

  let isConfiguredSpy: ReturnType<typeof spyOn<typeof emailService, 'isConfigured'>>;
  let sendEmailSpy: ReturnType<typeof spyOn<typeof emailService, 'sendEmail'>>;

  let loggerInfoSpy: ReturnType<typeof spyOn<typeof logger, 'info'>>;
  let loggerWarnSpy: ReturnType<typeof spyOn<typeof logger, 'warn'>>;
  let loggerErrorSpy: ReturnType<typeof spyOn<typeof logger, 'error'>>;

  let dbDeleteMock: ReturnType<typeof vi.fn>;
  let dbInsertMock: ReturnType<typeof vi.fn>;
  let dbSelectMock: ReturnType<typeof vi.fn>;
  let dbExecuteMock: ReturnType<typeof vi.fn>;
  let deleteWhereSpy: ReturnType<typeof vi.fn>;
  let insertValuesSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    storageService = new StorageService();
    passwordService = new PasswordService();
    service = new PasswordResetService(storageService, passwordService);

    getUserSpy = spyOn(storageService.storage, 'getUser').mockResolvedValue({
      success: true,
      data: null,
    });
    updateAdminPasswordSpy = spyOn(storageService.storage, 'updateAdminPassword').mockResolvedValue({
      success: true,
      data: undefined,
    });
    getBrandingConfigSpy = spyOn(storageService.storage, 'getBrandingConfig').mockResolvedValue({
      success: true,
      data: null satisfies BrandingConfigRow | null,
    });

    generateSecureTokenSpy = spyOn(passwordService, 'generateSecureToken').mockReturnValue('token-abc123');
    validatePasswordStrengthSpy = spyOn(passwordService, 'validatePasswordStrength').mockReturnValue(null);
    hashPasswordSpy = spyOn(passwordService, 'hashPassword').mockResolvedValue('hashed-password');

    isConfiguredSpy = spyOn(emailService, 'isConfigured').mockReturnValue(true);
    sendEmailSpy = spyOn(emailService, 'sendEmail').mockResolvedValue({
      success: true,
      data: { messageId: 'msg-123', accepted: ['alice@example.com'], rejected: [] },
    });

    loggerInfoSpy = spyOn(logger, 'info').mockImplementation(() => logger);
    loggerWarnSpy = spyOn(logger, 'warn').mockImplementation(() => logger);
    loggerErrorSpy = spyOn(logger, 'error').mockImplementation(() => logger);

    deleteWhereSpy = vi.fn(async () => undefined);
    dbDeleteMock = vi.fn().mockReturnValue({ where: deleteWhereSpy });

    insertValuesSpy = vi.fn(async () => undefined);
    dbInsertMock = vi.fn().mockReturnValue({ values: insertValuesSpy });

    const selectWhereMock = vi.fn(async () => [] as PasswordResetTokenRecord[]);
    dbSelectMock = vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({ where: selectWhereMock }),
    });

    dbExecuteMock = vi.fn(async () => ({ rows: [] }));

    patchMethod(db, 'delete', dbDeleteMock);
    patchMethod(db, 'insert', dbInsertMock);
    patchMethod(db, 'select', dbSelectMock);
    patchMethod(db, 'execute', dbExecuteMock);

    Reflect.deleteProperty(process.env, 'BASE_URL');
    Reflect.deleteProperty(process.env, 'APP_URL');
  });

  afterEach(() => {
    restorePatchedMethods();
    setSystemTime();
    vi.restoreAllMocks();
  });

  describe('requestPasswordReset', () => {
    it('envoie un email de reset quand le compte existe', async () => {
      setSystemTime(new Date('2026-04-29T10:00:00.000Z'));

      getUserSpy.mockResolvedValue({
        success: true,
        data: makeUserRow('Alice', 'alice@example.com'),
      });

      const result = await service.requestPasswordReset('alice@example.com');

      expect(result).toEqual({ accountExists: true, emailSent: true });
      expect(isConfiguredSpy).toHaveBeenCalledTimes(1);
      expect(getBrandingConfigSpy).toHaveBeenCalledTimes(1);
      expect(generateSecureTokenSpy).toHaveBeenCalledTimes(1);
      expect(dbDeleteMock).toHaveBeenCalledTimes(1);
      expect(dbInsertMock).toHaveBeenCalledTimes(1);
      expect(sendEmailSpy).toHaveBeenCalledTimes(1);

      const firstArg: unknown = insertValuesSpy.mock.calls[0]?.[0];
      expect(isRecord(firstArg)).toBe(true);
      if (isRecord(firstArg)) {
        expect(firstArg['email']).toBe('alice@example.com');
        expect(firstArg['token']).toBe(sha256Hex('token-abc123'));
        const expiresAt = firstArg['expiresAt'];
        expect(expiresAt instanceof Date ? expiresAt.toISOString() : null).toBe(
          '2026-04-29T11:00:00.000Z',
        );
      }

      const emailPayload = sendEmailSpy.mock.calls[0]?.[0];
      expect(emailPayload?.to).toEqual(['alice@example.com']);
      expect(emailPayload?.subject).toContain('Réinitialisation');
      expect(emailPayload?.html).toContain('token-abc123');
      expect(emailPayload?.html).toContain('http://localhost:5000/reset-password?token=token-abc123');
    });

    it('rejette avec ServiceUnavailableException si le service email n’est pas configuré', async () => {
      isConfiguredSpy.mockReturnValue(false);

      await expectRejection(
        service.requestPasswordReset('alice@example.com'),
        ServiceUnavailableException,
      );
      expect(getUserSpy).not.toHaveBeenCalled();
      expect(loggerWarnSpy).toHaveBeenCalled();
    });

    it('utilise BASE_URL quand elle est définie', async () => {
      process.env['BASE_URL'] = 'https://komuno.example.com';
      getUserSpy.mockResolvedValue({
        success: true,
        data: makeUserRow('Bob', 'bob@example.com'),
      });

      await service.requestPasswordReset('bob@example.com');

      const emailPayload = sendEmailSpy.mock.calls[0]?.[0];
      expect(emailPayload?.html).toContain('https://komuno.example.com/reset-password?token=token-abc123');
    });

    it('ne révèle pas si l’email n’existe pas et ne déclenche aucune écriture', async () => {
      getUserSpy.mockResolvedValue({ success: true, data: null });

      const result = await service.requestPasswordReset('unknown@example.com');
      expect(result).toEqual({
        accountExists: false,
        emailSent: false,
      });

      expect(generateSecureTokenSpy).not.toHaveBeenCalled();
      expect(dbDeleteMock).not.toHaveBeenCalled();
      expect(dbInsertMock).not.toHaveBeenCalled();
      expect(sendEmailSpy).not.toHaveBeenCalled();
      expect(loggerInfoSpy).toHaveBeenCalledWith('[PasswordReset] Demande traitée sans compte correspondant');
    });

    it('propage une erreur DB pendant la suppression des anciens tokens', async () => {
      getUserSpy.mockResolvedValue({
        success: true,
        data: makeUserRow('Chloé', 'chloe@example.com'),
      });

      const dbError = new Error('delete failed');
      dbDeleteMock.mockReturnValue({
        where: vi.fn(async () => {
          throw dbError;
        }),
      });

      await expectRejection(service.requestPasswordReset('chloe@example.com'), Error, 'delete failed');
      expect(sendEmailSpy).not.toHaveBeenCalled();
    });

    it('gère les demandes répétées (edge logique anti multi-token) en réécrivant à chaque appel', async () => {
      getUserSpy.mockResolvedValue({
        success: true,
        data: makeUserRow('Diane', 'diane@example.com'),
      });

      generateSecureTokenSpy.mockReturnValueOnce('token-one').mockReturnValueOnce('token-two');

      await service.requestPasswordReset('diane@example.com');
      await service.requestPasswordReset('diane@example.com');

      expect(dbDeleteMock).toHaveBeenCalledTimes(2);
      expect(dbInsertMock).toHaveBeenCalledTimes(2);

      const firstArg: unknown = insertValuesSpy.mock.calls[0]?.[0];
      const secondArg: unknown = insertValuesSpy.mock.calls[1]?.[0];

      expect(isRecord(firstArg) ? firstArg['token'] : null).toBe(sha256Hex('token-one'));
      expect(isRecord(secondArg) ? secondArg['token'] : null).toBe(sha256Hex('token-two'));
    });

    it('supprime le jeton et retourne emailSent=false si sendEmail échoue', async () => {
      getUserSpy.mockResolvedValue({
        success: true,
        data: makeUserRow('Élodie', 'elodie@example.com'),
      });
      sendEmailSpy.mockResolvedValue({
        success: false,
        error: new Error('SMTP refused'),
      });

      const result = await service.requestPasswordReset('elodie@example.com');

      expect(result).toEqual({ accountExists: true, emailSent: false });
      expect(dbDeleteMock).toHaveBeenCalledTimes(2);
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('réinitialise le mot de passe avec un token valide', async () => {
      const tokenRecord: PasswordResetTokenRecord = {
        id: 7,
        email: 'eve@example.com',
        token: sha256Hex('valid-token'),
        expiresAt: new Date('2026-04-29T12:00:00.000Z'),
        usedAt: null,
      };

      const selectWhereMock = vi.fn(async () => [tokenRecord]);
      dbSelectMock.mockReturnValue({
        from: vi.fn().mockReturnValue({ where: selectWhereMock }),
      });

      const resetResult = await service.resetPassword('valid-token', 'ValidPass123');
      expect(resetResult).toBeUndefined();

      expect(validatePasswordStrengthSpy).toHaveBeenCalledWith('ValidPass123');
      expect(hashPasswordSpy).toHaveBeenCalledWith('ValidPass123');
      expect(updateAdminPasswordSpy).toHaveBeenCalledWith('eve@example.com', 'hashed-password');
      expect(dbExecuteMock).toHaveBeenCalledTimes(1);
    });

    it('rejette un mot de passe invalide avant tout accès DB', async () => {
      validatePasswordStrengthSpy.mockReturnValue('Mot de passe trop faible');

      await expectRejection(service.resetPassword('token', 'weak'), BadRequestException);

      expect(dbSelectMock).not.toHaveBeenCalled();
      expect(hashPasswordSpy).not.toHaveBeenCalled();
      expect(updateAdminPasswordSpy).not.toHaveBeenCalled();
    });

    it('rejette un token invalide ou expiré', async () => {
      const selectWhereMock = vi.fn(async () => [] as PasswordResetTokenRecord[]);
      dbSelectMock.mockReturnValue({
        from: vi.fn().mockReturnValue({ where: selectWhereMock }),
      });

      await expectRejection(
        service.resetPassword('expired-token', 'ValidPass123'),
        BadRequestException,
        'Lien de réinitialisation invalide ou expiré',
      );

      expect(hashPasswordSpy).not.toHaveBeenCalled();
      expect(updateAdminPasswordSpy).not.toHaveBeenCalled();
      expect(loggerWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('propage une erreur DB lors de la recherche du token', async () => {
      const selectWhereMock = vi.fn(async () => {
        throw new Error('select failed');
      });
      dbSelectMock.mockReturnValue({
        from: vi.fn().mockReturnValue({ where: selectWhereMock }),
      });

      await expectRejection(service.resetPassword('token', 'ValidPass123'), Error, 'select failed');
    });
  });

  describe('validateToken', () => {
    it('retourne valid=true sans exposer email pour un token actif', async () => {
      const selectWhereMock = vi.fn(async () => [{ id: 10 }]);
      dbSelectMock.mockReturnValue({
        from: vi.fn().mockReturnValue({ where: selectWhereMock }),
      });

      const result = await service.validateToken('active-token');

      expect(result).toEqual({ valid: true });
      expect(result).not.toHaveProperty('email');
    });

    it('retourne valid=false pour un token absent', async () => {
      const result = await service.validateToken('missing-token');
      expect(result).toEqual({ valid: false });
    });
  });

  describe('cleanExpiredTokens', () => {
    it('retourne le nombre de tokens supprimés', async () => {
      const deletedRows: PasswordResetTokenRecord[] = [
        {
          id: 1,
          email: 'a@example.com',
          token: 't1',
          expiresAt: new Date('2026-04-29T09:00:00.000Z'),
          usedAt: null,
        },
        {
          id: 2,
          email: 'b@example.com',
          token: 't2',
          expiresAt: new Date('2026-04-29T09:00:00.000Z'),
          usedAt: null,
        },
      ];

      dbDeleteMock.mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(async () => deletedRows),
        }),
      });

      const count = await service.cleanExpiredTokens();

      expect(count).toBe(2);
      expect(loggerInfoSpy).toHaveBeenCalledWith('[PasswordReset] Tokens expirés nettoyés', { count: 2 });
    });

    it('retourne 0 quand aucun token expiré n’est supprimé', async () => {
      dbDeleteMock.mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn(async () => [] as PasswordResetTokenRecord[]),
        }),
      });

      const count = await service.cleanExpiredTokens();

      expect(count).toBe(0);
    });
  });
});
