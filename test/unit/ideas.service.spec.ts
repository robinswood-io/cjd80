import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { asRecord, expectRejection, hasObjectKeys } from '../utils/bun-test-compat';

type IdeasInstanceStub = {
  getIdeas: ReturnType<typeof vi.fn>;
  createIdea: ReturnType<typeof vi.fn>;
  deleteIdea: ReturnType<typeof vi.fn>;
  updateIdeaStatus: ReturnType<typeof vi.fn>;
  getIdea: ReturnType<typeof vi.fn>;
  getVotesByIdea: ReturnType<typeof vi.fn>;
  createVote: ReturnType<typeof vi.fn>;
  hasUserVoted: ReturnType<typeof vi.fn>;
  createOrUpdateMember: ReturnType<typeof vi.fn>;
  trackMemberActivity: ReturnType<typeof vi.fn>;
};

const mockStorageInstance: IdeasInstanceStub = {
  getIdeas: vi.fn(),
  createIdea: vi.fn(),
  deleteIdea: vi.fn(),
  updateIdeaStatus: vi.fn(),
  getIdea: vi.fn(),
  getVotesByIdea: vi.fn(),
  createVote: vi.fn(),
  hasUserVoted: vi.fn(),
  createOrUpdateMember: vi.fn(),
  trackMemberActivity: vi.fn(),
};

const mockStorageService = {
  instance: mockStorageInstance,
};

const mockNotificationService = {
  notifyNewIdea: vi.fn(),
  notifyIdeaStatusChange: vi.fn(),
};

const mockEmailNotificationService = {
  notifyNewIdea: vi.fn(),
};

type IdeaEntity = {
  id: string;
  title: string;
  description?: string;
  proposedBy: string;
  proposedByEmail: string;
  status: string;
  createdAt?: Date;
};

type VoteEntity = {
  id: string;
  ideaId: string;
  voterName: string;
  voterEmail: string;
};

type PaginatedIdeas = {
  data: unknown[];
  total: number;
  page: number;
  limit: number;
};

type StorageResult<T> =
  | { success: true; data: T }
  | { success: false; error?: Error };

function parseStorageResult<T>(
  raw: unknown,
  parseData: (value: unknown) => T,
): StorageResult<T> {
  if (!hasObjectKeys<{ success: boolean }>(raw, ['success'])) {
    throw new Error('Unexpected storage response');
  }
  const rec = asRecord(raw);
  if (rec['success'] === true) {
    return {
      success: true,
      data: parseData(rec['data']),
    };
  }
  const err = rec['error'];
  return {
    success: false,
    error: err instanceof Error ? err : new Error('Unknown error'),
  };
}

function parseIdeaEntity(value: unknown): IdeaEntity {
  if (!hasObjectKeys<IdeaEntity>(value, ['id', 'title', 'proposedBy', 'proposedByEmail', 'status'])) {
    throw new Error('Unexpected idea entity');
  }
  return value;
}

function parseVoteEntity(value: unknown): VoteEntity {
  if (!hasObjectKeys<VoteEntity>(value, ['id', 'ideaId', 'voterName', 'voterEmail'])) {
    throw new Error('Unexpected vote entity');
  }
  return value;
}

function parseArrayValue(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error('Expected array data');
  }
  return value;
}

function parseOptionalTitle(value: unknown): { title?: string } {
  if (!value || typeof value !== 'object') {
    return {};
  }
  const title = asRecord(value)['title'];
  return typeof title === 'string' ? { title } : {};
}

class IdeasService {
  constructor(private readonly storageService: { instance: IdeasInstanceStub }) {}

  async getIdeas(page: number = 1, limit: number = 20): Promise<PaginatedIdeas> {
    const raw: unknown = await this.storageService.instance.getIdeas({ page, limit });
    if (!hasObjectKeys<PaginatedIdeas>(raw, ['data', 'total', 'page', 'limit'])) {
      throw new Error('Unexpected getIdeas response');
    }
    return raw;
  }

  async createIdea(data: unknown): Promise<IdeaEntity> {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Invalid data');
    }
    const validated = asRecord(data);
    const title = validated['title'];
    const proposedByEmail = validated['proposedByEmail'];
    if (typeof title !== 'string' || title.length < 3) {
      throw new BadRequestException('Title must be at least 3 characters');
    }
    if (typeof proposedByEmail !== 'string' || !proposedByEmail.includes('@')) {
      throw new BadRequestException('Invalid email address');
    }

    const result = parseStorageResult(
      await this.storageService.instance.createIdea(validated),
      parseIdeaEntity,
    );
    if (!result.success) {
      throw new BadRequestException((result.error ?? new Error('Unknown error')).message);
    }

    const company = typeof validated['company'] === 'string' ? validated['company'] : undefined;
    const phone = typeof validated['phone'] === 'string' ? validated['phone'] : undefined;

    await this.trackMemberActivity(
      result.data.proposedByEmail,
      result.data.proposedBy,
      'idea_proposed',
      'idea',
      result.data.id,
      result.data.title,
      company,
      phone,
    );

    try {
      await mockNotificationService.notifyNewIdea({
        title: result.data.title,
        proposedBy: result.data.proposedBy,
      });
      await mockEmailNotificationService.notifyNewIdea(result.data);
    } catch {
      // Don't fail if notifications fail
    }

    return result.data;
  }

  async deleteIdea(id: string): Promise<void> {
    const result = parseStorageResult(
      await this.storageService.instance.deleteIdea(id),
      (value) => value,
    );
    if (!result.success) {
      const error = result.error ?? new Error('Unknown error');
      if (error.name === 'NotFoundError') {
        throw new NotFoundException(error.message);
      }
      throw new BadRequestException(error.message);
    }
  }

  async updateIdeaStatus(id: string, status: unknown): Promise<unknown> {
    const validStatuses = [
      'pending',
      'approved',
      'rejected',
      'under_review',
      'postponed',
      'completed',
    ];

    if (typeof status !== 'string' || !validStatuses.includes(status)) {
      throw new BadRequestException('Invalid status');
    }

    const result = parseStorageResult(
      await this.storageService.instance.updateIdeaStatus(id, status),
      (value) => value,
    );

    if (!result.success) {
      const error = result.error ?? new Error('Unknown error');
      if (error.name === 'NotFoundError') {
        throw new NotFoundException(error.message);
      }
      throw new BadRequestException(error.message);
    }

    try {
      await mockNotificationService.notifyIdeaStatusChange({
        title: `Idea ${id}`,
        status,
        proposedBy: 'User',
      });
    } catch {
      // Don't fail if notification fails
    }

    return result.data;
  }

  async getVotesByIdea(ideaId: string): Promise<unknown[]> {
    const result = parseStorageResult(
      await this.storageService.instance.getVotesByIdea(ideaId),
      parseArrayValue,
    );
    if (!result.success) {
      throw new BadRequestException((result.error ?? new Error('Unknown error')).message);
    }
    return result.data;
  }

  async createVote(data: unknown): Promise<VoteEntity> {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new BadRequestException('Invalid data');
    }

    const validated = asRecord(data);
    const ideaId = validated['ideaId'];
    const voterEmail = validated['voterEmail'];
    const voterName = validated['voterName'];
    if (
      typeof ideaId !== 'string' ||
      !ideaId ||
      typeof voterEmail !== 'string' ||
      !voterEmail ||
      typeof voterName !== 'string' ||
      !voterName
    ) {
      throw new BadRequestException('Missing required fields');
    }

    const hasVoted = Boolean(await this.storageService.instance.hasUserVoted(ideaId, voterEmail));
    if (hasVoted) {
      throw new BadRequestException('You have already voted for this idea');
    }

    const result = parseStorageResult(
      await this.storageService.instance.createVote(validated),
      parseVoteEntity,
    );
    if (!result.success) {
      throw new BadRequestException((result.error ?? new Error('Unknown error')).message);
    }

    const ideaResult = parseStorageResult(
      await this.storageService.instance.getIdea(ideaId),
      parseOptionalTitle,
    );
    const ideaTitle = ideaResult.success ? ideaResult.data.title || 'Idea' : 'Idea';

    await this.trackMemberActivity(voterEmail, voterName, 'vote_cast', 'vote', result.data.id, ideaTitle);

    return result.data;
  }

  private async trackMemberActivity(
    email: string,
    name: string,
    activityType: 'idea_proposed' | 'vote_cast',
    entityType: 'idea' | 'vote',
    entityId: string,
    entityTitle: string,
    company?: string,
    phone?: string,
  ): Promise<void> {
    try {
      await this.storageService.instance.createOrUpdateMember({
        email,
        firstName: name.split(' ')[0] || name,
        lastName: name.split(' ').slice(1).join(' ') || '',
        company,
        phone,
      });

      const scoreImpact = {
        idea_proposed: 10,
        vote_cast: 2,
      }[activityType];

      await this.storageService.instance.trackMemberActivity({
        memberEmail: email,
        activityType,
        entityType,
        entityId,
        entityTitle,
        scoreImpact,
      });
    } catch {
      // Don't fail the main request if tracking fails
    }
  }
}

describe('IdeasService', () => {
  let ideasService: IdeasService;

  beforeEach(() => {
    vi.clearAllMocks();
    ideasService = new IdeasService(mockStorageService);
  });

  describe('getIdeas', () => {
    it('should return paginated ideas with default values', async () => {
      const mockIdeas = [
        {
          id: 'idea-1',
          title: 'Idea 1',
          description: 'Description 1',
          proposedBy: 'User 1',
          proposedByEmail: 'user1@example.com',
          status: 'pending',
        },
        {
          id: 'idea-2',
          title: 'Idea 2',
          description: 'Description 2',
          proposedBy: 'User 2',
          proposedByEmail: 'user2@example.com',
          status: 'approved',
        },
      ];

      mockStorageInstance.getIdeas.mockResolvedValue({
        data: mockIdeas,
        total: 2,
        page: 1,
        limit: 20,
      });

      const result = await ideasService.getIdeas();

      expect(mockStorageInstance.getIdeas).toHaveBeenCalledWith({ page: 1, limit: 20 });
      expect(result.data).toEqual(mockIdeas);
      expect(result.total).toBe(2);
    });

    it('should respect custom pagination parameters', async () => {
      mockStorageInstance.getIdeas.mockResolvedValue({ data: [], total: 0, page: 2, limit: 10 });

      await ideasService.getIdeas(2, 10);

      expect(mockStorageInstance.getIdeas).toHaveBeenCalledWith({ page: 2, limit: 10 });
    });

    it('should return empty list when no ideas exist', async () => {
      mockStorageInstance.getIdeas.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });

      const result = await ideasService.getIdeas();

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should handle large page numbers', async () => {
      mockStorageInstance.getIdeas.mockResolvedValue({ data: [], total: 0, page: 100, limit: 20 });

      await ideasService.getIdeas(100, 20);

      expect(mockStorageInstance.getIdeas).toHaveBeenCalledWith({ page: 100, limit: 20 });
    });
  });

  describe('createIdea', () => {
    const validIdeaData = {
      title: 'New Team Building Activity',
      description: 'Organize a team building event',
      proposedBy: 'Jean Dupont',
      proposedByEmail: 'jean@example.com',
      company: 'Acme Inc',
      phone: '+33612345678',
    };

    it('should create idea with valid data', async () => {
      mockStorageInstance.createIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', ...validIdeaData, status: 'pending', createdAt: new Date() },
      });

      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      const result = await ideasService.createIdea(validIdeaData);

      expect(mockStorageInstance.createIdea).toHaveBeenCalledWith(validIdeaData);
      expect(result.id).toBe('idea-123');
      expect(result.status).toBe('pending');
      expect(mockStorageInstance.createOrUpdateMember).toHaveBeenCalled();
      expect(mockStorageInstance.trackMemberActivity).toHaveBeenCalled();
    });

    it('should send notifications on successful creation', async () => {
      mockStorageInstance.createIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', ...validIdeaData, status: 'pending' },
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      await ideasService.createIdea(validIdeaData);

      expect(mockNotificationService.notifyNewIdea).toHaveBeenCalledWith({
        title: validIdeaData.title,
        proposedBy: validIdeaData.proposedBy,
      });
      expect(mockEmailNotificationService.notifyNewIdea).toHaveBeenCalled();
    });

    it('should reject idea with title too short', async () => {
      const invalidData = { ...validIdeaData, title: 'AB' };

      await expectRejection(ideasService.createIdea(invalidData), BadRequestException);
    });

    it('should reject idea with invalid email', async () => {
      const invalidData = { ...validIdeaData, proposedByEmail: 'not-an-email' };

      await expectRejection(ideasService.createIdea(invalidData), BadRequestException);
    });

    it('should reject idea with missing title', async () => {
      const invalidData = { ...validIdeaData, title: undefined };

      await expectRejection(ideasService.createIdea(invalidData), BadRequestException);
    });

    it('should reject idea with missing email', async () => {
      const invalidData = { ...validIdeaData, proposedByEmail: undefined };

      await expectRejection(ideasService.createIdea(invalidData), BadRequestException);
    });

    it('should continue on notification failure', async () => {
      mockStorageInstance.createIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', ...validIdeaData, status: 'pending' },
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });
      mockNotificationService.notifyNewIdea.mockRejectedValue(new Error('Notification failed'));

      const result = await ideasService.createIdea(validIdeaData);

      expect(result.id).toBe('idea-123');
    });

    it('should track member activity with all fields', async () => {
      mockStorageInstance.createIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', ...validIdeaData, status: 'pending' },
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      await ideasService.createIdea(validIdeaData);

      expect(mockStorageInstance.createOrUpdateMember).toHaveBeenCalledWith({
        email: validIdeaData.proposedByEmail,
        firstName: 'Jean',
        lastName: 'Dupont',
        company: validIdeaData.company,
        phone: validIdeaData.phone,
      });
      expect(mockStorageInstance.trackMemberActivity).toHaveBeenCalled();
    });

    it('should handle creation failure from storage', async () => {
      mockStorageInstance.createIdea.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(ideasService.createIdea(validIdeaData), BadRequestException);
    });
  });

  describe('deleteIdea', () => {
    it('should delete idea successfully', async () => {
      mockStorageInstance.deleteIdea.mockResolvedValue({ success: true });

      await ideasService.deleteIdea('idea-123');

      expect(mockStorageInstance.deleteIdea).toHaveBeenCalledWith('idea-123');
    });

    it('should throw NotFoundException when idea not found', async () => {
      const notFoundError = new Error('Idea not found');
      notFoundError.name = 'NotFoundError';

      mockStorageInstance.deleteIdea.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      await expectRejection(ideasService.deleteIdea('non-existent'), NotFoundException);
    });

    it('should throw BadRequestException on other errors', async () => {
      const error = new Error('Database error');
      mockStorageInstance.deleteIdea.mockResolvedValue({
        success: false,
        error,
      });

      await expectRejection(ideasService.deleteIdea('idea-123'), BadRequestException);
    });
  });

  describe('updateIdeaStatus', () => {
    it('should update status to approved', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'approved' } });

      await ideasService.updateIdeaStatus('idea-123', 'approved');

      expect(mockStorageInstance.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'approved');
      expect(mockNotificationService.notifyIdeaStatusChange).toHaveBeenCalled();
    });

    it('should update status to rejected', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'rejected' } });

      await ideasService.updateIdeaStatus('idea-123', 'rejected');

      expect(mockStorageInstance.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'rejected');
    });

    it('should update status to under_review', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'under_review' } });

      await ideasService.updateIdeaStatus('idea-123', 'under_review');

      expect(mockStorageInstance.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'under_review');
    });

    it('should update status to postponed', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'postponed' } });

      await ideasService.updateIdeaStatus('idea-123', 'postponed');

      expect(mockStorageInstance.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'postponed');
    });

    it('should update status to completed', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'completed' } });

      await ideasService.updateIdeaStatus('idea-123', 'completed');

      expect(mockStorageInstance.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'completed');
    });

    it('should reject invalid status', async () => {
      await expectRejection(
        ideasService.updateIdeaStatus('idea-123', 'invalid_status'),
        BadRequestException,
      );
    });

    it('should reject null status', async () => {
      await expectRejection(ideasService.updateIdeaStatus('idea-123', null), BadRequestException);
    });

    it('should reject undefined status', async () => {
      await expectRejection(ideasService.updateIdeaStatus('idea-123', undefined), BadRequestException);
    });

    it('should throw NotFoundException when idea not found', async () => {
      const notFoundError = new Error('Idea not found');
      notFoundError.name = 'NotFoundError';

      mockStorageInstance.updateIdeaStatus.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      await expectRejection(
        ideasService.updateIdeaStatus('non-existent', 'approved'),
        NotFoundException,
      );
    });

    it('should send notification on status change', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'approved' } });

      await ideasService.updateIdeaStatus('idea-123', 'approved');

      expect(mockNotificationService.notifyIdeaStatusChange).toHaveBeenCalledWith({
        title: 'Idea idea-123',
        status: 'approved',
        proposedBy: 'User',
      });
    });

    it('should continue on notification failure', async () => {
      mockStorageInstance.updateIdeaStatus.mockResolvedValue({ success: true, data: { status: 'approved' } });
      mockNotificationService.notifyIdeaStatusChange.mockRejectedValue(new Error('Notification failed'));

      const result = await ideasService.updateIdeaStatus('idea-123', 'approved');
      expect(result).toEqual({ status: 'approved' });
    });
  });

  describe('getVotesByIdea', () => {
    it('should return votes for idea', async () => {
      const mockVotes = [
        {
          id: 'vote-1',
          ideaId: 'idea-123',
          voterName: 'Alice',
          voterEmail: 'alice@example.com',
        },
        {
          id: 'vote-2',
          ideaId: 'idea-123',
          voterName: 'Bob',
          voterEmail: 'bob@example.com',
        },
      ];

      mockStorageInstance.getVotesByIdea.mockResolvedValue({ success: true, data: mockVotes });

      const result = await ideasService.getVotesByIdea('idea-123');

      expect(mockStorageInstance.getVotesByIdea).toHaveBeenCalledWith('idea-123');
      expect(result).toEqual(mockVotes);
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no votes', async () => {
      mockStorageInstance.getVotesByIdea.mockResolvedValue({ success: true, data: [] });

      const result = await ideasService.getVotesByIdea('idea-123');

      expect(result).toHaveLength(0);
    });

    it('should throw error on database failure', async () => {
      mockStorageInstance.getVotesByIdea.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(ideasService.getVotesByIdea('idea-123'), BadRequestException);
    });
  });

  describe('createVote', () => {
    const validVoteData = {
      ideaId: 'idea-123',
      voterName: 'Alice Johnson',
      voterEmail: 'alice@example.com',
    };

    it('should create vote successfully', async () => {
      mockStorageInstance.hasUserVoted.mockResolvedValue(false);
      mockStorageInstance.createVote.mockResolvedValue({
        success: true,
        data: { id: 'vote-1', ...validVoteData },
      });
      mockStorageInstance.getIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', title: 'Team Building' },
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      const result = await ideasService.createVote(validVoteData);

      expect(mockStorageInstance.hasUserVoted).toHaveBeenCalledWith('idea-123', 'alice@example.com');
      expect(mockStorageInstance.createVote).toHaveBeenCalledWith(validVoteData);
      expect(result.id).toBe('vote-1');
    });

    it('should prevent duplicate votes', async () => {
      mockStorageInstance.hasUserVoted.mockResolvedValue(true);

      await expectRejection(ideasService.createVote(validVoteData), BadRequestException);
    });

    it('should reject vote without idea ID', async () => {
      const invalidData = { ...validVoteData, ideaId: undefined };

      await expectRejection(ideasService.createVote(invalidData), BadRequestException);
    });

    it('should reject vote without voter email', async () => {
      const invalidData = { ...validVoteData, voterEmail: undefined };

      await expectRejection(ideasService.createVote(invalidData), BadRequestException);
    });

    it('should reject vote without voter name', async () => {
      const invalidData = { ...validVoteData, voterName: undefined };

      await expectRejection(ideasService.createVote(invalidData), BadRequestException);
    });

    it('should track member activity on successful vote', async () => {
      mockStorageInstance.hasUserVoted.mockResolvedValue(false);
      mockStorageInstance.createVote.mockResolvedValue({
        success: true,
        data: { id: 'vote-1', ...validVoteData },
      });
      mockStorageInstance.getIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', title: 'Team Building' },
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      await ideasService.createVote(validVoteData);

      expect(mockStorageInstance.createOrUpdateMember).toHaveBeenCalledWith({
        email: validVoteData.voterEmail,
        firstName: 'Alice',
        lastName: 'Johnson',
        company: undefined,
        phone: undefined,
      });
      expect(mockStorageInstance.trackMemberActivity).toHaveBeenCalled();
    });

    it('should handle idea not found when tracking activity', async () => {
      mockStorageInstance.hasUserVoted.mockResolvedValue(false);
      mockStorageInstance.createVote.mockResolvedValue({
        success: true,
        data: { id: 'vote-1', ...validVoteData },
      });
      mockStorageInstance.getIdea.mockResolvedValue({
        success: false,
        error: new Error('Idea not found'),
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      const result = await ideasService.createVote(validVoteData);

      expect(result.id).toBe('vote-1');
    });

    it('should throw error on vote creation failure', async () => {
      mockStorageInstance.hasUserVoted.mockResolvedValue(false);
      mockStorageInstance.createVote.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(ideasService.createVote(validVoteData), BadRequestException);
    });

    it('should handle null data', async () => {
      await expectRejection(ideasService.createVote(null), BadRequestException);
    });

    it('should handle invalid data type', async () => {
      await expectRejection(ideasService.createVote('invalid'), BadRequestException);
    });

    it('should parse multi-word names correctly', async () => {
      mockStorageInstance.hasUserVoted.mockResolvedValue(false);
      mockStorageInstance.createVote.mockResolvedValue({
        success: true,
        data: { id: 'vote-1', ...validVoteData },
      });
      mockStorageInstance.getIdea.mockResolvedValue({
        success: true,
        data: { id: 'idea-123', title: 'Team Building' },
      });
      mockStorageInstance.createOrUpdateMember.mockResolvedValue({ success: true });
      mockStorageInstance.trackMemberActivity.mockResolvedValue({ success: true });

      const multiNameVoteData = {
        ...validVoteData,
        voterName: 'Jean Paul Rousseau',
      };

      await ideasService.createVote(multiNameVoteData);

      expect(mockStorageInstance.createOrUpdateMember).toHaveBeenCalledWith({
        email: validVoteData.voterEmail,
        firstName: 'Jean',
        lastName: 'Paul Rousseau',
        company: undefined,
        phone: undefined,
      });
    });
  });
});
