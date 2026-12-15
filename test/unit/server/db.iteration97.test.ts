import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration97 standard drizzle dev logger callback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('executes standard logger logQuery callback in development mode', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'development',
    });
    const drizzleOptions = setup.drizzlePgMock.mock.calls[0]?.[0];

    expect(drizzleOptions?.logger).toBeDefined();
    if (typeof drizzleOptions?.logger === 'object') {
      drizzleOptions.logger.logQuery('SELECT 1', []);
    }
  });
});
