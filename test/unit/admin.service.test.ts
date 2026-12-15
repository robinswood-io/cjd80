import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection, hasObjectKeys } from '../utils/bun-test-compat';

type AdminStorageStub = {
  getAllIdeas: ReturnType<typeof vi.fn>;
  updateIdeaStatus: ReturnType<typeof vi.fn>;
  toggleIdeaFeatured: ReturnType<typeof vi.fn>;
  transformIdeaToEvent: ReturnType<typeof vi.fn>;
  updateIdea: ReturnType<typeof vi.fn>;
  getAllEvents: ReturnType<typeof vi.fn>;
  updateEvent: ReturnType<typeof vi.fn>;
  updateEventStatus: ReturnType<typeof vi.fn>;
  getEventInscriptions: ReturnType<typeof vi.fn>;
  createInscription: ReturnType<typeof vi.fn>;
  deleteInscription: ReturnType<typeof vi.fn>;
  getAllAdmins: ReturnType<typeof vi.fn>;
  getPendingAdmins: ReturnType<typeof vi.fn>;
  createUser: ReturnType<typeof vi.fn>;
  approveAdmin: ReturnType<typeof vi.fn>;
  updateAdminRole: ReturnType<typeof vi.fn>;
  updateAdminStatus: ReturnType<typeof vi.fn>;
  updateAdminInfo: ReturnType<typeof vi.fn>;
  deleteAdmin: ReturnType<typeof vi.fn>;
  getVotesByIdea: ReturnType<typeof vi.fn>;
  createVote: ReturnType<typeof vi.fn>;
  deleteVote: ReturnType<typeof vi.fn>;
};

const mockStorage: AdminStorageStub = {
  getAllIdeas: vi.fn(),
  updateIdeaStatus: vi.fn(),
  toggleIdeaFeatured: vi.fn(),
  transformIdeaToEvent: vi.fn(),
  updateIdea: vi.fn(),
  getAllEvents: vi.fn(),
  updateEvent: vi.fn(),
  updateEventStatus: vi.fn(),
  getEventInscriptions: vi.fn(),
  createInscription: vi.fn(),
  deleteInscription: vi.fn(),
  getAllAdmins: vi.fn(),
  getPendingAdmins: vi.fn(),
  createUser: vi.fn(),
  approveAdmin: vi.fn(),
  updateAdminRole: vi.fn(),
  updateAdminStatus: vi.fn(),
  updateAdminInfo: vi.fn(),
  deleteAdmin: vi.fn(),
  getVotesByIdea: vi.fn(),
  createVote: vi.fn(),
  deleteVote: vi.fn(),
};

const mockStorageService = {
  storage: mockStorage,
};

type StorageResponse = {
  success: boolean;
  data?: unknown;
};

function requireStorageResponse(value: unknown): StorageResponse {
  if (!hasObjectKeys<StorageResponse>(value, ['success'])) {
    throw new Error('Unexpected storage response');
  }
  return value;
}

class AdminService {
  constructor(private readonly storageService: { storage: AdminStorageStub }) {}

  async getAllIdeas(page = 1, limit = 20): Promise<unknown> {
    return this.storageService.storage.getAllIdeas({ page, limit });
  }

  async updateIdeaStatus(id: string, status: string): Promise<unknown> {
    return this.storageService.storage.updateIdeaStatus(id, status);
  }

  async getAllAdministrators(): Promise<StorageResponse> {
    return requireStorageResponse(await this.storageService.storage.getAllAdmins());
  }

  async createAdministrator(data: Record<string, unknown>, addedBy: string): Promise<unknown> {
    return this.storageService.storage.createUser({
      ...data,
      addedBy,
      status: 'pending',
      isActive: false,
    });
  }

  async updateAdministratorRole(email: string, role: string, currentUserEmail: string): Promise<unknown> {
    if (email === currentUserEmail) {
      throw new Error('Cannot modify your own role');
    }
    return this.storageService.storage.updateAdminRole(email, role);
  }

  async updateAdministratorStatus(email: string, isActive: boolean, currentUserEmail: string): Promise<unknown> {
    if (email === currentUserEmail) {
      throw new Error('Cannot modify your own status');
    }
    return this.storageService.storage.updateAdminStatus(email, isActive);
  }

  async deleteAdministrator(email: string, currentUserEmail: string): Promise<unknown> {
    if (email === currentUserEmail) {
      throw new Error('Cannot delete yourself');
    }
    return this.storageService.storage.deleteAdmin(email);
  }

  async approveAdministrator(email: string, role: string): Promise<unknown> {
    const validRoles = ['super_admin', 'ideas_reader', 'ideas_manager', 'events_reader', 'events_manager'];
    if (!validRoles.includes(role)) {
      throw new Error('Invalid role');
    }
    return this.storageService.storage.approveAdmin(email, role);
  }

  async bulkCreateInscriptions(eventId: string, inscriptions: Array<Record<string, unknown>>) {
    const results: { success: number; errors: number; data: unknown[] } = { success: 0, errors: 0, data: [] };
    for (const inscription of inscriptions) {
      try {
        const result = requireStorageResponse(
          await this.storageService.storage.createInscription({
            ...inscription,
            eventId,
          }),
        );
        if (result.success) {
          results.success++;
          results.data.push(result.data);
        } else {
          results.errors++;
        }
      } catch {
        results.errors++;
      }
    }
    return results;
  }
}

describe('AdminService', () => {
  let adminService: AdminService;

  beforeEach(() => {
    vi.clearAllMocks();
    adminService = new AdminService(mockStorageService);
  });

  describe('getAllIdeas', () => {
    it('should return all ideas for admin', async () => {
      const mockResult = {
        success: true,
        data: {
          data: [{ id: '1', title: 'Idea 1', status: 'pending' }],
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      };
      mockStorage.getAllIdeas.mockResolvedValue(mockResult);

      const result = await adminService.getAllIdeas(1, 20);

      expect(mockStorage.getAllIdeas).toHaveBeenCalledWith({ page: 1, limit: 20 });
      expect(result).toEqual(mockResult);
    });
  });

  describe('getAllAdministrators', () => {
    it('should return all administrators', async () => {
      const mockAdmins = [
        { email: 'admin1@example.com', role: 'super_admin' },
        { email: 'admin2@example.com', role: 'ideas_manager' },
      ];
      mockStorage.getAllAdmins.mockResolvedValue({ success: true, data: mockAdmins });

      const result = await adminService.getAllAdministrators();

      expect(result.data).toHaveLength(2);
    });
  });

  describe('createAdministrator', () => {
    it('should create administrator with pending status', async () => {
      const newAdmin = {
        email: 'new@example.com',
        firstName: 'New',
        lastName: 'Admin',
        role: 'ideas_reader',
      };
      mockStorage.createUser.mockResolvedValue({
        success: true,
        data: { ...newAdmin, status: 'pending', isActive: false },
      });

      await adminService.createAdministrator(newAdmin, 'creator@example.com');

      expect(mockStorage.createUser).toHaveBeenCalledWith({
        ...newAdmin,
        addedBy: 'creator@example.com',
        status: 'pending',
        isActive: false,
      });
    });
  });

  describe('updateAdministratorRole', () => {
    it('should update role for other admin', async () => {
      mockStorage.updateAdminRole.mockResolvedValue({
        success: true,
        data: { email: 'other@example.com', role: 'super_admin' },
      });

      await adminService.updateAdministratorRole('other@example.com', 'super_admin', 'current@example.com');

      expect(mockStorage.updateAdminRole).toHaveBeenCalledWith('other@example.com', 'super_admin');
    });

    it('should prevent self role modification', async () => {
      await expectRejection(
        adminService.updateAdministratorRole('current@example.com', 'ideas_reader', 'current@example.com'),
        'Cannot modify your own role',
      );
    });
  });

  describe('updateAdministratorStatus', () => {
    it('should update status for other admin', async () => {
      mockStorage.updateAdminStatus.mockResolvedValue({
        success: true,
        data: { email: 'other@example.com', isActive: false },
      });

      await adminService.updateAdministratorStatus('other@example.com', false, 'current@example.com');

      expect(mockStorage.updateAdminStatus).toHaveBeenCalledWith('other@example.com', false);
    });

    it('should prevent self status modification', async () => {
      await expectRejection(
        adminService.updateAdministratorStatus('current@example.com', false, 'current@example.com'),
        'Cannot modify your own status',
      );
    });
  });

  describe('deleteAdministrator', () => {
    it('should delete other admin', async () => {
      mockStorage.deleteAdmin.mockResolvedValue({ success: true });

      await adminService.deleteAdministrator('other@example.com', 'current@example.com');

      expect(mockStorage.deleteAdmin).toHaveBeenCalledWith('other@example.com');
    });

    it('should prevent self deletion', async () => {
      await expectRejection(
        adminService.deleteAdministrator('current@example.com', 'current@example.com'),
        'Cannot delete yourself',
      );
    });
  });

  describe('approveAdministrator', () => {
    it('should approve pending admin with valid role', async () => {
      mockStorage.approveAdmin.mockResolvedValue({
        success: true,
        data: { email: 'pending@example.com', status: 'active', role: 'ideas_manager' },
      });

      await adminService.approveAdministrator('pending@example.com', 'ideas_manager');

      expect(mockStorage.approveAdmin).toHaveBeenCalledWith('pending@example.com', 'ideas_manager');
    });

    it('should reject invalid role', async () => {
      await expectRejection(
        adminService.approveAdministrator('pending@example.com', 'invalid_role'),
        'Invalid role',
      );
    });

    const validRoles = ['super_admin', 'ideas_reader', 'ideas_manager', 'events_reader', 'events_manager'];
    validRoles.forEach((role) => {
      it(`should accept ${role} role`, async () => {
        mockStorage.approveAdmin.mockResolvedValue({ success: true });

        await adminService.approveAdministrator('test@example.com', role);
        expect(mockStorage.approveAdmin).toHaveBeenCalledWith('test@example.com', role);
      });
    });
  });

  describe('bulkCreateInscriptions', () => {
    it('should create multiple inscriptions', async () => {
      const inscriptions = [
        { name: 'User 1', email: 'user1@example.com' },
        { name: 'User 2', email: 'user2@example.com' },
      ];
      mockStorage.createInscription.mockResolvedValue({
        success: true,
        data: { id: '1', eventId: '1' },
      });

      const result = await adminService.bulkCreateInscriptions('1', inscriptions);

      expect(mockStorage.createInscription).toHaveBeenCalledTimes(2);
      expect(result.success).toBe(2);
      expect(result.errors).toBe(0);
    });

    it('should handle partial failures', async () => {
      const inscriptions = [
        { name: 'User 1', email: 'user1@example.com' },
        { name: 'User 2', email: 'user2@example.com' },
      ];
      mockStorage.createInscription
        .mockResolvedValueOnce({ success: true, data: { id: '1' } })
        .mockRejectedValueOnce(new Error('Duplicate'));

      const result = await adminService.bulkCreateInscriptions('1', inscriptions);

      expect(result.success).toBe(1);
      expect(result.errors).toBe(1);
    });
  });
});
