import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { makeInsertEventInput } from '../../utils/schema-fixtures';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave45 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('createEvent returns DuplicateError when duplicate title+date is detected', async () => {
    const storage = createStorage();
    vi.spyOn(storage, 'isDuplicateEvent').mockResolvedValue(true);

    const result = await storage.createEvent(makeInsertEventInput({ title: 'Wave45 Event', date: '2030-01-02T09:00:00.000Z' }));

    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('DuplicateError');
    }
  });
});
