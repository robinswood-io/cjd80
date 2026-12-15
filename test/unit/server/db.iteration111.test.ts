import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration111 neonConfig fetch endpoint branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('sets neonConfig fetch endpoint and query-via-fetch flag for neon provider', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@cluster.neon.tech/appdb',
      nodeEnv: 'production',
    });

    expect(setup.neonConfigRef.poolQueryViaFetch).toBe(true);
    const fetchEndpoint = setup.neonConfigRef.fetchEndpoint;
    expect(typeof fetchEndpoint === 'function' ? fetchEndpoint('neon-host') : undefined).toBe('https://neon-host/sql');
  });
});
