import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration98 neon drizzle dev logger callback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('executes neon logger logQuery callback in development mode', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@cluster.neon.tech/appdb',
      nodeEnv: 'development',
    });
    const drizzleOptions = setup.drizzleNeonMock.mock.calls[0]?.[0];

    expect(drizzleOptions?.logger).toBeDefined();
    if (typeof drizzleOptions?.logger === 'object') {
      drizzleOptions.logger.logQuery('SELECT 2', []);
    }
  });
});
