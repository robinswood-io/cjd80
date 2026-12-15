import { afterEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection } from '../../utils/bun-test-compat';
import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js iteration70 runDbQuery rejection path', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('propagates errors thrown by the query callback', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });

    const rejectedErr = await expectRejection(setup.module.runDbQuery(async () => {
        throw new Error('query failed');
      }, 'background'),);
    expect(rejectedErr.message).toContain('query failed');
  });
});
