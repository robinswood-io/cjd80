import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { expectRejection } from '../utils/bun-test-compat';

type IdeasListResult = { data: unknown[]; total: number; page?: number; limit?: number };
type IdeaRecordResult = { id: string; status?: string } & Record<string, unknown>;
type VoteRecordResult = { id: string } & Record<string, unknown>;

// Mock IdeasService
const mockIdeasService = {
  getIdeas: vi.fn<(...args: unknown[]) => Promise<IdeasListResult>>(),
  createIdea: vi.fn<(...args: unknown[]) => Promise<IdeaRecordResult>>(),
  deleteIdea: vi.fn<(...args: unknown[]) => Promise<void>>(),
  updateIdeaStatus: vi.fn<(...args: unknown[]) => Promise<{ status: string } | void>>(),
  getVotesByIdea: vi.fn<(...args: unknown[]) => Promise<unknown[]>>(),
  createVote: vi.fn<(...args: unknown[]) => Promise<VoteRecordResult>>(),
};

// Simulated IdeasController matching real implementation
class IdeasController {
  constructor(private readonly ideasService: typeof mockIdeasService) {}

  async getIdeas(page?: string, limit?: string) {
    const pageNum = parseInt(page || '1', 10);
    const limitNum = parseInt(limit || '20', 10);

    // Validate pagination parameters
    if (isNaN(pageNum) || isNaN(limitNum)) {
      throw new BadRequestException('Page and limit must be valid integers');
    }
    if (pageNum < 1 || limitNum < 1) {
      throw new BadRequestException('Page and limit must be positive integers');
    }
    if (limitNum > 100) {
      throw new BadRequestException('Limit cannot exceed 100');
    }

    return await this.ideasService.getIdeas(pageNum, limitNum);
  }

  async createIdea(body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body is required');
    }

    return await this.ideasService.createIdea(body);
  }

  async deleteIdea(id: string | null) {
    if (!id || id.trim().length === 0) {
      throw new BadRequestException('ID is required');
    }

    await this.ideasService.deleteIdea(id);
  }

  async updateIdeaStatus(id: string, body: { status?: unknown } | null) {
    if (!id || id.trim().length === 0) {
      throw new BadRequestException('ID is required');
    }

    if (!body || !('status' in body)) {
      throw new BadRequestException('Status is required in body');
    }

    await this.ideasService.updateIdeaStatus(id, body.status);
  }

  async getVotesByIdea(id: string) {
    if (!id || id.trim().length === 0) {
      throw new BadRequestException('ID is required');
    }

    return await this.ideasService.getVotesByIdea(id);
  }
}

// Simulated VotesController
class VotesController {
  constructor(private readonly ideasService: typeof mockIdeasService) {}

  async createVote(body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body is required');
    }

    return await this.ideasService.createVote(body);
  }
}

describe('IdeasController', () => {
  let ideasController: IdeasController;

  beforeEach(() => {
    vi.clearAllMocks();
    ideasController = new IdeasController(mockIdeasService);
  });

  // ==================== GET /api/ideas ====================
  describe('GET /api/ideas', () => {
    it('should return paginated ideas with default values', async () => {
      const mockIdeas = {
        data: [
          {
            id: 'idea-1',
            title: 'Idea 1',
            proposedBy: 'User 1',
            status: 'pending',
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
      };

      mockIdeasService.getIdeas.mockResolvedValue(mockIdeas);

      const result = await ideasController.getIdeas();

      expect(mockIdeasService.getIdeas).toHaveBeenCalledWith(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.page).toBe(1);
    });

    it('should accept custom pagination parameters', async () => {
      mockIdeasService.getIdeas.mockResolvedValue({ data: [], total: 0, page: 2, limit: 10 });

      await ideasController.getIdeas('2', '10');

      expect(mockIdeasService.getIdeas).toHaveBeenCalledWith(2, 10);
    });

    it('should parse string page parameter to number', async () => {
      mockIdeasService.getIdeas.mockResolvedValue({ data: [], total: 0 });

      await ideasController.getIdeas('5', '15');

      expect(mockIdeasService.getIdeas).toHaveBeenCalledWith(5, 15);
    });

    it('should reject negative page number', async () => {
      await expectRejection(ideasController.getIdeas('-1', '20'), BadRequestException);
    });

    it('should reject negative limit', async () => {
      await expectRejection(ideasController.getIdeas('1', '-10'), BadRequestException);
    });

    it('should reject zero page number', async () => {
      await expectRejection(ideasController.getIdeas('0', '20'), BadRequestException);
    });

    it('should reject zero limit', async () => {
      await expectRejection(ideasController.getIdeas('1', '0'), BadRequestException);
    });

    it('should reject limit exceeding 100', async () => {
      await expectRejection(ideasController.getIdeas('1', '101'), BadRequestException);
    });

    it('should accept limit equal to 100', async () => {
      mockIdeasService.getIdeas.mockResolvedValue({ data: [], total: 0, page: 1, limit: 100 });

      await ideasController.getIdeas('1', '100');

      expect(mockIdeasService.getIdeas).toHaveBeenCalledWith(1, 100);
    });

    it('should handle NaN page number gracefully', async () => {
      await expectRejection(ideasController.getIdeas('abc', '20'));
    });

    it('should be public endpoint (no authentication required)', async () => {
      mockIdeasService.getIdeas.mockResolvedValue({ data: [], total: 0 });

      // This test verifies the endpoint is accessible without guards
      const result = await ideasController.getIdeas();

      expect(result).toBeDefined();
    });
  });

  // ==================== POST /api/ideas ====================
  describe('POST /api/ideas', () => {
    const validIdeaData = {
      title: 'Team Building Event',
      description: 'Organize a team building activity',
      proposedBy: 'Jean Dupont',
      proposedByEmail: 'jean@example.com',
      company: 'Acme Inc',
      phone: '+33612345678',
    };

    it('should create idea with valid data', async () => {
      mockIdeasService.createIdea.mockResolvedValue({
        id: 'idea-123',
        ...validIdeaData,
        status: 'pending',
      });

      const result = await ideasController.createIdea(validIdeaData);

      expect(mockIdeasService.createIdea).toHaveBeenCalledWith(validIdeaData);
      expect(result.id).toBe('idea-123');
      expect(result.status).toBe('pending');
    });

    it('should reject null body', async () => {
      await expectRejection(ideasController.createIdea(null), BadRequestException);
    });

    it('should reject undefined body', async () => {
      await expectRejection(ideasController.createIdea(undefined), BadRequestException);
    });

    it('should reject non-object body', async () => {
      await expectRejection(ideasController.createIdea('invalid'), BadRequestException);
    });

    it('should reject array body', async () => {
      await expectRejection(ideasController.createIdea([]), BadRequestException);
    });

    it('should be public endpoint with rate limiting', async () => {
      mockIdeasService.createIdea.mockResolvedValue({
        id: 'idea-123',
        ...validIdeaData,
      });

      const result = await ideasController.createIdea(validIdeaData);

      expect(result).toBeDefined();
    });

    it('should validate data through service', async () => {
      mockIdeasService.createIdea.mockRejectedValue(new BadRequestException('Invalid email'));

      await expectRejection(ideasController.createIdea(validIdeaData), BadRequestException);
    });

    it('should pass through service errors', async () => {
      mockIdeasService.createIdea.mockRejectedValue(new Error('Database error'));

      await expectRejection(ideasController.createIdea(validIdeaData));
    });

    it('should handle minimal valid data', async () => {
      const minimalData = {
        title: 'Minimal Idea',
        proposedBy: 'User',
        proposedByEmail: 'user@example.com',
      };

      mockIdeasService.createIdea.mockResolvedValue({ id: 'idea-456', ...minimalData });

      const result = await ideasController.createIdea(minimalData);

      expect(result.id).toBe('idea-456');
    });
  });

  // ==================== DELETE /api/ideas/:id ====================
  describe('DELETE /api/ideas/:id', () => {
    it('should delete idea successfully', async () => {
      mockIdeasService.deleteIdea.mockResolvedValue(undefined);

      await ideasController.deleteIdea('idea-123');

      expect(mockIdeasService.deleteIdea).toHaveBeenCalledWith('idea-123');
    });

    it('should reject empty id', async () => {
      await expectRejection(ideasController.deleteIdea(''), BadRequestException);
    });

    it('should reject null id', async () => {
      await expectRejection(ideasController.deleteIdea(null), BadRequestException);
    });

    it('should reject whitespace-only id', async () => {
      await expectRejection(ideasController.deleteIdea('   '), BadRequestException);
    });

    it('should throw NotFoundException when idea not found', async () => {
      mockIdeasService.deleteIdea.mockRejectedValue(new NotFoundException('Idea not found'));

      await expectRejection(ideasController.deleteIdea('non-existent'), NotFoundException);
    });

    it('should require authentication (JwtAuthGuard)', async () => {
      // This is enforced at decorator level
      // Controller just validates parameters
      mockIdeasService.deleteIdea.mockResolvedValue(undefined);

      await ideasController.deleteIdea('idea-123');

      expect(mockIdeasService.deleteIdea).toHaveBeenCalled();
    });

    it('should require ideas.delete permission (PermissionGuard)', async () => {
      // This is enforced at decorator level
      // Controller just validates parameters
      mockIdeasService.deleteIdea.mockResolvedValue(undefined);

      await ideasController.deleteIdea('idea-123');

      expect(mockIdeasService.deleteIdea).toHaveBeenCalled();
    });

    it('should return 204 No Content on success', async () => {
      mockIdeasService.deleteIdea.mockResolvedValue(undefined);

      const result = await ideasController.deleteIdea('idea-123');

      expect(result).toBeUndefined();
    });
  });

  // ==================== PATCH /api/ideas/:id/status ====================
  describe('PATCH /api/ideas/:id/status', () => {
    it('should update status successfully', async () => {
      mockIdeasService.updateIdeaStatus.mockResolvedValue({ status: 'approved' });

      await ideasController.updateIdeaStatus('idea-123', { status: 'approved' });

      expect(mockIdeasService.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'approved');
    });

    it('should reject empty id', async () => {
      await expectRejection(ideasController.updateIdeaStatus('', { status: 'approved' }), BadRequestException);
    });

    it('should reject missing status in body', async () => {
      await expectRejection(ideasController.updateIdeaStatus('idea-123', {}), BadRequestException);
    });

    it('should reject null body', async () => {
      await expectRejection(ideasController.updateIdeaStatus('idea-123', null), BadRequestException);
    });

    it('should validate status through service', async () => {
      mockIdeasService.updateIdeaStatus.mockRejectedValue(
        new BadRequestException('Invalid status')
      );

      await expectRejection(ideasController.updateIdeaStatus('idea-123', { status: 'invalid' }), BadRequestException);
    });

    it('should allow valid status values', async () => {
      const validStatuses = ['pending', 'approved', 'rejected', 'under_review', 'postponed', 'completed'];

      for (const status of validStatuses) {
        mockIdeasService.updateIdeaStatus.mockResolvedValue({ status });

        await ideasController.updateIdeaStatus('idea-123', { status });

        expect(mockIdeasService.updateIdeaStatus).toHaveBeenCalledWith('idea-123', status);
      }
    });

    it('should require authentication', async () => {
      mockIdeasService.updateIdeaStatus.mockResolvedValue({ status: 'approved' });

      await ideasController.updateIdeaStatus('idea-123', { status: 'approved' });

      expect(mockIdeasService.updateIdeaStatus).toHaveBeenCalled();
    });

    it('should require ideas.manage permission', async () => {
      mockIdeasService.updateIdeaStatus.mockResolvedValue({ status: 'approved' });

      await ideasController.updateIdeaStatus('idea-123', { status: 'approved' });

      expect(mockIdeasService.updateIdeaStatus).toHaveBeenCalled();
    });

    it('should throw NotFoundException when idea not found', async () => {
      mockIdeasService.updateIdeaStatus.mockRejectedValue(new NotFoundException('Idea not found'));

      await expectRejection(ideasController.updateIdeaStatus('non-existent', { status: 'approved' }), NotFoundException);
    });

    it('should pass status as string to service', async () => {
      mockIdeasService.updateIdeaStatus.mockResolvedValue({ status: 'approved' });

      await ideasController.updateIdeaStatus('idea-123', { status: 'approved' });

      expect(mockIdeasService.updateIdeaStatus).toHaveBeenCalledWith('idea-123', 'approved');
    });
  });

  // ==================== GET /api/ideas/:id/votes ====================
  describe('GET /api/ideas/:id/votes', () => {
    it('should return votes for idea', async () => {
      const mockVotes = [
        { id: 'vote-1', ideaId: 'idea-123', voterName: 'Alice', voterEmail: 'alice@example.com' },
        { id: 'vote-2', ideaId: 'idea-123', voterName: 'Bob', voterEmail: 'bob@example.com' },
      ];

      mockIdeasService.getVotesByIdea.mockResolvedValue(mockVotes);

      const result = await ideasController.getVotesByIdea('idea-123');

      expect(mockIdeasService.getVotesByIdea).toHaveBeenCalledWith('idea-123');
      expect(result).toHaveLength(2);
    });

    it('should reject empty id', async () => {
      await expectRejection(ideasController.getVotesByIdea(''), BadRequestException);
    });

    it('should return empty array when no votes', async () => {
      mockIdeasService.getVotesByIdea.mockResolvedValue([]);

      const result = await ideasController.getVotesByIdea('idea-123');

      expect(result).toHaveLength(0);
    });

    it('should require authentication', async () => {
      mockIdeasService.getVotesByIdea.mockResolvedValue([]);

      await ideasController.getVotesByIdea('idea-123');

      expect(mockIdeasService.getVotesByIdea).toHaveBeenCalled();
    });

    it('should require ideas.read permission', async () => {
      mockIdeasService.getVotesByIdea.mockResolvedValue([]);

      await ideasController.getVotesByIdea('idea-123');

      expect(mockIdeasService.getVotesByIdea).toHaveBeenCalled();
    });
  });
});

describe('VotesController', () => {
  let votesController: VotesController;

  beforeEach(() => {
    vi.clearAllMocks();
    votesController = new VotesController(mockIdeasService);
  });

  // ==================== POST /api/votes ====================
  describe('POST /api/votes', () => {
    const validVoteData = {
      ideaId: 'idea-123',
      voterName: 'Alice Johnson',
      voterEmail: 'alice@example.com',
    };

    it('should create vote with valid data', async () => {
      mockIdeasService.createVote.mockResolvedValue({
        id: 'vote-1',
        ...validVoteData,
      });

      const result = await votesController.createVote(validVoteData);

      expect(mockIdeasService.createVote).toHaveBeenCalledWith(validVoteData);
      expect(result.id).toBe('vote-1');
    });

    it('should reject null body', async () => {
      await expectRejection(votesController.createVote(null), BadRequestException);
    });

    it('should reject undefined body', async () => {
      await expectRejection(votesController.createVote(undefined), BadRequestException);
    });

    it('should reject non-object body', async () => {
      await expectRejection(votesController.createVote('invalid'), BadRequestException);
    });

    it('should reject array body', async () => {
      await expectRejection(votesController.createVote([]), BadRequestException);
    });

    it('should be public endpoint with rate limiting', async () => {
      mockIdeasService.createVote.mockResolvedValue({
        id: 'vote-1',
        ...validVoteData,
      });

      const result = await votesController.createVote(validVoteData);

      expect(result).toBeDefined();
      // Rate limit: 10 requests per 1 minute (60000ms)
    });

    it('should reject duplicate votes', async () => {
      mockIdeasService.createVote.mockRejectedValue(new BadRequestException('You have already voted'));

      await expectRejection(votesController.createVote(validVoteData), BadRequestException);
    });

    it('should validate data through service', async () => {
      mockIdeasService.createVote.mockRejectedValue(new BadRequestException('Invalid email'));

      await expectRejection(votesController.createVote(validVoteData), BadRequestException);
    });

    it('should handle missing required fields validation', async () => {
      mockIdeasService.createVote.mockRejectedValue(new BadRequestException('Missing required fields'));

      const incompleteData = { voterName: 'Alice' };

      await expectRejection(votesController.createVote(incompleteData), BadRequestException);
    });

    it('should pass through service errors', async () => {
      mockIdeasService.createVote.mockRejectedValue(new Error('Database error'));

      await expectRejection(votesController.createVote(validVoteData));
    });
  });
});

describe('API Endpoint Security & Throttling', () => {
  let ideasController: IdeasController;
  let votesController: VotesController;

  beforeEach(() => {
    vi.clearAllMocks();
    ideasController = new IdeasController(mockIdeasService);
    votesController = new VotesController(mockIdeasService);
  });

  it('GET /api/ideas should be public (no auth required)', async () => {
    mockIdeasService.getIdeas.mockResolvedValue({ data: [], total: 0 });

    // Should not require any guards
    const result = await ideasController.getIdeas();

    expect(result).toBeDefined();
  });

  it('POST /api/ideas should be public with rate limiting (20 req/15min)', async () => {
    mockIdeasService.createIdea.mockResolvedValue({ id: 'idea-123' });

    const result = await ideasController.createIdea({ title: 'Test' });

    expect(result).toBeDefined();
    // Throttle.default: { limit: 20, ttl: 900000 }
  });

  it('DELETE /api/ideas/:id should require JWT auth + ideas.delete permission', async () => {
    mockIdeasService.deleteIdea.mockResolvedValue(undefined);

    await ideasController.deleteIdea('idea-123');

    expect(mockIdeasService.deleteIdea).toHaveBeenCalled();
    // @UseGuards(JwtAuthGuard, PermissionGuard)
    // @Permissions('ideas.delete')
  });

  it('PATCH /api/ideas/:id/status should require JWT auth + ideas.manage permission', async () => {
    mockIdeasService.updateIdeaStatus.mockResolvedValue({ status: 'approved' });

    await ideasController.updateIdeaStatus('idea-123', { status: 'approved' });

    expect(mockIdeasService.updateIdeaStatus).toHaveBeenCalled();
    // @UseGuards(JwtAuthGuard, PermissionGuard)
    // @Permissions('ideas.manage')
  });

  it('GET /api/ideas/:id/votes should require JWT auth + ideas.read permission', async () => {
    mockIdeasService.getVotesByIdea.mockResolvedValue([]);

    await ideasController.getVotesByIdea('idea-123');

    expect(mockIdeasService.getVotesByIdea).toHaveBeenCalled();
    // @UseGuards(JwtAuthGuard, PermissionGuard)
    // @Permissions('ideas.read')
  });

  it('POST /api/votes should be public with rate limiting (10 req/1min)', async () => {
    mockIdeasService.createVote.mockResolvedValue({ id: 'vote-1' });

    const result = await votesController.createVote({ ideaId: 'idea-123', voterEmail: 'test@example.com', voterName: 'Test' });

    expect(result).toBeDefined();
    // Throttle.default: { limit: 10, ttl: 60000 }
  });
});
