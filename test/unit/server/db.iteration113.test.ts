import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule  } from './db.iteration-helper';




describe('server/db.js iteration113 standard drizzle branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('selects node-postgres drizzle builder when provider is standard', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });

    expect(setup.drizzlePgMock).toHaveBeenCalledTimes(1);
    expect(setup.drizzleNeonMock).not.toHaveBeenCalled();
  });
});
