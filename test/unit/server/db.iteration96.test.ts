import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration96 process signal handlers registration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('registers SIGTERM and SIGINT shutdown handlers', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });
    expect(setup.processOnSpy).toHaveBeenCalledWith('SIGTERM', expect.any(Function));
    expect(setup.processOnSpy).toHaveBeenCalledWith('SIGINT', expect.any(Function));
  });
});
