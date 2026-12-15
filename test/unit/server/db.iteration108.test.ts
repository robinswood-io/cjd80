import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration108 closePool catch path', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('catches pool.end failure on SIGTERM shutdown', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });

    setup.pgPools[0]?.end.mockRejectedValueOnce(new Error('end-failed'));
    const sigtermHandler = setup.getSignalHandler('SIGTERM');

    expect(typeof sigtermHandler).toBe('function');
    await sigtermHandler?.();
    expect(setup.pgPools[0]?.end).toHaveBeenCalledTimes(1);
  });
});
