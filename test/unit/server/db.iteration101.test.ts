import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration101 neon config branch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('configures neonConfig websocket/fetch options for neon provider', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@cluster.neon.tech/appdb',
      nodeEnv: 'production',
    });

    expect(setup.neonConfigRef.webSocketConstructor).toBeDefined();
    expect(setup.neonConfigRef.poolQueryViaFetch).toBe(true);
    const fetchEndpoint = setup.neonConfigRef.fetchEndpoint;
    expect(typeof fetchEndpoint === 'function' ? fetchEndpoint('db.example') : undefined).toBe('https://db.example/sql');
  });
});
