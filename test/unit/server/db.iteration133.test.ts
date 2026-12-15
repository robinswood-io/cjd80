import { afterEach, describe, expect, it, vi } from 'bun:test';
import { asRecord } from '../../utils/bun-test-compat';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration133 __importStar early return on __esModule schema', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('keeps schema reference unchanged when schema module is already __esModule', () => {
    const esModuleSchema = {
      __esModule: true,
      users: { tableName: 'users' },
    };
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'testing',
      schemaExports: esModuleSchema,
    });
    const config = setup.drizzlePgMock.mock.calls[0]?.[0];

    const expectedSchema: unknown = esModuleSchema;
    const actualSchema: unknown = config?.schema;
    expect(actualSchema).toBe(expectedSchema);
    expect(asRecord(config?.schema)['default']).toBeUndefined();
  });
});
