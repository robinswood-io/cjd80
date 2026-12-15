import { afterEach, describe, expect, it, vi } from 'bun:test';

import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js wave50 zeno branch coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('registers exactly two signal handlers on module load', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'development',
    });
    const signalRegistrations = setup.processOnSpy.mock.calls.filter(
      ([signal]) => signal === 'SIGTERM' || signal === 'SIGINT'
    );

    expect(signalRegistrations).toHaveLength(2);
  });
});
