import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hasObjectKeys, expectRejection } from '../utils/bun-test-compat';

type IdeasStorageStub = {
  getIdeas: ReturnType<typeof vi.fn>;
  createIdea: ReturnType<typeof vi.fn>;
  deleteIdea: ReturnType<typeof vi.fn>;
  updateIdeaStatus: ReturnType<typeof vi.fn>;
  getVotesByIdea: ReturnType<typeof vi.fn>;
  createVote: ReturnType<typeof vi.fn>;
  isDuplicateIdea: ReturnType<typeof vi.fn>;
};

const mockStorage: IdeasStorageStub = {
  getIdeas: vi.fn(),
  createIdea: vi.fn(),
  deleteIdea: vi.fn(),
  updateIdeaStatus: vi.fn(),
  getVotesByIdea: vi.fn(),
  createVote: vi.fn(),
  isDuplicateIdea: vi.fn(),
};

const mockStorageService = {
  storage: mockStorage,
};

const mockNotificationService = {
  sendNotification: vi.fn(),
};

type CreateResult = {
  success: boolean;
  data?: unknown;
  error?: string;
};

class IdeasService {
  constructor(
    private readonly storageService: { storage: IdeasStorageStub },
    private readonly notificationService: { sendNotification: ReturnType<typeof vi.fn> },
  ) {}

  async getIdeas(page = 1, limit = 20): Promise<unknown> {
    return this.storageService.storage.getIdeas({ page, limit });
  }

  async createIdea(data: { title: string; description?: string; proposedBy?: string; proposedByEmail?: string }): Promise<CreateResult> {
    const isDuplicate = Boolean(await this.storageService.storage.isDuplicateIdea(data.title));
    if (isDuplicate) {
      throw new Error('Duplicate idea');
    }
    const rawResult: unknown = await this.storageService.storage.createIdea(data);
    if (!hasObjectKeys<CreateResult>(rawResult, ['success'])) {
      throw new Error('Unexpected storage response');
    }
    if (rawResult.success) {
      await this.notificationService.sendNotification({ type: 'idea_created', data: rawResult.data });
    }
    return rawResult;
  }

  async updateIdeaStatus(id: string, status: string): Promise<unknown> {
    const validStatuses = ['pending', 'approved', 'rejected', 'under_review', 'postponed', 'completed'];
    if (!validStatuses.includes(status)) {
      throw new Error('Invalid status');
    }
    return this.storageService.storage.updateIdeaStatus(id, status);
  }

  async getVotesByIdea(ideaId: string): Promise<CreateResult> {
    const rawResult: unknown = await this.storageService.storage.getVotesByIdea(ideaId);
    if (!hasObjectKeys<CreateResult>(rawResult, ['success'])) {
      throw new Error('Unexpected storage response');
    }
    return rawResult;
  }

  async createVote(data: unknown): Promise<CreateResult> {
    const rawResult: unknown = await this.storageService.storage.createVote(data);
    if (!hasObjectKeys<CreateResult>(rawResult, ['success'])) {
      throw new Error('Unexpected storage response');
    }
    return rawResult;
  }
}

describe('IdeasService', () => {
  let ideasService: IdeasService;

  beforeEach(() => {
    vi.clearAllMocks();
    ideasService = new IdeasService(mockStorageService, mockNotificationService);
  });

  describe('getIdeas', () => {
    it('should return paginated ideas', async () => {
      const mockResult = {
        success: true,
        data: {
          data: [{ id: '1', title: 'Idea 1' }],
          total: 1,
          page: 1,
          limit: 20,
        },
      };
      mockStorage.getIdeas.mockResolvedValue(mockResult);

      const result = await ideasService.getIdeas(1, 20);

      expect(mockStorage.getIdeas).toHaveBeenCalledWith({ page: 1, limit: 20 });
      expect(result).toEqual(mockResult);
    });

    it('should use default pagination values', async () => {
      mockStorage.getIdeas.mockResolvedValue({ success: true, data: { data: [] } });

      await ideasService.getIdeas();

      expect(mockStorage.getIdeas).toHaveBeenCalledWith({ page: 1, limit: 20 });
    });
  });

  describe('createIdea', () => {
    it('should create idea and send notification', async () => {
      const newIdea = {
        title: 'New Idea',
        description: 'Description',
        proposedBy: 'User',
        proposedByEmail: 'user@example.com',
      };
      mockStorage.isDuplicateIdea.mockResolvedValue(false);
      mockStorage.createIdea.mockResolvedValue({
        success: true,
        data: { id: '1', ...newIdea },
      });

      const result = await ideasService.createIdea(newIdea);

      expect(mockStorage.createIdea).toHaveBeenCalledWith(newIdea);
      expect(mockNotificationService.sendNotification).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it('should reject duplicate idea', async () => {
      mockStorage.isDuplicateIdea.mockResolvedValue(true);

      await expectRejection(ideasService.createIdea({ title: 'Duplicate' }), 'Duplicate idea');
    });

    it('should not send notification on create failure', async () => {
      mockStorage.isDuplicateIdea.mockResolvedValue(false);
      mockStorage.createIdea.mockResolvedValue({ success: false, error: 'DB error' });

      await ideasService.createIdea({ title: 'Test' });

      expect(mockNotificationService.sendNotification).not.toHaveBeenCalled();
    });
  });

  describe('updateIdeaStatus', () => {
    it('should update status for valid status', async () => {
      mockStorage.updateIdeaStatus.mockResolvedValue({ success: true });

      await ideasService.updateIdeaStatus('1', 'approved');

      expect(mockStorage.updateIdeaStatus).toHaveBeenCalledWith('1', 'approved');
    });

    it('should reject invalid status', async () => {
      await expectRejection(ideasService.updateIdeaStatus('1', 'invalid'), 'Invalid status');
    });

    const validStatuses = ['pending', 'approved', 'rejected', 'under_review', 'postponed', 'completed'];
    validStatuses.forEach((status) => {
      it(`should accept ${status} status`, async () => {
        mockStorage.updateIdeaStatus.mockResolvedValue({ success: true });

        await ideasService.updateIdeaStatus('1', status);
        expect(mockStorage.updateIdeaStatus).toHaveBeenCalledWith('1', status);
      });
    });
  });

  describe('getVotesByIdea', () => {
    it('should return votes for idea', async () => {
      const mockVotes = [
        { id: '1', ideaId: '1', voterEmail: 'voter@example.com' },
      ];
      mockStorage.getVotesByIdea.mockResolvedValue({ success: true, data: mockVotes });

      const result = await ideasService.getVotesByIdea('1');

      expect(mockStorage.getVotesByIdea).toHaveBeenCalledWith('1');
      expect(result.data).toEqual(mockVotes);
    });
  });

  describe('createVote', () => {
    it('should create vote', async () => {
      const voteData = {
        ideaId: '1',
        voterEmail: 'voter@example.com',
        voterName: 'Voter',
      };
      mockStorage.createVote.mockResolvedValue({
        success: true,
        data: { id: '1', ...voteData },
      });

      const result = await ideasService.createVote(voteData);

      expect(mockStorage.createVote).toHaveBeenCalledWith(voteData);
      expect(result.success).toBe(true);
    });
  });
});
