import { afterEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, stubEnv, unstubAllEnvs } from '../../utils/bun-test-compat';

type EventHandler = (...args: unknown[]) => Promise<void> | void;
type PoolStats = { totalCount: number; idleCount: number; waitingCount: number };

class MockPool {
  public totalCount: number;
  public idleCount: number;
  public waitingCount: number;
  public options: Record<string, unknown>;
  public end: ReturnType<typeof vi.fn<() => Promise<void>>>;
  private readonly handlers = new Map<string, EventHandler>();

  public constructor(options: Record<string, unknown>, stats: PoolStats) {
    this.options = options;
    this.totalCount = stats.totalCount;
    this.idleCount = stats.idleCount;
    this.waitingCount = stats.waitingCount;
    this.end = vi.fn(async () => undefined);
  }

  public on(event: string, handler: EventHandler): this {
    this.handlers.set(event, handler);
    return this;
  }
}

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

const injectedPaths = [dbModulePath, neonModulePath, pgModulePath, drizzleNeonModulePath, drizzlePgModulePath, wsModulePath, schemaModulePath, loggerModulePath, resilienceModulePath] as const;

function setCjsMock(modulePath: string, moduleExports: unknown): void {
  const previous = cjsRequire.cache[modulePath];
  cjsRequire.cache[modulePath] = {
    ...(previous ?? { id: modulePath, filename: modulePath, loaded: true, children: [], paths: [] }),
    exports: moduleExports,
  };
}

function cleanupHarness(): void {
  injectedPaths.forEach((modulePath) => {
    delete cjsRequire.cache[modulePath];
  });
  unstubAllEnvs();
}

describe('server/db.js iteration129 neon drizzle logger callback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupHarness();
  });

  it('executes neon drizzle logQuery callback and logs query prefix', () => {
    stubEnv('DATABASE_URL', 'postgresql://user:pass@cluster.neon.tech/appdb');
    stubEnv('NODE_ENV', 'development');

    class NeonPoolMock extends MockPool {
      public constructor(options: Record<string, unknown>) {
        super(options, { totalCount: 1, idleCount: 1, waitingCount: 0 });
      }
    }
    class PgPoolMock extends MockPool {}

    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(process, 'on').mockImplementation(() => process);

    const drizzleNeonMock = vi.fn(
      (_config: { logger?: false | { logQuery: (query: string, params: unknown) => void } }) => ({ mode: 'neon' }),
    );
    setCjsMock(neonModulePath, { neonConfig: {}, Pool: NeonPoolMock });
    setCjsMock(pgModulePath, { Pool: PgPoolMock });
    setCjsMock(drizzleNeonModulePath, { drizzle: drizzleNeonMock });
    setCjsMock(drizzlePgModulePath, { drizzle: vi.fn(() => ({ mode: 'pg' })) });
    setCjsMock(wsModulePath, { __esModule: true, default: { kind: 'ws' } });
    setCjsMock(schemaModulePath, {});
    setCjsMock(loggerModulePath, { logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } });
    setCjsMock(resilienceModulePath, {
      DatabaseResilience: class {
        public executeQuery = vi.fn(async <T>(queryFn: () => Promise<T>) => queryFn());
      },
    });

    delete cjsRequire.cache[dbModulePath];
    cjsRequire(dbModulePath);

    const arg = drizzleNeonMock.mock.calls[0]?.[0];
    if (arg && typeof arg.logger === 'object') {
      arg.logger.logQuery('select id from admins', []);
    }

    expect(consoleLogSpy).toHaveBeenCalledWith('[DB Query] select id from admins...');
  });
});
