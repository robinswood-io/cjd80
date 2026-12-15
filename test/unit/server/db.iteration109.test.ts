import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration109 closePool idempotence path', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('calls pool.end only once when SIGINT handler is triggered twice', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });
    const sigintHandler = setup.getSignalHandler('SIGINT');

    expect(typeof sigintHandler).toBe('function');
    await sigintHandler?.();
    await sigintHandler?.();

    expect(setup.pgPools[0]?.end).toHaveBeenCalledTimes(1);
  });
});
