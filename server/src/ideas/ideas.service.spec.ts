import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  createIsolatedRequire,
  createStubbedStorageService,
  expectEqualUnknown,
  expectObjectContaining,
  expectRejection,
  loadIsolatedModule,
} from '../../../test/utils/bun-test-compat';
import type { IdeasService as IdeasServiceType } from './ideas.service';

type ResultSuccess<T> = { success: true; data: T };
type ResultFailure = { success: false; error: Error };

type IdeaData = {
  id: string;
  title: string;
  description?: string | null;
  proposedBy: string;
  proposedByEmail: string;
  status: string;
  featured: boolean;
  deadline?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  updatedBy?: string | null;
};

type VoteData = {
  id: string;
  ideaId: string;
  voterName: string;
  voterEmail: string;
  createdAt: Date;
};

type MemberCreatePayload = {
  email: string;
  firstName: string;
  lastName: string;
  company?: string;
  phone?: string;
};

type MemberActivityPayload = {
  memberEmail: string;
  activityType: 'idea_proposed' | 'vote_cast' | 'event_registered' | 'event_unregistered' | 'patron_suggested';
  entityType: 'idea' | 'vote' | 'event' | 'patron';
  entityId: string;
  entityTitle: string;
  scoreImpact: number;
};

type IdeasStorageInstance = {
  getIdeas: Mock<(params: { page: number; limit: number }) => Promise<unknown>>;
  createIdea: Mock<(data: unknown) => Promise<ResultSuccess<IdeaData> | ResultFailure>>;
  deleteIdea: Mock<(id: string) => Promise<{ success: boolean; error?: Error }>>;
  updateIdeaStatus: Mock<(id: string, status: string) => Promise<{ success: boolean; error?: Error }>>;
  getVotesByIdea: Mock<(ideaId: string) => Promise<ResultSuccess<VoteData[]> | ResultFailure>>;
  hasUserVoted: Mock<(ideaId: string, email: string) => Promise<boolean>>;
  createVote: Mock<(data: unknown) => Promise<ResultSuccess<VoteData> | ResultFailure>>;
  getIdea: Mock<(id: string) => Promise<ResultSuccess<IdeaData> | ResultFailure>>;
  createOrUpdateMember: Mock<(payload: MemberCreatePayload) => Promise<unknown>>;
  trackMemberActivity: Mock<(payload: MemberActivityPayload) => Promise<unknown>>;
};

function makeIdea(partial: Partial<IdeaData> = {}): IdeaData {
  return {
    id: partial.id ?? 'idea-1',
    title: partial.title ?? 'Nouvelle idée',
    description: partial.description ?? 'Description',
    proposedBy: partial.proposedBy ?? 'Jean Dupont',
    proposedByEmail: partial.proposedByEmail ?? 'jean@example.com',
    status: partial.status ?? 'pending',
    featured: partial.featured ?? false,
    deadline: partial.deadline ?? null,
    createdAt: partial.createdAt ?? new Date('2026-01-01T10:00:00.000Z'),
    updatedAt: partial.updatedAt ?? new Date('2026-01-01T10:00:00.000Z'),
    updatedBy: partial.updatedBy ?? null,
  };
}

function makeVote(partial: Partial<VoteData> = {}): VoteData {
  return {
    id: partial.id ?? 'vote-1',
    ideaId: partial.ideaId ?? '123e4567-e89b-12d3-a456-426614174000',
    voterName: partial.voterName ?? 'Marie Martin',
    voterEmail: partial.voterEmail ?? 'marie@example.com',
    createdAt: partial.createdAt ?? new Date('2026-01-02T10:00:00.000Z'),
  };
}

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('IdeasService', () => {
  let service: IdeasServiceType;
  let storageInstance: IdeasStorageInstance;
  let notifyNewIdeaMock: ReturnType<typeof vi.fn>;
  let notifyIdeaStatusChangeMock: ReturnType<typeof vi.fn>;
  let emailNotifyNewIdeaMock: ReturnType<typeof vi.fn>;
  let loggerWarnMock: ReturnType<typeof vi.fn>;
  let loggerErrorMock: ReturnType<typeof vi.fn>;
  let dbSelectMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    notifyNewIdeaMock = vi.fn().mockResolvedValue(undefined);
    notifyIdeaStatusChangeMock = vi.fn().mockResolvedValue(undefined);
    emailNotifyNewIdeaMock = vi.fn().mockResolvedValue(undefined);
    loggerWarnMock = vi.fn();
    loggerErrorMock = vi.fn();
    dbSelectMock = vi.fn();

    cjsRequire.mockModule('../../notification-service', () => ({
      notificationService: {
        notifyNewIdea: notifyNewIdeaMock,
        notifyIdeaStatusChange: notifyIdeaStatusChangeMock,
      },
    }));

    cjsRequire.mockModule('../../email-notification-service', () => ({
      emailNotificationService: {
        notifyNewIdea: emailNotifyNewIdeaMock,
      },
    }));

    cjsRequire.mockModule('../../lib/logger', () => ({
      logger: {
        info: vi.fn(),
        warn: loggerWarnMock,
        error: loggerErrorMock,
      },
    }));

    cjsRequire.mockModule('../../db', () => ({
      db: {
        select: dbSelectMock,
      },
    }));

    const { IdeasService } = loadIsolatedModule<{ IdeasService: typeof IdeasServiceType }>(
      cjsRequire,
      './ideas.service',
      ['IdeasService'],
    );

    storageInstance = {
      getIdeas: vi.fn(),
      createIdea: vi.fn(),
      deleteIdea: vi.fn(),
      updateIdeaStatus: vi.fn(),
      getVotesByIdea: vi.fn(),
      hasUserVoted: vi.fn(),
      createVote: vi.fn(),
      getIdea: vi.fn(),
      createOrUpdateMember: vi.fn(),
      trackMemberActivity: vi.fn(),
    };

    service = new IdeasService(createStubbedStorageService(storageInstance));
  });

  afterEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();
  });

  it('getIdeas passe page/limit au storage', async () => {
    const payload = { data: [], total: 0, page: 2, limit: 5, pageCount: 0 };
    storageInstance.getIdeas.mockResolvedValue(payload);

    const result: unknown = await service.getIdeas(2, 5);

    expect(result).toEqual(payload);
    expect(storageInstance.getIdeas).toHaveBeenCalledWith({ page: 2, limit: 5 });
  });

  it('createIdea crée, tracke et notifie en succès', async () => {
    const input = {
      title: 'Nouvelle initiative',
      description: 'Idée d\'atelier',
      proposedBy: 'Jean Dupont',
      proposedByEmail: 'jean@example.com',
      company: 'Acme',
      phone: '+33123456789',
    };
    const created = makeIdea({
      title: input.title,
      description: input.description,
      proposedBy: input.proposedBy,
      proposedByEmail: input.proposedByEmail,
    });

    storageInstance.createIdea.mockResolvedValue({ success: true, data: created });

    const result: unknown = await service.createIdea(input);

    expect(result).toEqual(created);
    expect(storageInstance.createIdea).toHaveBeenCalled();
    expect(storageInstance.createOrUpdateMember).toHaveBeenCalledWith({
      email: 'jean@example.com',
      firstName: 'Jean',
      lastName: 'Dupont',
      company: 'Acme',
      phone: '+33123456789',
    });
    expect(storageInstance.trackMemberActivity).toHaveBeenCalledWith({
      memberEmail: 'jean@example.com',
      activityType: 'idea_proposed',
      entityType: 'idea',
      entityId: 'idea-1',
      entityTitle: 'Nouvelle initiative',
      scoreImpact: 10,
    });
    expect(notifyNewIdeaMock).toHaveBeenCalledWith({
      title: 'Nouvelle initiative',
      proposedBy: 'Jean Dupont',
    });
    expect(emailNotifyNewIdeaMock).toHaveBeenCalledWith(created);
  });

  it('createIdea retourne BadRequestException quand la validation échoue', async () => {
    await expectRejection(service.createIdea({ title: 'x' }), BadRequestException);
  });

  it('createIdea retourne BadRequestException quand storage renvoie success=false', async () => {
    storageInstance.createIdea.mockResolvedValue({ success: false, error: new Error('create failed') });

    await expectRejection(
      service.createIdea({
        title: 'Titre valide',
        proposedBy: 'Jean Dupont',
        proposedByEmail: 'jean@example.com',
      }),
      BadRequestException,
    );
  });

  it('createIdea ne bloque pas si la notification échoue', async () => {
    const created = makeIdea();
    storageInstance.createIdea.mockResolvedValue({ success: true, data: created });
    notifyNewIdeaMock.mockRejectedValue(new Error('notif down'));

    const result: unknown = await service.createIdea({
      title: 'Titre valide',
      proposedBy: 'Jean Dupont',
      proposedByEmail: 'jean@example.com',
    });

    expect(result).toEqual(created);
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Idea notification failed',
      expect.objectContaining({ ideaId: created.id }),
    );
  });

  it('deleteIdea lève NotFoundException sur erreur NotFoundError', async () => {
    const err = new Error('idea not found');
    err.name = 'NotFoundError';
    storageInstance.deleteIdea.mockResolvedValue({ success: false, error: err });

    await expectRejection(service.deleteIdea('missing-id'), NotFoundException);
  });

  it('deleteIdea lève BadRequestException sur erreur générique', async () => {
    storageInstance.deleteIdea.mockResolvedValue({ success: false, error: new Error('delete failed') });

    await expectRejection(service.deleteIdea('idea-1'), BadRequestException);
  });

  it('updateIdeaStatus met à jour et notifie en succès', async () => {
    storageInstance.updateIdeaStatus.mockResolvedValue({ success: true });

    await service.updateIdeaStatus('idea-1', 'approved');

    expect(storageInstance.updateIdeaStatus).toHaveBeenCalledWith('idea-1', 'approved');
    expect(notifyIdeaStatusChangeMock).toHaveBeenCalledWith({
      title: 'Idée idea-1',
      status: 'approved',
      proposedBy: 'Utilisateur',
    });
  });

  it('updateIdeaStatus lève NotFoundException quand idée absente', async () => {
    const err = new Error('not found');
    err.name = 'NotFoundError';
    storageInstance.updateIdeaStatus.mockResolvedValue({ success: false, error: err });

    await expectRejection(service.updateIdeaStatus('missing', 'approved'), NotFoundException);
  });

  it('updateIdeaStatus lève BadRequestException sur statut invalide', async () => {
    await expectRejection(service.updateIdeaStatus('idea-1', 'wrong_status'), BadRequestException);
  });

  it('updateIdeaStatus log un warning si la notification échoue', async () => {
    storageInstance.updateIdeaStatus.mockResolvedValue({ success: true });
    notifyIdeaStatusChangeMock.mockRejectedValue(new Error('push failed'));

    await service.updateIdeaStatus('idea-1', 'approved');

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Idea status change notification failed',
      expect.objectContaining({ ideaId: 'idea-1' }),
    );
  });

  it('getVotesByIdea retourne les votes en succès', async () => {
    const votes = [makeVote(), makeVote({ id: 'vote-2' })];
    storageInstance.getVotesByIdea.mockResolvedValue({ success: true, data: votes });

    const result = await service.getVotesByIdea('idea-1');

    expect(result).toEqual(votes);
  });

  it('getVotesByIdea lève BadRequestException en erreur storage', async () => {
    storageInstance.getVotesByIdea.mockResolvedValue({ success: false, error: new Error('votes failed') });

    await expectRejection(service.getVotesByIdea('idea-1'), BadRequestException);
  });

  it('createVote lève BadRequestException si utilisateur a déjà voté', async () => {
    storageInstance.hasUserVoted.mockResolvedValue(true);

    await expectRejection(
      service.createVote({
        ideaId: '123e4567-e89b-12d3-a456-426614174000',
        voterName: 'Marie Martin',
        voterEmail: 'marie@example.com',
      }),
      BadRequestException,
    );

    expect(storageInstance.createVote).not.toHaveBeenCalled();
  });

  it('createVote crée le vote et tracke avec titre de l\'idée', async () => {
    const vote = makeVote();
    storageInstance.hasUserVoted.mockResolvedValue(false);
    storageInstance.createVote.mockResolvedValue({ success: true, data: vote });
    storageInstance.getIdea.mockResolvedValue({
      success: true,
      data: makeIdea({ id: vote.ideaId, title: 'Titre idée vote' }),
    });

    const result = await service.createVote({
      ideaId: vote.ideaId,
      voterName: vote.voterName,
      voterEmail: vote.voterEmail,
    });

    expect(result).toEqual(vote);
    expect(storageInstance.trackMemberActivity).toHaveBeenCalledWith({
      memberEmail: vote.voterEmail,
      activityType: 'vote_cast',
      entityType: 'vote',
      entityId: vote.id,
      entityTitle: 'Titre idée vote',
      scoreImpact: 2,
    });
  });

  it('createVote fallback sur "Idée" si getIdea échoue', async () => {
    const vote = makeVote({ id: 'vote-fallback' });
    storageInstance.hasUserVoted.mockResolvedValue(false);
    storageInstance.createVote.mockResolvedValue({ success: true, data: vote });
    storageInstance.getIdea.mockResolvedValue({ success: false, error: new Error('missing idea') });

    await service.createVote({
      ideaId: vote.ideaId,
      voterName: vote.voterName,
      voterEmail: vote.voterEmail,
    });

    expect(storageInstance.trackMemberActivity).toHaveBeenCalledWith(
      expect.objectContaining({ entityTitle: 'Idée' }),
    );
  });

  it('createVote lève BadRequestException sur payload invalide', async () => {
    await expectRejection(
      service.createVote({ ideaId: 'invalid-id', voterName: 'A', voterEmail: 'not-an-email' }),
      BadRequestException,
    );
  });

  it('getIdeasStats retourne les stats agrégées', async () => {
    dbSelectMock
      .mockImplementationOnce(() => ({
        from: vi.fn().mockResolvedValue([{ total: 8, pending: 3, approved: 4, rejected: 1 }]),
      }))
      .mockImplementationOnce(() => ({
        from: vi.fn().mockResolvedValue([{ count: 12 }]),
      }))
      .mockImplementationOnce(() => ({
        from: vi.fn().mockReturnValue({
          leftJoin: vi.fn().mockReturnValue({
            groupBy: vi.fn().mockReturnValue({
              orderBy: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([
                  {
                    ...makeIdea({ id: 'idea-top', title: 'Top idée' }),
                    voteCount: 5,
                  },
                ]),
              }),
            }),
          }),
        }),
      }));

    const result = await service.getIdeasStats();

    expectEqualUnknown(result, {
      total: 8,
      pending: 3,
      approved: 4,
      rejected: 1,
      totalVotes: 12,
      topIdeas: [
        expectObjectContaining({
          id: 'idea-top',
          title: 'Top idée',
          voteCount: 5,
        }),
      ],
    });
  });

  it('getIdeasStats lève BadRequestException si la requête échoue', async () => {
    dbSelectMock.mockImplementation(() => {
      throw new Error('db unavailable');
    });

    await expectRejection(service.getIdeasStats(), BadRequestException);
    expect(loggerErrorMock).toHaveBeenCalledWith('Failed to get ideas stats', expect.any(Object));
  });
});
