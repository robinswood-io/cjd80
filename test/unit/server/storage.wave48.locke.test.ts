import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { makeInsertInscriptionInput, makeEventRow, makeInscriptionRow } from '../../utils/schema-fixtures';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave48 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('createInscription returns ValidationError when participant limit is reached', async () => {
    const storage = createStorage();
    vi.spyOn(storage, 'hasUserRegistered').mockResolvedValue(false);
    vi.spyOn(storage, 'getEvent').mockResolvedValue({
      success: true,
      data: makeEventRow({ id: 'wave48-event', maxParticipants: 1 }),
    });
    vi.spyOn(storage, 'getEventInscriptions').mockResolvedValue({
      success: true,
      data: [makeInscriptionRow({ id: 'existing-inscription' })],
    });

    const result = await storage.createInscription(makeInsertInscriptionInput({ eventId: 'wave48-event', name: 'Locke', email: 'wave48@example.com' }));

    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('ValidationError');
      expect(result.error.message).toContain('événement est complet');
    }
  });
});
