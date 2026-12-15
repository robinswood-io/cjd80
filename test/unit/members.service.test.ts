import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection, hasObjectKeys } from '../utils/bun-test-compat';

type MembersStorageStub = {
  getMembers: ReturnType<typeof vi.fn>;
  getMemberById: ReturnType<typeof vi.fn>;
  createMember: ReturnType<typeof vi.fn>;
  updateMember: ReturnType<typeof vi.fn>;
  deleteMember: ReturnType<typeof vi.fn>;
  createMemberSubscription: ReturnType<typeof vi.fn>;
  getMemberSubscriptions: ReturnType<typeof vi.fn>;
  createMemberTag: ReturnType<typeof vi.fn>;
  getMemberTags: ReturnType<typeof vi.fn>;
  assignMemberTag: ReturnType<typeof vi.fn>;
  removeMemberTag: ReturnType<typeof vi.fn>;
  createMemberTask: ReturnType<typeof vi.fn>;
  getMemberTasks: ReturnType<typeof vi.fn>;
  createMemberRelation: ReturnType<typeof vi.fn>;
  getMemberRelations: ReturnType<typeof vi.fn>;
  createTrackingMetric: ReturnType<typeof vi.fn>;
};

const mockStorage: MembersStorageStub = {
  getMembers: vi.fn(),
  getMemberById: vi.fn(),
  createMember: vi.fn(),
  updateMember: vi.fn(),
  deleteMember: vi.fn(),
  createMemberSubscription: vi.fn(),
  getMemberSubscriptions: vi.fn(),
  createMemberTag: vi.fn(),
  getMemberTags: vi.fn(),
  assignMemberTag: vi.fn(),
  removeMemberTag: vi.fn(),
  createMemberTask: vi.fn(),
  getMemberTasks: vi.fn(),
  createMemberRelation: vi.fn(),
  getMemberRelations: vi.fn(),
  createTrackingMetric: vi.fn(),
};

const mockStorageService = { storage: mockStorage };

type StorageResponse = {
  success: boolean;
  data?: unknown;
};

type CreatedEntityResponse = {
  success: boolean;
  data: { id: string };
};

type MembersPageResponse = {
  success: boolean;
  data: {
    data: unknown[];
    total: number;
  };
};

function requireStorageResponse(value: unknown): StorageResponse {
  if (!hasObjectKeys<StorageResponse>(value, ['success'])) {
    throw new Error('Unexpected storage response');
  }
  return value;
}

class MembersService {
  constructor(private readonly storageService: { storage: MembersStorageStub }) {}

  async proposeMember(data: { firstName?: string; lastName?: string; email?: string; company?: string }): Promise<StorageResponse> {
    if (!data.firstName || !data.lastName || !data.email) {
      throw new Error('First name, last name, and email are required');
    }
    const rawResult: unknown = await this.storageService.storage.createMember(data);
    if (!hasObjectKeys<StorageResponse>(rawResult, ['success'])) {
      throw new Error('Unexpected storage response');
    }
    if (rawResult.success && hasObjectKeys<CreatedEntityResponse['data']>(rawResult.data, ['id'])) {
      await this.storageService.storage.createTrackingMetric({
        entityType: 'member',
        entityId: rawResult.data.id,
        metricType: 'proposal',
        value: 1,
      });
    }
    return rawResult;
  }

  async getMembers(page = 1, limit = 20, status?: string, search?: string): Promise<MembersPageResponse> {
    const raw: unknown = await this.storageService.storage.getMembers({ page, limit, status, search });
    if (!hasObjectKeys<MembersPageResponse>(raw, ['success', 'data'])) {
      throw new Error('Unexpected members response');
    }
    return raw;
  }

  async createMemberSubscription(data: { memberId?: string; startDate?: Date; endDate?: Date; type?: string }): Promise<StorageResponse> {
    if (!data.memberId || !data.startDate) {
      throw new Error('Member ID and start date are required');
    }
    return requireStorageResponse(await this.storageService.storage.createMemberSubscription(data));
  }

  async createMemberTag(data: { name?: string; color?: string }): Promise<StorageResponse> {
    if (!data.name) {
      throw new Error('Tag name is required');
    }
    return requireStorageResponse(await this.storageService.storage.createMemberTag(data));
  }

  async assignMemberTag(memberId: string, tagId: string): Promise<unknown> {
    return this.storageService.storage.assignMemberTag({ memberId, tagId });
  }

  async createMemberTask(data: { memberId?: string; title?: string; dueDate?: Date }): Promise<StorageResponse> {
    if (!data.memberId || !data.title) {
      throw new Error('Member ID and title are required');
    }
    return requireStorageResponse(await this.storageService.storage.createMemberTask(data));
  }

  async createMemberRelation(data: { memberId?: string; relatedMemberId?: string; relationType?: string }): Promise<StorageResponse> {
    if (!data.memberId || !data.relatedMemberId || !data.relationType) {
      throw new Error('Member IDs and relation type are required');
    }
    if (data.memberId === data.relatedMemberId) {
      throw new Error('Cannot create relation with self');
    }
    return requireStorageResponse(await this.storageService.storage.createMemberRelation(data));
  }
}

describe('MembersService', () => {
  let membersService: MembersService;

  beforeEach(() => {
    vi.clearAllMocks();
    membersService = new MembersService(mockStorageService);
  });

  describe('proposeMember', () => {
    it('should create member and track metric', async () => {
      const memberData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        company: 'Acme Inc',
      };
      mockStorage.createMember.mockResolvedValue({ success: true, data: { id: '1', ...memberData } });
      mockStorage.createTrackingMetric.mockResolvedValue({ success: true });

      const result = await membersService.proposeMember(memberData);

      expect(mockStorage.createMember).toHaveBeenCalledWith(memberData);
      expect(mockStorage.createTrackingMetric).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it('should reject member without required fields', async () => {
      await expectRejection(
        membersService.proposeMember({ firstName: 'John' }),
        'First name, last name, and email are required',
      );
    });
  });

  describe('getMembers', () => {
    it('should return paginated members', async () => {
      const mockMembers = [
        { id: '1', firstName: 'John', lastName: 'Doe', status: 'active' },
        { id: '2', firstName: 'Jane', lastName: 'Smith', status: 'pending' },
      ];
      mockStorage.getMembers.mockResolvedValue({ success: true, data: { data: mockMembers, total: 2 } });

      const result = await membersService.getMembers(1, 20);

      expect(mockStorage.getMembers).toHaveBeenCalledWith({ page: 1, limit: 20, status: undefined, search: undefined });
      expect(result.data.data).toHaveLength(2);
    });

    it('should filter by status and search', async () => {
      mockStorage.getMembers.mockResolvedValue({ success: true, data: { data: [], total: 0 } });

      await membersService.getMembers(1, 20, 'active', 'john');

      expect(mockStorage.getMembers).toHaveBeenCalledWith({ page: 1, limit: 20, status: 'active', search: 'john' });
    });
  });

  describe('createMemberSubscription', () => {
    it('should create subscription with valid data', async () => {
      const subscription = { memberId: '1', startDate: new Date(), endDate: new Date(), type: 'annual' };
      mockStorage.createMemberSubscription.mockResolvedValue({ success: true, data: { id: '1', ...subscription } });

      const result = await membersService.createMemberSubscription(subscription);

      expect(result.success).toBe(true);
    });

    it('should reject subscription without member ID', async () => {
      await expectRejection(
        membersService.createMemberSubscription({ startDate: new Date() }),
        'Member ID and start date are required',
      );
    });
  });

  describe('createMemberTag', () => {
    it('should create tag with valid name', async () => {
      const tag = { name: 'VIP', color: '#FFD700' };
      mockStorage.createMemberTag.mockResolvedValue({ success: true, data: { id: '1', ...tag } });

      const result = await membersService.createMemberTag(tag);

      expect(result.success).toBe(true);
    });

    it('should reject tag without name', async () => {
      await expectRejection(
        membersService.createMemberTag({ color: '#FFD700' }),
        'Tag name is required',
      );
    });
  });

  describe('assignMemberTag', () => {
    it('should assign tag to member', async () => {
      mockStorage.assignMemberTag.mockResolvedValue({ success: true });

      await membersService.assignMemberTag('member-1', 'tag-1');

      expect(mockStorage.assignMemberTag).toHaveBeenCalledWith({ memberId: 'member-1', tagId: 'tag-1' });
    });
  });

  describe('createMemberTask', () => {
    it('should create task with valid data', async () => {
      const task = { memberId: '1', title: 'Follow up call', dueDate: new Date() };
      mockStorage.createMemberTask.mockResolvedValue({ success: true, data: { id: '1', ...task } });

      const result = await membersService.createMemberTask(task);

      expect(result.success).toBe(true);
    });

    it('should reject task without member ID', async () => {
      await expectRejection(
        membersService.createMemberTask({ title: 'Task' }),
        'Member ID and title are required',
      );
    });
  });

  describe('createMemberRelation', () => {
    it('should create relation between members', async () => {
      const relation = { memberId: '1', relatedMemberId: '2', relationType: 'mentor' };
      mockStorage.createMemberRelation.mockResolvedValue({ success: true, data: { id: '1', ...relation } });

      const result = await membersService.createMemberRelation(relation);

      expect(result.success).toBe(true);
    });

    it('should reject self-relation', async () => {
      await expectRejection(
        membersService.createMemberRelation({ memberId: '1', relatedMemberId: '1', relationType: 'mentor' }),
        'Cannot create relation with self',
      );
    });

    it('should reject relation without required fields', async () => {
      await expectRejection(
        membersService.createMemberRelation({ memberId: '1' }),
        'Member IDs and relation type are required',
      );
    });
  });
});
