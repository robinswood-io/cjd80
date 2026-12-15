import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import type * as StorageModule from '../../../server/storage';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../utils/bun-test-compat';
import { makeAdminRow } from '../../utils/schema-fixtures';

type DbMock = {
  insert: ReturnType<typeof vi.fn>;
};

const mockDb: DbMock = {
  insert: vi.fn(),
};

function MockPostgresSessionStore(_config: unknown): void {
  // No-op mock constructor
}

const cjsRequire = createIsolatedRequire(import.meta.url, {
  '../../../server/db': () => ({
    db: { insert: mockDb.insert },
    pool: {},
    dbResilience: {},
    runDbQuery: async <T>(queryFn: () => Promise<T>) => queryFn(),
  }),
  '../../../server/lib/logger': () => ({
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  }),
  'express-session': () => ({ default: {} }),
  'connect-pg-simple': () => ({ default: () => MockPostgresSessionStore }),
});

function loadStorageModule(): typeof StorageModule {
  cjsRequire.resetModules();
  return loadIsolatedModule<typeof StorageModule>(
    cjsRequire,
    '../../../server/storage',
    ['DatabaseStorage', 'storage'],
  );
}

describe('server/storage.js - iteration 1 focused coverage', () => {
  beforeEach(() => {
    cjsRequire.resetModules();
    vi.clearAllMocks();
    unstubAllEnvs();
    stubEnv('DATABASE_URL', 'postgresql://user:pwd@localhost:5432/komuno_test');
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('exports storage singleton and DatabaseStorage class', async () => {
    const mod = loadStorageModule();

    expect(mod.storage).toBeDefined();
    expect(mod.storage).toBeInstanceOf(mod.DatabaseStorage);
  });

  it('throws when DATABASE_URL points to Neon (constructor guard)', async () => {
    stubEnv('DATABASE_URL', 'postgresql://user:pwd@project.neon.tech/komuno');

    expect(() => loadStorageModule()).toThrow(
      'PostgresSessionStore ne supporte pas Neon',
    );
  });

  it('getUserByEmail delegates to getUser and returns success payload', async () => {
    const { DatabaseStorage } = loadStorageModule();
    const storage = new DatabaseStorage();

    const getUserSpy = vi.spyOn(storage, 'getUser').mockResolvedValue({
      success: true,
      data: null,
    });

    const result = await storage.getUserByEmail('delegate@example.com');

    expect(getUserSpy).toHaveBeenCalledWith('delegate@example.com');
    expect(result.success).toBe(true);
  });

  it('createUser returns DuplicateError and skips insert when user already exists', async () => {
    const { DatabaseStorage } = loadStorageModule();
    const storage = new DatabaseStorage();

    vi.spyOn(storage, 'getUser').mockResolvedValue({
      success: true,
      data: makeAdminRow({
        email: 'admin@example.com',
      }),
    });

    const result = await storage.createUser({
      email: 'admin@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
      password: 'hashed-value',
      role: 'ideas_reader',
      addedBy: undefined,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('DuplicateError');
      expect(result.error.message).toContain('Utilisateur déjà existant');
    }
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it('createUser wraps insert exceptions into DatabaseError', async () => {
    const { DatabaseStorage } = loadStorageModule();
    const storage = new DatabaseStorage();

    vi.spyOn(storage, 'getUser').mockResolvedValue({
      success: true,
      data: null,
    });

    mockDb.insert.mockImplementation(() => ({
      values: () => ({
        returning: async () => {
          throw new Error('insert failed');
        },
      }),
    }));

    const result = await storage.createUser({
      email: 'new.user@example.com',
      firstName: 'New',
      lastName: 'User',
      password: 'hashed-value',
      role: 'ideas_reader',
      addedBy: undefined,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('DatabaseError');
      expect(result.error.message).toContain('Erreur lors de la création utilisateur');
    }
  });
});
