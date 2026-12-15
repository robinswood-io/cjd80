import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, loadIsolatedModule } from '../../../../test/utils/bun-test-compat';
import type { StorageService as StorageServiceType } from './storage.service';

interface MockSessionStore {
  id: string;
}

interface MockDb {
  name: string;
}

const mockState = {
  constructorError: null as Error | null,
  sessionStoreError: null as Error | null,
  dbError: null as Error | null,
  constructorCalls: 0,
  sessionStoreValue: { id: 'session-store' },
  dbValue: { name: 'mock-db' },
};

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('StorageService', () => {
  let StorageServiceCtor: typeof StorageServiceType;

  beforeEach(() => {
    mockState.constructorError = null;
    mockState.sessionStoreError = null;
    mockState.dbError = null;
    mockState.constructorCalls = 0;
    mockState.sessionStoreValue = { id: 'session-store' };
    mockState.dbValue = { name: 'mock-db' };

    cjsRequire.resetModules();

    cjsRequire.mockModule('../../../storage', () => {
      class MockDatabaseStorage {
        constructor() {
          mockState.constructorCalls += 1;
          if (mockState.constructorError) {
            throw mockState.constructorError;
          }
        }

        get sessionStore(): MockSessionStore {
          if (mockState.sessionStoreError) {
            throw mockState.sessionStoreError;
          }
          return mockState.sessionStoreValue;
        }
      }

      return {
        DatabaseStorage: MockDatabaseStorage,
      };
    });

    cjsRequire.mockModule('../../../db', () => ({
      get db(): MockDb {
        if (mockState.dbError) {
          throw mockState.dbError;
        }
        return mockState.dbValue;
      },
    }));

    StorageServiceCtor = loadIsolatedModule<{ StorageService: typeof StorageServiceType }>(
      cjsRequire,
      './storage.service',
      ['StorageService'],
    ).StorageService;
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  describe('constructor', () => {
    it('should instantiate DatabaseStorage successfully', () => {
      const service = new StorageServiceCtor();

      expect(service.storage).toBeDefined();
      expect(mockState.constructorCalls).toBe(1);
    });

    it('should propagate constructor errors from DatabaseStorage', () => {
      mockState.constructorError = new Error('storage init failed');

      expect(() => new StorageServiceCtor()).toThrow('storage init failed');
      expect(mockState.constructorCalls).toBe(1);
    });
  });

  describe('sessionStore', () => {
    it('should expose sessionStore from wrapped storage', () => {
      const service = new StorageServiceCtor();

      const result: unknown = service.sessionStore;

      expect(result).toEqual(mockState.sessionStoreValue);
    });

    it('should propagate errors from wrapped sessionStore getter', () => {
      const service = new StorageServiceCtor();
      mockState.sessionStoreError = new Error('session store unavailable');

      expect(() => service.sessionStore).toThrow('session store unavailable');
    });
  });

  describe('instance', () => {
    it('should return the wrapped storage instance', () => {
      const service = new StorageServiceCtor();

      expect(service.instance).toBe(service.storage);
    });

    it('should propagate errors when storage reference is unavailable', () => {
      const service = new StorageServiceCtor();

      Object.defineProperty(service, 'storage', {
        configurable: true,
        get() {
          throw new Error('storage reference unavailable');
        },
      });

      expect(() => service.instance).toThrow('storage reference unavailable');
    });
  });

  describe('getDb', () => {
    it('should expose drizzle db instance', () => {
      const service = new StorageServiceCtor();

      const result: unknown = service.getDb();

      expect(result).toEqual(mockState.dbValue);
    });

    it('should propagate db access errors', () => {
      const service = new StorageServiceCtor();
      mockState.dbError = new Error('db unavailable');

      expect(() => service.getDb()).toThrow('db unavailable');
    });
  });
});
