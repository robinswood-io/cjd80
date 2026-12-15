import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { makeInsertInscriptionInput } from '../../utils/schema-fixtures';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave49 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('createInscription returns NotFoundError when event does not exist', async () => {
    const storage = createStorage();
    vi.spyOn(storage, 'hasUserRegistered').mockResolvedValue(false);
    vi.spyOn(storage, 'getEvent').mockResolvedValue({ success: true, data: null });

    const result = await storage.createInscription(makeInsertInscriptionInput({ eventId: 'wave49-missing-event', name: 'Locke', email: 'wave49@example.com' }));

    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('NotFoundError');
    }
  });
});
