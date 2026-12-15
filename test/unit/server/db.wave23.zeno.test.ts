import { afterEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection } from '../../utils/bun-test-compat';

import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js wave23 zeno branch coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('forwards background profile and propagates query rejection', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });

    const rejectedErr = await expectRejection(setup.module.runDbQuery(async () => {
        throw new Error('background-failure');
      }, 'background'));
    expect(rejectedErr.message).toContain('background-failure');

    const options = setup.executeQueryMock.mock.calls[0]?.[1];
    expect(options).toEqual({ timeout: 15000, retry: true });
  });
});

