import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule  } from './db.iteration-helper';




describe('server/db.js iteration112 neon drizzle branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('selects neon drizzle builder when provider is neon', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@cluster.neon.tech/appdb',
      nodeEnv: 'production',
    });

    expect(setup.drizzleNeonMock).toHaveBeenCalledTimes(1);
    expect(setup.drizzlePgMock).not.toHaveBeenCalled();
  });
});
