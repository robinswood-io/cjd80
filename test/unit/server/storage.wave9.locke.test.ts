import { beforeEach, describe, expect, it } from 'bun:test';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave9 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('updateAdminRole returns NotFoundError when update returns no row', async () => {
    mockDb.update.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [],
        }),
      }),
    }));

    const storage = createStorage();
    const result = await storage.updateAdminRole('missing-wave9@example.com', 'super-admin');

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('NotFoundError');
      expect(result.error.message).toContain('Administrateur non trouvé');
    }
  });
});
