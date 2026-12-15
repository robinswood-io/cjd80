import { afterEach, describe, expect, it, vi } from 'bun:test';
import { loadIsolatedModule } from '../../utils/bun-test-compat';
import { cleanupDbHarness, dbTestRequire, loadDbJsModule } from './db.iteration-helper';

type LoggerModule = {
  logger: {
    error: ReturnType<typeof vi.fn>;
    warn: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    debug: ReturnType<typeof vi.fn>;
  };
};

describe('server/db.js iteration139 standard development callbacks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('executes standard remove/error handlers and drizzle logQuery callback', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'development',
      stats: { totalCount: 6, idleCount: 2, waitingCount: 3 },
    });

    const pool = setup.pgPools[0];
    pool?.emit('remove');
    pool?.emit('error', new Error('standard-handler-error'), null);

    const loggerPath = dbTestRequire.resolve('../../../server/lib/logger.js');
    const loggerModule = loadIsolatedModule<LoggerModule>(dbTestRequire, loggerPath, ['logger']);
    expect(loggerModule.logger.error).toHaveBeenCalledWith(
      'CRITICAL: Database pool error',
      expect.objectContaining({ provider: 'standard', message: 'standard-handler-error' }),
    );

    const config = setup.drizzlePgMock.mock.calls[0]?.[0];
    if (typeof config?.logger === 'object') {
      config.logger.logQuery('select id from users', []);
    }
  });
});
