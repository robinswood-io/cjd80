import { vi } from 'bun:test';
import { createIsolatedRequire, hasObjectKeys, stubEnv, type IsolatedCjsModule, unstubAllEnvs } from '../../utils/bun-test-compat';

export type DbJsModule = typeof import('../../../server/db');
type EventHandler = (...args: unknown[]) => void;
type PoolStats = { totalCount: number; idleCount: number; waitingCount: number };

export type PoolOptionsShape = {
  connectionString?: string;
  ssl?: unknown;
  min?: number;
  max?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
  allowExitOnIdle?: boolean;
  application_name?: string;
  maxUses?: number;
};

export type NeonConfigShape = {
  webSocketConstructor?: unknown;
  fetchEndpoint?: (host: string) => string;
  poolQueryViaFetch?: boolean;
};

export type ExecuteQueryOptions = {
  timeout: number;
  retry: boolean;
};

export type ExecuteQueryMock = ReturnType<
  typeof vi.fn<(queryFn: () => Promise<unknown>, options?: ExecuteQueryOptions) => Promise<unknown>>
>;

export type DrizzleLoggerShape = { logQuery: (query: string, params: unknown[]) => void } | boolean;

export type DrizzleMock = ReturnType<
  typeof vi.fn<(config: { client: unknown; schema: unknown; logger: DrizzleLoggerShape }) => { mode: string }>
>;

export class MockPool {
  public totalCount: number;
  public idleCount: number;
  public waitingCount: number;
  public options: PoolOptionsShape;
  public registeredEvents: string[] = [];
  public end: ReturnType<typeof vi.fn<() => Promise<void>>>;

  private readonly handlers = new Map<string, EventHandler>();

  public constructor(options: PoolOptionsShape, stats: PoolStats) {
    this.options = options;
    this.totalCount = stats.totalCount;
    this.idleCount = stats.idleCount;
    this.waitingCount = stats.waitingCount;
    this.end = vi.fn(async () => undefined);
  }

  public on(event: string, handler: EventHandler): this {
    this.registeredEvents.push(event);
    this.handlers.set(event, handler);
    return this;
  }

  public emit(event: string, ...args: unknown[]): void {
    const handler = this.handlers.get(event);
    if (handler) {
      handler(...args);
    }
  }
}

type LoadParams = {
  databaseUrl?: string | undefined;
  nodeEnv: string;
  stats?: PoolStats;
  schemaExports?: unknown;
  wsExports?: unknown;
};

const cjsRequire = createIsolatedRequire(import.meta.url);
export const dbTestRequire = cjsRequire;
const dbModulePath = cjsRequire.resolve('../../../server/db.ts');
const neonModulePath = cjsRequire.resolve('@neondatabase/serverless');
const pgModulePath = cjsRequire.resolve('pg');
const drizzleNeonModulePath = cjsRequire.resolve('drizzle-orm/neon-serverless');
const drizzlePgModulePath = cjsRequire.resolve('drizzle-orm/node-postgres');
const wsModulePath = cjsRequire.resolve('ws');
const schemaModulePath = cjsRequire.resolve('../../../shared/schema.ts');
const loggerModulePath = cjsRequire.resolve('../../../server/lib/logger.ts');
const resilienceModulePath = cjsRequire.resolve('../../../server/lib/db-resilience.ts');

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
  const entry: IsolatedCjsModule = {
    ...(previous ?? {
      id: modulePath,
      filename: modulePath,
      loaded: true,
      children: [],
      paths: [],
    }),
    exports: moduleExports,
  };
  cjsRequire.cache[modulePath] = entry;
}

export function cleanupDbHarness(): void {
  injectedPaths.forEach((modulePath) => {
    delete cjsRequire.cache[modulePath];
  });
  unstubAllEnvs();
}

export function loadDbJsModule(params: LoadParams): {
  module: DbJsModule;
  neonPools: MockPool[];
  pgPools: MockPool[];
  executeQueryMock: ExecuteQueryMock;
  drizzleNeonMock: DrizzleMock;
  drizzlePgMock: DrizzleMock;
  neonConfigRef: NeonConfigShape;
  processOnSpy: ReturnType<typeof vi.spyOn<typeof process, 'on'>>;
  getSignalHandler: (signal: string) => (() => Promise<void>) | undefined;
} {
  cleanupDbHarness();

  stubEnv('DATABASE_URL', params.databaseUrl);
  stubEnv('NODE_ENV', params.nodeEnv);

  const stats = params.stats ?? { totalCount: 0, idleCount: 0, waitingCount: 0 };
  const neonPools: MockPool[] = [];
  const pgPools: MockPool[] = [];
  const signalHandlers = new Map<string, () => Promise<void>>();

  class NeonPoolMock extends MockPool {
    public constructor(options: PoolOptionsShape) {
      super(options, stats);
      neonPools.push(this);
    }
  }

  class PgPoolMock extends MockPool {
    public constructor(options: PoolOptionsShape) {
      super(options, stats);
      pgPools.push(this);
    }
  }

  const executeQueryMock: ExecuteQueryMock = vi.fn(
    async (queryFn: () => Promise<unknown>, _options?: ExecuteQueryOptions): Promise<unknown> => queryFn(),
  );

  const processOnSpy = vi.spyOn(process, 'on').mockImplementation((...args: unknown[]) => {
    const event = args[0];
    const listener = args[1];
    if (typeof event === 'string' && typeof listener === 'function') {
      signalHandlers.set(event, async () => {
        await Reflect.apply(listener, process, []);
      });
    }
    return process;
  });
  vi.spyOn(console, 'log').mockImplementation(() => undefined);

  const neonConfigRef: NeonConfigShape = {};
  const drizzleNeonMock: DrizzleMock = vi.fn(
    (_config: { client: unknown; schema: unknown; logger: DrizzleLoggerShape }) => ({ mode: 'neon' }),
  );
  const drizzlePgMock: DrizzleMock = vi.fn(
    (_config: { client: unknown; schema: unknown; logger: DrizzleLoggerShape }) => ({ mode: 'pg' }),
  );

  setCjsMock(neonModulePath, { neonConfig: neonConfigRef, Pool: NeonPoolMock });
  setCjsMock(pgModulePath, { Pool: PgPoolMock });
  setCjsMock(drizzleNeonModulePath, { drizzle: drizzleNeonMock });
  setCjsMock(drizzlePgModulePath, { drizzle: drizzlePgMock });
  setCjsMock(wsModulePath, params.wsExports ?? { __esModule: true, default: { kind: 'ws' } });
  setCjsMock(schemaModulePath, params.schemaExports ?? {});
  setCjsMock(loggerModulePath, {
    logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
  });
  setCjsMock(resilienceModulePath, {
    DatabaseResilience: class {
      public executeQuery = executeQueryMock;
    },
  });

  delete cjsRequire.cache[dbModulePath];
  const loaded = cjsRequire(dbModulePath);
  if (!hasObjectKeys<DbJsModule>(loaded, ['db', 'pool'])) {
    throw new Error('Failed to load isolated server/db module');
  }
  return {
    module: loaded,
    neonPools,
    pgPools,
    executeQueryMock,
    drizzleNeonMock,
    drizzlePgMock,
    neonConfigRef,
    processOnSpy,
    getSignalHandler: (signal: string) => signalHandlers.get(signal),
  };
}
