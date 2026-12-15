import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { makeInsertEventInput } from '../../utils/schema-fixtures';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave46 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('createEvent returns ValidationError when date is not in the future', async () => {
    const storage = createStorage();
    vi.spyOn(storage, 'isDuplicateEvent').mockResolvedValue(false);

    const result = await storage.createEvent(makeInsertEventInput({ title: 'Wave46 Event', date: '2000-01-01T00:00:00.000Z' }));

    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('ValidationError');
      expect(result.error.message).toContain('doit être dans le futur');
    }
  });
});
