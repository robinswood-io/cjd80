import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration114 neon development logger branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('passes a logger object to neon drizzle in development', () => {
    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@cluster.neon.tech/appdb',
      nodeEnv: 'development',
    });

    const arg = setup.drizzleNeonMock.mock.calls[0]?.[0];

    expect(arg?.logger).not.toBe(false);
    expect(typeof arg?.logger === 'object' ? typeof arg.logger.logQuery : 'undefined').toBe('function');

    if (typeof arg?.logger === 'object') {
      arg.logger.logQuery('select * from users', []);
    }

    expect(consoleLogSpy).toHaveBeenCalledWith('[DB Query] select * from users...');
  });
});
