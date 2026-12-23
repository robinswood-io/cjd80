import { afterEach, describe, expect, it, vi } from 'bun:test';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../utils/bun-test-compat';
import type * as dbModuleTypes from '../../../server/db';

type PoolOptions = Record<string, unknown>;
type EventHandler = (...args: unknown[]) => void;

class MockPgPool {
  public options: PoolOptions;
  public totalCount = 4;
  public idleCount = 2;
  public waitingCount = 0;
  public handlers = new Map<string, EventHandler>();
  public end = vi.fn(async () => undefined);

  public constructor(options: PoolOptions) {
    this.options = options;
  }

  public on(event: string, handler: EventHandler): this {
    this.handlers.set(event, handler);
    return this;
  }
}

const cjsRequire = createIsolatedRequire(import.meta.url);

function loadDbModule(databaseUrl: string | undefined, nodeEnv = 'production') {
  cjsRequire.resetModules();
  stubEnv('DATABASE_URL', databaseUrl);
  stubEnv('NODE_ENV', nodeEnv);

  const createdPools: MockPgPool[] = [];
  cjsRequire.mockModule('pg', () => ({
    Pool: class extends MockPgPool {
      public constructor(options: PoolOptions) {
        super(options);
        createdPools.push(this);
      }
    },
  }));
  const drizzlePg = vi.fn(() => ({ kind: 'drizzle-pg' }));
  cjsRequire.mockModule('drizzle-orm/node-postgres', () => ({ drizzle: drizzlePg }));
  cjsRequire.mockModule('../../../shared/schema', () => ({}));
  cjsRequire.mockModule('../../../server/lib/logger', () => ({
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  }));

  const mod = loadIsolatedModule<typeof dbModuleTypes>(
    cjsRequire,
    '../../../server/db',
    ['pool', 'db', 'getPoolStats', 'runDbQuery', 'QUERY_TIMEOUT_PROFILES'],
  );
  return { mod, createdPools, drizzlePg };
}

describe('server/db (PostgreSQL 19 souverain)', () => {
  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
    vi.restoreAllMocks();
  });

  it('fails closed when DATABASE_URL is absent', () => {
    expect(() => loadDbModule(undefined)).toThrow('DATABASE_URL must be set');
  });

  it('configures PgPool and reports standard PostgreSQL pool stats', () => {
    const { mod, createdPools, drizzlePg } = loadDbModule('postgresql://devuser@127.0.0.1:5434/komuno', 'production');
    expect(createdPools).toHaveLength(1);
    expect(drizzlePg).toHaveBeenCalledTimes(1);

    const stats = mod.getPoolStats();
    expect(stats.provider).toBe('standard');
    expect(stats.totalCount).toBe(4);
    expect(stats.idleCount).toBe(2);
    expect(stats.activeCount).toBe(2);
    expect(stats.maxConnections).toBe(20);
  });

  it('uses testing pool limits in testing mode', () => {
    const { mod } = loadDbModule('postgresql://devuser@127.0.0.1:5434/komuno', 'testing');
    const stats = mod.getPoolStats();
    expect(stats.provider).toBe('standard');
    expect(stats.minConnections).toBe(1);
    expect(stats.maxConnections).toBe(2);
  });
});
