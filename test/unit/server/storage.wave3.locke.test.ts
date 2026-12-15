import { beforeEach, describe, expect, it, vi } from 'bun:test';

import { createStorage, mockDb, resetStorageTestState } from './storage.test-helpers';

describe('server/storage.js wave3 locke', () => {
  beforeEach(() => {
    resetStorageTestState();
  });

  it('createUser returns DuplicateError and skips insert when user already exists', async () => {
    const storage = createStorage();

    vi.spyOn(storage, 'getUser').mockResolvedValue({
      success: true,
      data: {
        email: 'duplicate@example.com',
        firstName: 'Admin',
        lastName: 'Existing',
        password: null,
        addedBy: null,
        role: 'ideas_reader',
        status: 'active',
        isActive: true,
        notificationEmail: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const input: import('../../../shared/schema').InsertUser = {
      email: 'duplicate@example.com',
      firstName: 'Admin',
      lastName: 'Duplicate',
      addedBy: undefined,
      role: 'ideas_reader',
    };
    const result = await storage.createUser(input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.name).toBe('DuplicateError');
      expect(result.error.message).toContain('Utilisateur déjà existant');
    }
    expect(mockDb.insert).not.toHaveBeenCalled();
  });
});
