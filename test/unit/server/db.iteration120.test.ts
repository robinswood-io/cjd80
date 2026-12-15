import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration120 closePool early-return branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('returns early on second SIGTERM invocation and calls pool.end once', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });
    const sigtermHandler = setup.getSignalHandler('SIGTERM');

    expect(typeof sigtermHandler).toBe('function');

    await sigtermHandler?.();
    await sigtermHandler?.();

    expect(setup.pgPools[0]?.end).toHaveBeenCalledTimes(1);
  });
});
