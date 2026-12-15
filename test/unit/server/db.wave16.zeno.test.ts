import { afterEach, describe, expect, it, vi } from 'bun:test';

import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js wave16 zeno branch coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('closes pool only once across SIGTERM then SIGINT handlers', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'testing',
    });
    const sigtermHandler = setup.getSignalHandler('SIGTERM');
    const sigintHandler = setup.getSignalHandler('SIGINT');

    expect(sigtermHandler).toBeDefined();
    expect(sigintHandler).toBeDefined();

    await sigtermHandler?.();
    await sigintHandler?.();

    expect(setup.pgPools[0]?.end).toHaveBeenCalledTimes(1);
  });
});
