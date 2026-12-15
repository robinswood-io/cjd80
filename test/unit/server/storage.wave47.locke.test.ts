import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { makeInsertEventInput } from '../../utils/schema-fixtures';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave47 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('createEvent returns success when duplicate check is false and transaction inserts row', async () => {
    const storage = createStorage();
    vi.spyOn(storage, 'isDuplicateEvent').mockResolvedValue(false);

    const insertedEvent = { id: 'wave47-event', title: 'Wave47 Event' };
    const tx = {
      insert: (_table: unknown) => ({
        values: (_values: unknown[]) => ({
          returning: async () => [insertedEvent],
        }),
      }),
    };

    mockDb.transaction.mockImplementation(async (callback: (txArg: typeof tx) => Promise<unknown>) =>
      callback(tx),
    );

    const result = await storage.createEvent(makeInsertEventInput({ title: 'Wave47 Event', date: '2031-06-10T10:30:00.000Z' }));

    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
    if (result.success) {
      const actualData: unknown = result.data;
      expect(actualData).toEqual(insertedEvent);
    }
  });
});
