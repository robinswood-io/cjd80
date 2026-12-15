import { afterEach, describe, expect, it, vi } from 'bun:test';
import { createIsolatedRequire, expectObjectContaining, loadIsolatedModule, stubEnv, unstubAllEnvs } from '../../utils/bun-test-compat';

type DbJsModule = typeof import('../../../server/db.js');
type EventHandler = (...args: unknown[]) => Promise<void> | void;
type PoolStats = { totalCount: number; idleCount: number; waitingCount: number };

type LoggerMock = { error: ReturnType<typeof vi.fn>; warn: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn>; debug: ReturnType<typeof vi.fn> };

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

  public emit(event: string, ...args: unknown[]): void {
    const handler = this.handlers.get(event);
    if (handler) void handler(...args);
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

function loadDbModule(): { module: DbJsModule; neonPool: MockPool; loggerMock: LoggerMock } {
  cleanupHarness();
  stubEnv('DATABASE_URL', 'postgresql://user:pass@cluster.neon.tech/appdb');
  stubEnv('NODE_ENV', 'production');

  const stats: PoolStats = { totalCount: 10, idleCount: 4, waitingCount: 3 };
  const createdNeonPools: MockPool[] = [];

  class NeonPoolMock extends MockPool {
    public constructor(options: Record<string, unknown>) {
      super(options, stats);
      createdNeonPools.push(this);
    }
  }
  class PgPoolMock extends MockPool {}

  const loggerMock: LoggerMock = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() };

  vi.spyOn(process, 'on').mockImplementation(() => process);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);

  setCjsMock(neonModulePath, { neonConfig: {}, Pool: NeonPoolMock });
  setCjsMock(pgModulePath, { Pool: PgPoolMock });
  setCjsMock(drizzleNeonModulePath, { drizzle: vi.fn(() => ({ mode: 'neon' })) });
  setCjsMock(drizzlePgModulePath, { drizzle: vi.fn(() => ({ mode: 'pg' })) });
  setCjsMock(wsModulePath, { __esModule: true, default: { kind: 'ws' } });
  setCjsMock(schemaModulePath, {});
  setCjsMock(loggerModulePath, { logger: loggerMock });
  setCjsMock(resilienceModulePath, {
    DatabaseResilience: class {
      public executeQuery = vi.fn(async <T>(queryFn: () => Promise<T>) => queryFn());
    },
  });

  delete cjsRequire.cache[dbModulePath];
  const module = loadIsolatedModule<DbJsModule>(cjsRequire, dbModulePath, ['db', 'pool']);
  const neonPool = createdNeonPools[0];
  if (!neonPool) throw new Error('Expected neonPool');
  return { module, neonPool, loggerMock };
}

describe('server/db.js iteration127 neon error listener callback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupHarness();
  });

  it('logs structured error payload when neon pool emits error', () => {
    const setup = loadDbModule();
    const err = new Error('neon-pool-error');

    setup.neonPool.emit('error', err, null);

    expect(setup.loggerMock.error).toHaveBeenCalledWith(
      'CRITICAL: Database pool error',
      expect.objectContaining({
        provider: 'neon',
        message: 'neon-pool-error',
        poolStats: expectObjectContaining({ totalCount: 10, idleCount: 4, waitingCount: 3 }),
      }),
    );
  });
});
