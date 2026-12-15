import { vi } from 'bun:test';
import {
  createIsolatedRequire,
  hasObjectKeys,
  type IsolatedCjsModule,
} from '../../utils/bun-test-compat';

type StorageModule = typeof import('../../../server/storage');
type SchemaModule = typeof import('../../../shared/schema');

type DbMock = {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  transaction: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);
export const storageTestRequire = cjsRequire;
const storageModulePath = cjsRequire.resolve('../../../server/storage.ts');
const dbModulePath = cjsRequire.resolve('../../../server/db.ts');
const loggerModulePath = cjsRequire.resolve('../../../server/lib/logger.ts');
const expressSessionModulePath = cjsRequire.resolve('express-session');
const connectPgSimpleModulePath = cjsRequire.resolve('connect-pg-simple');
const emailServiceModulePath = cjsRequire.resolve('../../../server/email-service.ts');
const schemaPath = cjsRequire.resolve('../../../shared/schema.ts');

const rawSchema = cjsRequire(schemaPath);
if (!hasObjectKeys<SchemaModule>(rawSchema, ['admins', 'ideas', 'events', 'financialBudgets'])) {
  throw new Error('Failed to load isolated shared/schema module');
}
export const schema: SchemaModule = rawSchema;

export const mockDb: DbMock = {
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  transaction: vi.fn(),
};

function setCjsModule(modulePath: string, exportsValue: unknown): void {
  const previous = cjsRequire.cache[modulePath];
  const entry: IsolatedCjsModule = {
    ...(previous ?? {
      id: modulePath,
      filename: modulePath,
      loaded: true,
      children: [],
      paths: [],
    }),
    exports: exportsValue,
  };
  cjsRequire.cache[modulePath] = entry;
}

function MockPostgresSessionStore(_config: unknown): void {
  // no-op stub constructor
}

const defaultRunDbQuery = vi.fn(async (callback?: () => Promise<unknown>) =>
  typeof callback === 'function' ? callback() : undefined,
);

const sharedDbExports = {
  pool: {},
  dbResilience: {},
  QUERY_TIMEOUT_PROFILES: {},
  runDbQuery: defaultRunDbQuery,
  getPoolStats: vi.fn(),
  db: {
    select: mockDb.select,
    insert: mockDb.insert,
    update: mockDb.update,
    delete: mockDb.delete,
    transaction: mockDb.transaction,
  },
};

function setupStorageDependencies(): void {
  setCjsModule(dbModulePath, sharedDbExports);

  setCjsModule(loggerModulePath, {
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  });
  setCjsModule(expressSessionModulePath, function mockExpressSession() {
    return {};
  });
  setCjsModule(connectPgSimpleModulePath, () => MockPostgresSessionStore);
  setCjsModule(emailServiceModulePath, {
    emailService: { setStorage: vi.fn() },
  });
}

export function selectBuilder(dataByTable: Map<unknown, unknown[]>): {
  from: (table: unknown) => {
    where: (_clause: unknown) => unknown[];
    then: (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) => unknown;
  };
} {
  return {
    from: (table: unknown) => {
      const data = dataByTable.get(table) ?? [];
      return {
        where: (_clause: unknown) => data,
        then: (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve(data).then(resolve, reject),
      };
    },
  };
}

export function createStorage(): InstanceType<StorageModule['DatabaseStorage']> {
  setupStorageDependencies();
  delete cjsRequire.cache[storageModulePath];
  const storageModule = cjsRequire(storageModulePath);
  if (!hasObjectKeys<StorageModule>(storageModule, ['DatabaseStorage'])) {
    throw new Error('Failed to load isolated server/storage module');
  }
  return new storageModule.DatabaseStorage();
}

export function resetStorageTestState(): void {
  vi.clearAllMocks();
  process.env['DATABASE_URL'] = 'postgresql://user:pwd@localhost:5432/komuno_test';
}
