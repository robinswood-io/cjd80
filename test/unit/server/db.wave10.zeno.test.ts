import { afterEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection } from '../../utils/bun-test-compat';

import { cleanupDbHarness, loadDbJsModule } from './db.iteration-helper';

describe('server/db.js wave10 zeno branch coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cleanupDbHarness();
  });

  it('uses complex profile and propagates query rejection', async () => {
    const setup = loadDbJsModule({
      databaseUrl: 'postgresql://user:pass@localhost:5432/appdb',
      nodeEnv: 'production',
    });

    const rejectedErr = await expectRejection(setup.module.runDbQuery(async () => {
        throw new Error('complex-query-failed');
      }, 'complex'));
    expect(rejectedErr.message).toContain('complex-query-failed');

    expect(setup.executeQueryMock).toHaveBeenCalledTimes(1);

    const call = setup.executeQueryMock.mock.calls[0];
    const options = call?.[1];

    expect(options).toEqual({ timeout: 10000, retry: true });
  });
});
