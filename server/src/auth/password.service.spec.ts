import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, expectRejection, loadIsolatedModule } from '../../../test/utils/bun-test-compat';
import type { PasswordService as PasswordServiceType } from './password.service';

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('PasswordService', () => {
  let service: PasswordServiceType;
  let hashMock: ReturnType<typeof vi.fn<(plainPassword: string, saltRounds: number) => Promise<string>>>;
  let compareMock: ReturnType<typeof vi.fn<(plainPassword: string, hashedPassword: string) => Promise<boolean>>>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    hashMock = vi.fn<(plainPassword: string, saltRounds: number) => Promise<string>>();
    compareMock = vi.fn<(plainPassword: string, hashedPassword: string) => Promise<boolean>>();

    cjsRequire.mockModule('bcrypt', () => ({
      hash: hashMock,
      compare: compareMock,
    }));

    const { PasswordService } = loadIsolatedModule<{ PasswordService: typeof PasswordServiceType }>(
      cjsRequire,
      './password.service',
      ['PasswordService'],
    );
    service = new PasswordService();
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  describe('hashPassword', () => {
    it('hash un mot de passe avec bcrypt et retourne le hash', async () => {
      hashMock.mockResolvedValue('$2b$12$abc.def.ghi.jklmnopqrstuvwxyz0123456789abcd');

      const result = await service.hashPassword('Password123');

      expect(hashMock).toHaveBeenCalledWith('Password123', 12);
      expect(result).toBe('$2b$12$abc.def.ghi.jklmnopqrstuvwxyz0123456789abcd');
    });

    it('propage une erreur fonctionnelle si bcrypt échoue', async () => {
      hashMock.mockRejectedValue(new Error('bcrypt failure'));

      await expectRejection(
        service.hashPassword('Password123'),
        'Erreur lors du hashage du mot de passe',
      );
    });

    it('accepte un mot de passe vide et délègue à bcrypt (edge case)', async () => {
      hashMock.mockResolvedValue('$2b$12$empty.hash.value.for.test.only.abcdefghijklmnopqrstu');

      const result = await service.hashPassword('');

      expect(hashMock).toHaveBeenCalledWith('', 12);
      expect(result).toBe('$2b$12$empty.hash.value.for.test.only.abcdefghijklmnopqrstu');
    });
  });

  describe('verifyPassword', () => {
    it('retourne true quand le mot de passe correspond', async () => {
      compareMock.mockResolvedValue(true);

      const result = await service.verifyPassword('Password123', '$2b$12$validhash1234567890123456789012345678901234567890');

      expect(compareMock).toHaveBeenCalledWith(
        'Password123',
        '$2b$12$validhash1234567890123456789012345678901234567890',
      );
      expect(result).toBe(true);
    });

    it('retourne false quand le mot de passe ne correspond pas', async () => {
      compareMock.mockResolvedValue(false);

      const result = await service.verifyPassword('WrongPassword', '$2b$12$validhash1234567890123456789012345678901234567890');

      expect(result).toBe(false);
    });

    it('retourne false si bcrypt.compare lève une exception', async () => {
      compareMock.mockRejectedValue(new Error('compare failure'));

      const result = await service.verifyPassword('Password123', '$2b$12$invalid-hash');

      expect(result).toBe(false);
    });

    it('gère les chaînes vides en entrée (edge case)', async () => {
      compareMock.mockResolvedValue(false);

      const result = await service.verifyPassword('', '');

      expect(compareMock).toHaveBeenCalledWith('', '');
      expect(result).toBe(false);
    });
  });

  describe('generateSecureToken', () => {
    it('génère un token hexadécimal de 64 caractères', () => {
      const token = service.generateSecureToken();

      expect(token).toMatch(/^[a-f0-9]{64}$/);
      expect(token).toHaveLength(64);
    });

    it('génère des tokens différents entre deux appels (edge case unicité)', () => {
      const tokenA = service.generateSecureToken();
      const tokenB = service.generateSecureToken();

      expect(tokenA).not.toBe(tokenB);
    });
  });

  describe('validatePasswordStrength', () => {
    it('retourne une erreur si la longueur est < 8', () => {
      expect(service.validatePasswordStrength('Aa1b')).toBe('Le mot de passe doit contenir au moins 8 caractères');
    });

    it('retourne une erreur si aucune majuscule', () => {
      expect(service.validatePasswordStrength('password123')).toBe('Le mot de passe doit contenir au moins une majuscule');
    });

    it('retourne une erreur si aucune minuscule', () => {
      expect(service.validatePasswordStrength('PASSWORD123')).toBe('Le mot de passe doit contenir au moins une minuscule');
    });

    it('retourne une erreur si aucun chiffre', () => {
      expect(service.validatePasswordStrength('PasswordOnly')).toBe('Le mot de passe doit contenir au moins un chiffre');
    });

    it('retourne null pour un mot de passe valide', () => {
      expect(service.validatePasswordStrength('Password123')).toBeNull();
    });

    it('accepte exactement 8 caractères si contraintes respectées (edge case frontière)', () => {
      expect(service.validatePasswordStrength('Abcdefg1')).toBeNull();
    });
  });
});
