import { afterEach, describe, expect, it, vi } from 'bun:test';

import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js wave29 zeno branch coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('exposes SIGTERM and SIGINT shutdown handlers via process.on', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'testing',
    });
    expect(setup.processOnSpy).toHaveBeenCalledWith('SIGTERM', expect.any(Function));
    expect(setup.processOnSpy).toHaveBeenCalledWith('SIGINT', expect.any(Function));
  });
});

