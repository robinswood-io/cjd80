import { afterEach, describe, expect, it, vi } from 'bun:test';

import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js wave39 zeno branch coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('closes pool once when SIGINT then SIGTERM are triggered', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'testing',
    });
    const sigintHandler = setup.getSignalHandler('SIGINT');
    const sigtermHandler = setup.getSignalHandler('SIGTERM');

    expect(sigintHandler).toBeDefined();
    expect(sigtermHandler).toBeDefined();

    await sigintHandler?.();
    await sigtermHandler?.();

    expect(setup.pgPools[0]?.end).toHaveBeenCalledTimes(1);
  });
});

