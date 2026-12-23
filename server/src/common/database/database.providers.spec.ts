import { afterEach, describe, expect, it, vi } from 'bun:test';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../../../test/utils/bun-test-compat';
import type * as databaseProvidersTypes from './database.providers';

type PoolOptions = Record<string, unknown>;

class MockPool {
  public options: PoolOptions;

  public constructor(options: PoolOptions) {
    this.options = options;
  }
}

type LoadedModule = {
  module: typeof databaseProvidersTypes;
  createdPgPools: MockPool[];
  drizzlePgMock: ReturnType<typeof vi.fn>;
  schemaMock: { schemaMarker: string };
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const loadDatabaseProvidersModule = (databaseUrl: string | undefined): LoadedModule => {
  cjsRequire.resetModules();
  stubEnv('DATABASE_URL', databaseUrl);

  const createdPgPools: MockPool[] = [];
  const schemaMock = Object.defineProperty({ schemaMarker: 'schema' }, '__esModule', { value: true });

  cjsRequire.mockModule('pg', () => {
    class PgPoolMock extends MockPool {
      public constructor(options: PoolOptions) {
        super(options);
        createdPgPools.push(this);
      }
    }

    return { Pool: PgPoolMock };
  });

  const drizzlePgMock = vi.fn(() => ({ adapter: 'pg' }));
  cjsRequire.mockModule('drizzle-orm/node-postgres', () => ({ drizzle: drizzlePgMock }));
  cjsRequire.mockModule('../../../../shared/schema', () => schemaMock);

  const module = loadIsolatedModule<typeof databaseProvidersTypes>(
    cjsRequire,
    './database.providers',
    ['databaseProviders', 'DATABASE_POOL', 'DATABASE'],
  );

  return { module, createdPgPools, drizzlePgMock, schemaMock };
};

describe('databaseProviders (PostgreSQL 19 / node-postgres)', () => {
  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
    vi.restoreAllMocks();
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => loadDatabaseProvidersModule(undefined)).toThrow('DATABASE_URL must be set');
  });

  it('initializes PgPool and Drizzle node-postgres provider', () => {
    const loaded = loadDatabaseProvidersModule('postgresql://user:pass@localhost:5432/komuno');

    expect(loaded.createdPgPools).toHaveLength(1);
    expect(loaded.createdPgPools[0]?.options['connectionString']).toBe('postgresql://user:pass@localhost:5432/komuno');
    expect(loaded.createdPgPools[0]?.options['application_name']).toBe('komuno');
    expect(loaded.drizzlePgMock).toHaveBeenCalledTimes(1);
    expect(loaded.module.databaseProviders).toHaveLength(2);
    expect(loaded.module.DATABASE_POOL).toBe('DATABASE_POOL');
    expect(loaded.module.DATABASE).toBe('DATABASE');
  });
});
