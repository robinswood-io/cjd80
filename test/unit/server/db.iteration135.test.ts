import { afterEach, describe, expect, it, vi } from 'bun:test';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration135 neon provider config + callbacks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('sets neonConfig and executes neon error/logQuery callbacks in development', () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@cluster.neon.tech/appdb',
      nodeEnv: 'development',
      stats: { totalCount: 7, idleCount: 2, waitingCount: 1 },
      wsExports: { __esModule: true, default: { kind: 'ws-constructor' } },
    });

    expect(setup.neonConfigRef.poolQueryViaFetch).toBe(true);
    expect(setup.neonConfigRef.webSocketConstructor).toEqual({ kind: 'ws-constructor' });
    const fetchEndpoint = setup.neonConfigRef.fetchEndpoint;
    expect(typeof fetchEndpoint === 'function' ? fetchEndpoint('db.host') : undefined).toBe('https://db.host/sql');

    const pool = setup.neonPools[0];
    pool?.emit('connect');
    pool?.emit('remove');
    pool?.emit('error', new Error('neon-handler-error'), null);

    const config = setup.drizzleNeonMock.mock.calls[0]?.[0];
    if (typeof config?.logger === 'object') {
      config.logger.logQuery('select id from committees', []);
    }
  });
});
