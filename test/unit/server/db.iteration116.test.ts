import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration116 standard development logger branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('passes a logger object to node-postgres drizzle in development', () => {
    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'development',
    });

    const arg = setup.drizzlePgMock.mock.calls[0]?.[0];

    expect(arg?.logger).not.toBe(false);
    expect(typeof arg?.logger === 'object' ? typeof arg.logger.logQuery : 'undefined').toBe('function');

    if (typeof arg?.logger === 'object') {
      arg.logger.logQuery('select 123', []);
    }

    expect(consoleLogSpy).toHaveBeenCalledWith('[DB Query] select 123...');
  });
});
