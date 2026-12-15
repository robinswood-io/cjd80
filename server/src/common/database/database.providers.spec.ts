import { afterEach, describe, expect, it, vi } from 'bun:test';
import {
  createIsolatedRequire,
  expectRejection,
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

type NeonConfigMock = {
  webSocketConstructor?: unknown;
  poolQueryViaFetch?: boolean;
  fetchEndpoint?: (host: string) => string;
};

type LoadedModule = {
  module: typeof databaseProvidersTypes;
  createdNeonPools: MockPool[];
  createdPgPools: MockPool[];
  neonConfigMock: NeonConfigMock;
  drizzleNeonMock: ReturnType<typeof vi.fn>;
  drizzlePgMock: ReturnType<typeof vi.fn>;
  wsDefaultMock: { kind: string };
  schemaMock: { schemaMarker: string };
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const loadDatabaseProvidersModule = (databaseUrl: string | undefined): LoadedModule => {
  cjsRequire.resetModules();
  stubEnv('DATABASE_URL', databaseUrl);

  const createdNeonPools: MockPool[] = [];
  const createdPgPools: MockPool[] = [];
  const neonConfigMock: NeonConfigMock = {};
  const wsDefaultMock = { kind: 'ws-constructor' };
  const schemaMock = Object.defineProperty({ schemaMarker: 'schema' }, '__esModule', { value: true });

  cjsRequire.mockModule('@neondatabase/serverless', () => {
    class NeonPoolMock extends MockPool {
      public constructor(options: PoolOptions) {
        super(options);
        createdNeonPools.push(this);
      }
    }

    return {
      Pool: NeonPoolMock,
      neonConfig: neonConfigMock,
    };
  });

  cjsRequire.mockModule('pg', () => {
    class PgPoolMock extends MockPool {
      public constructor(options: PoolOptions) {
        super(options);
        createdPgPools.push(this);
      }
    }

    return {
      Pool: PgPoolMock,
    };
  });

  const drizzleNeonMock = vi.fn(() => ({ adapter: 'neon' }));
  const drizzlePgMock = vi.fn(() => ({ adapter: 'pg' }));

  cjsRequire.mockModule('drizzle-orm/neon-serverless', () => ({ drizzle: drizzleNeonMock }));
  cjsRequire.mockModule('drizzle-orm/node-postgres', () => ({ drizzle: drizzlePgMock }));
  cjsRequire.mockModule('ws', () => wsDefaultMock);
  cjsRequire.mockModule('../../../../shared/schema', () => schemaMock);

  const module = loadIsolatedModule<typeof databaseProvidersTypes>(
    cjsRequire,
    './database.providers',
    ['databaseProviders', 'DATABASE_POOL', 'DATABASE'],
  );

  return {
    module,
    createdNeonPools,
    createdPgPools,
    neonConfigMock,
    drizzleNeonMock,
    drizzlePgMock,
    wsDefaultMock,
    schemaMock,
  };
};

afterEach(() => {
  unstubAllEnvs();
  cjsRequire.resetModules();
  vi.clearAllMocks();
});

describe('database.providers', () => {
  it('throws when DATABASE_URL is missing', async () => {
    await expectRejection(
      Promise.resolve().then(() => loadDatabaseProvidersModule(undefined)),
      'DATABASE_URL must be set',
    );
  });

  it('uses Neon provider and Neon-specific config when DATABASE_URL contains neon.tech', () => {
    const setup = loadDatabaseProvidersModule(
      'postgresql://user:pass@project.neon.tech/dbname',
    );

    expect(setup.createdNeonPools).toHaveLength(1);
    expect(setup.createdPgPools).toHaveLength(0);

    expect(setup.neonConfigMock.webSocketConstructor).toEqual(setup.wsDefaultMock);
    expect(setup.neonConfigMock.poolQueryViaFetch).toBe(true);
    expect(setup.neonConfigMock.fetchEndpoint?.('project.neon.tech')).toBe(
      'https://project.neon.tech/sql',
    );

    const neonPoolOptions = setup.createdNeonPools[0]?.options;
    expect(neonPoolOptions).toMatchObject({
      connectionString: 'postgresql://user:pass@project.neon.tech/dbname',
      max: 20,
      min: 2,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 3000,
      maxUses: 10000,
      allowExitOnIdle: false,
    });

    expect(setup.drizzleNeonMock).toHaveBeenCalledTimes(1);
    expect(setup.drizzlePgMock).not.toHaveBeenCalled();
    expect(setup.drizzleNeonMock).toHaveBeenCalledWith(
      setup.createdNeonPools[0],
      { schema: setup.schemaMock },
    );

    expect(setup.module.databaseProviders).toHaveLength(2);
    expect(setup.module.databaseProviders[0]).toMatchObject({
      provide: setup.module.DATABASE_POOL,
      useValue: setup.createdNeonPools[0],
    });
    expect(setup.module.databaseProviders[1]).toMatchObject({
      provide: setup.module.DATABASE,
      useValue: { adapter: 'neon' },
    });
  });

  it('uses standard PostgreSQL provider when DATABASE_URL is not a Neon host', () => {
    const setup = loadDatabaseProvidersModule(
      'postgresql://user:pass@localhost:5432/komuno',
    );

    expect(setup.createdPgPools).toHaveLength(1);
    expect(setup.createdNeonPools).toHaveLength(0);

    const pgPoolOptions = setup.createdPgPools[0]?.options;
    expect(pgPoolOptions).toMatchObject({
      connectionString: 'postgresql://user:pass@localhost:5432/komuno',
      max: 20,
      min: 2,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 3000,
      application_name: 'komuno',
    });

    expect(setup.drizzlePgMock).toHaveBeenCalledTimes(1);
    expect(setup.drizzleNeonMock).not.toHaveBeenCalled();
    expect(setup.drizzlePgMock).toHaveBeenCalledWith(setup.createdPgPools[0], {
      schema: setup.schemaMock,
    });

    expect(setup.module.databaseProviders).toHaveLength(2);
    expect(setup.module.databaseProviders[0]).toMatchObject({
      provide: setup.module.DATABASE_POOL,
      useValue: setup.createdPgPools[0],
    });
    expect(setup.module.databaseProviders[1]).toMatchObject({
      provide: setup.module.DATABASE,
      useValue: { adapter: 'pg' },
    });
  });
});
