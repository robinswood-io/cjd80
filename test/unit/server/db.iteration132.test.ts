import { afterEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, loadIsolatedModule, patchMethod, restorePatchedMethods, stubEnv, unstubAllEnvs } from '../../utils/bun-test-compat';

type DbJsModule = typeof import('../../../server/db.js');

type DrizzleArg = { schema?: Record<string, unknown> };

const cjsRequire = createIsolatedRequire(import.meta.url);
const dbModulePath = cjsRequire.resolve('../../../server/db.js');
const neonModulePath = cjsRequire.resolve('@neondatabase/serverless');
const pgModulePath = cjsRequire.resolve('pg');
const drizzleNeonModulePath = cjsRequire.resolve('drizzle-orm/neon-serverless');
const drizzlePgModulePath = cjsRequire.resolve('drizzle-orm/node-postgres');
const wsModulePath = cjsRequire.resolve('ws');
const schemaModulePath = cjsRequire.resolve('../../../shared/schema.js');
const loggerModulePath = cjsRequire.resolve('../../../server/lib/logger.js');
const resilienceModulePath = cjsRequire.resolve('../../../server/lib/db-resilience.js');

const injectedPaths = [
  dbModulePath,
  neonModulePath,
  pgModulePath,
  drizzleNeonModulePath,
  drizzlePgModulePath,
  wsModulePath,
  schemaModulePath,
  loggerModulePath,
  resilienceModulePath,
] as const;

function setCjsMock(modulePath: string, moduleExports: unknown): void {
  const previous = cjsRequire.cache[modulePath];
  cjsRequire.cache[modulePath] = {
    ...(previous ?? {
      id: modulePath,
      filename: modulePath,
      loaded: true,
      children: [],
      paths: [],
    }),
    exports: moduleExports,
  };
}

function cleanupHarness(): void {
  injectedPaths.forEach((modulePath) => {
    delete cjsRequire.cache[modulePath];
  });
  unstubAllEnvs();
}

describe('server/db.js iteration132 __createBinding fallback without Object.create', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupHarness();
  });

  it('covers fallback binding function and keeps schema/default accessible', () => {
    stubEnv('DATABASE_URL', 'postgresql://user:pass@localhost:5432/appdb');
    stubEnv('NODE_ENV', 'testing');

    const schemaExports = {
      users: { tableName: 'users' },
      settings: { tableName: 'settings' },
    };

    class PoolMock {
      public totalCount = 0;
      public idleCount = 0;
      public waitingCount = 0;
      public end = vi.fn(async () => undefined);
      public on(): this {
        return this;
      }
    }

    const drizzlePgMock = vi.fn<(arg: DrizzleArg) => unknown>(() => ({ mode: 'pg' }));

    setCjsMock(neonModulePath, { neonConfig: {}, Pool: PoolMock });
    setCjsMock(pgModulePath, { Pool: PoolMock });
    setCjsMock(drizzleNeonModulePath, { drizzle: vi.fn(() => ({ mode: 'neon' })) });
    setCjsMock(drizzlePgModulePath, { drizzle: drizzlePgMock });
    setCjsMock(wsModulePath, { __esModule: true, default: { kind: 'ws' } });
    setCjsMock(schemaModulePath, schemaExports);
    setCjsMock(loggerModulePath, { logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } });
    setCjsMock(resilienceModulePath, {
      DatabaseResilience: class {
        public executeQuery = vi.fn(async <T>(queryFn: () => Promise<T>) => queryFn());
      },
    });

    vi.spyOn(process, 'on').mockImplementation(() => process);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    patchMethod(Object, 'create', undefined);

    try {
      delete cjsRequire.cache[dbModulePath];
      loadIsolatedModule<DbJsModule>(cjsRequire, dbModulePath, ['db', 'pool']);
    } finally {
      restorePatchedMethods();
    }

    const config = drizzlePgMock.mock.calls[0]?.[0];

    expect(config?.schema?.['users']).toEqual({ tableName: 'users' });
    expect(config?.schema?.['settings']).toEqual({ tableName: 'settings' });
    expect(config?.schema?.['default']).toEqual(schemaExports);
  });
});
