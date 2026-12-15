import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { expectAny, expectObjectContaining, expectRejection, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import {
  asUnknown,
  createAdminServiceHarness,
  resetGitHubMocks,
  type AdminGitHubMocks,
  type AdminIdeasMocks,
  type AdminLoggerMock,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 4 - Additional Branch Coverage)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;
  let ideasMocks: AdminIdeasMocks;
  let githubMocks: AdminGitHubMocks;
  let loggerMock: AdminLoggerMock;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
    ideasMocks = harness.ideasMocks;
    githubMocks = harness.githubMocks;
    loggerMock = harness.loggerMock;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('Additional branch coverage - admin service', () => {
    it('updateIdeaStatus should delegate to ideasService', async () => {
      ideasMocks.updateIdeaStatus.mockResolvedValue({
        success: true,
        data: { id: 'idea-1', status: 'approved' },
      });

      const result = await adminService.updateIdeaStatus('idea-1', 'approved');

      expect(ideasMocks.updateIdeaStatus).toHaveBeenCalledWith('idea-1', 'approved');
      expect(asUnknown(result)).toEqual({
        success: true,
        data: { id: 'idea-1', status: 'approved' },
      });
    });

    it('updateIdea should throw BadRequestException for invalid payload (zod branch)', async () => {
      await expectRejection(
        adminService.updateIdea('idea-1', {
          title: '',
          proposedBy: 'A',
          proposedByEmail: 'bad-email',
          createdAt: 'not-a-date',
        }), BadRequestException);
    });

    it('updateIdea should throw BadRequestException when storage update fails', async () => {
      storageMocks.updateIdea.mockResolvedValue({
        success: false,
        error: new Error('update failed'),
      });

      await expectRejection(
        adminService.updateIdea('idea-1', {
          title: 'Titre corrigé',
          proposedBy: 'Alice Martin',
          proposedByEmail: 'alice@example.org',
          createdAt: '2032-01-01T10:00:00.000Z',
        }), BadRequestException);
    });

    it('iteration44: updateIdea should return success payload on valid data', async () => {
      const updatedIdea = {
        id: 'idea-1',
        title: 'Titre corrigé',
      };

      storageMocks.updateIdea.mockResolvedValue({
        success: true,
        data: updatedIdea,
      });

      const result = await adminService.updateIdea('idea-1', {
        title: 'Titre corrigé',
        proposedBy: 'Alice Martin',
        proposedByEmail: 'alice@example.org',
        createdAt: '2032-01-01T10:00:00.000Z',
      });

      expect(asUnknown(result)).toEqual({
        success: true,
        data: updatedIdea,
      });
    });

    it('getVotesByIdea should delegate to ideasService', async () => {
      ideasMocks.getVotesByIdea.mockResolvedValue({
        success: true,
        data: [{ id: 'vote-1' }],
      });

      const result = await adminService.getVotesByIdea('idea-9');

      expect(ideasMocks.getVotesByIdea).toHaveBeenCalledWith('idea-9');
      expect(asUnknown(result)).toEqual({ success: true, data: [{ id: 'vote-1' }] });
    });

    it('createVote should delegate to ideasService', async () => {
      ideasMocks.createVote.mockResolvedValue({
        success: true,
        data: { id: 'vote-2' },
      });

      const payload = {
        ideaId: '550e8400-e29b-41d4-a716-446655440000',
        voterName: 'Jean Dupont',
        voterEmail: 'jean@example.org',
      };
      const result = await adminService.createVote(payload);

      expect(ideasMocks.createVote).toHaveBeenCalledWith(payload);
      expect(asUnknown(result)).toEqual({ success: true, data: { id: 'vote-2' } });
    });

    it('deleteUnsubscription should return success message when deletion succeeds', async () => {
      storageMocks.deleteUnsubscription.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteUnsubscription('unsub-1');

      expect(storageMocks.deleteUnsubscription).toHaveBeenCalledWith('unsub-1');
      expect(asUnknown(result)).toEqual({ message: 'Absence supprimée avec succès' });
    });

    it('deleteUnsubscription should fallback to Unknown error when failure has no error payload', async () => {
      storageMocks.deleteUnsubscription.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.deleteUnsubscription('unsub-1'), 'Unknown error');
    });

    it('getFeatureConfig should throw BadRequestException on storage error', async () => {
      storageMocks.getFeatureConfig.mockResolvedValue({
        success: false,
        error: new Error('feature list failed'),
      });

      await expectRejection(adminService.getFeatureConfig(), BadRequestException);
    });

    it('getFeatureConfig should return data on success', async () => {
      storageMocks.getFeatureConfig.mockResolvedValue({
        success: true,
        data: [{ key: 'new_ideas_enabled', enabled: true }],
      });

      const result = await adminService.getFeatureConfig();

      expect(asUnknown(result)).toEqual({
        success: true,
        data: [{ key: 'new_ideas_enabled', enabled: true }],
      });
    });

    it('updateFeatureConfig should return data on success', async () => {
      storageMocks.updateFeatureConfig.mockResolvedValue({
        success: true,
        data: { key: 'new_ideas_enabled', enabled: false, updatedBy: 'admin@example.org' },
      });

      const result = await adminService.updateFeatureConfig(
        'new_ideas_enabled',
        false,
        'admin@example.org',
      );

      expect(storageMocks.updateFeatureConfig).toHaveBeenCalledWith(
        'new_ideas_enabled',
        false,
        'admin@example.org',
      );
      expect(asUnknown(result)).toEqual({
        success: true,
        data: { key: 'new_ideas_enabled', enabled: false, updatedBy: 'admin@example.org' },
      });
    });

    it('updateFeatureConfig should throw when storage update fails', async () => {
      storageMocks.updateFeatureConfig.mockResolvedValue({
        success: false,
        error: new Error('feature update failed'),
      });

      await expectRejection(
        adminService.updateFeatureConfig('new_ideas_enabled', true, 'admin@example.org'), BadRequestException);
    });

    it('iteration45: updateFeatureConfig should fallback to Unknown error when storage update fails without error payload', async () => {
      storageMocks.updateFeatureConfig.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateFeatureConfig('new_ideas_enabled', true, 'admin@example.org'), 'Unknown error');
    });

    it('createDevelopmentRequest should throw BadRequestException for invalid payload', async () => {
      await expectRejection(
        adminService.createDevelopmentRequest(
          {
            title: 'abc',
            description: 'too short',
            type: 'feature',
            priority: 'high',
          },
          { email: 'admin@example.org', firstName: 'Admin', lastName: 'User' },
        ), BadRequestException);

      expect(storageMocks.createDevelopmentRequest).not.toHaveBeenCalled();
    });

    it('createDevelopmentRequest should throw BadRequestException when storage creation fails', async () => {
      storageMocks.createDevelopmentRequest.mockResolvedValue({
        success: false,
        error: new Error('cannot create request'),
      });

      await expectRejection(
        adminService.createDevelopmentRequest(
          {
            title: 'Demande de fonctionnalité robuste',
            description:
              'Description suffisamment longue pour passer la validation et tester le chemin erreur stockage.',
            type: 'feature',
            priority: 'high',
          },
          { email: 'admin@example.org', firstName: 'Admin', lastName: 'User' },
        ), BadRequestException);
    });

    it('createDevelopmentRequest should create request and link GitHub issue when available', async () => {
      const createGitHubIssueMock = vi.fn().mockResolvedValue({
        number: 42,
        html_url: 'https://github.com/org/repo/issues/42',
      });
      githubMocks.createGitHubIssue = createGitHubIssueMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);
      const loggerInfoSpy = loggerMock.info;

      try {
        storageMocks.createDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-create-1',
            status: 'open',
            title: 'Demande de fonctionnalité robuste',
          },
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: true,
          data: { id: 'dev-create-1' },
        });

        const result = await adminService.createDevelopmentRequest(
          {
            title: 'Demande de fonctionnalité robuste',
            description:
              'Description suffisamment longue pour passer la validation et tester la synchronisation GitHub.',
            type: 'feature',
            priority: 'high',
          },
          { email: 'admin@example.org', firstName: 'Admin', lastName: 'User' },
        );

        await Promise.resolve();
        await Promise.resolve();

        expect(createGitHubIssueMock).toHaveBeenCalledTimes(1);
        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith('dev-create-1', {
          githubIssueNumber: 42,
          githubIssueUrl: 'https://github.com/org/repo/issues/42',
        });
        expect(loggerInfoSpy).toHaveBeenCalledWith(
          'GitHub issue created and linked',
          expect.objectContaining({
            requestId: 'dev-create-1',
            issueNumber: 42,
          }),
        );
        expect(asUnknown(result)).toEqual(
          expect.objectContaining({
            id: 'dev-create-1',
            status: 'pending',
          }),
        );
      } finally {
        loggerInfoSpy.mockRestore();
        resetGitHubMocks(githubMocks);
      }
    });

    it('createDevelopmentRequest should not link GitHub issue when integration returns null', async () => {
      const createGitHubIssueMock = vi.fn().mockResolvedValue(null);
      githubMocks.createGitHubIssue = createGitHubIssueMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.createDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-create-2',
            status: 'in_progress',
            title: 'Demande sans issue',
          },
        });

        const result = await adminService.createDevelopmentRequest(
          {
            title: 'Demande sans issue',
            description:
              'Description suffisamment longue pour passer la validation et tester le chemin githubIssue null.',
            type: 'bug',
            priority: 'low',
          },
          { email: 'admin@example.org', firstName: 'Admin', lastName: 'User' },
        );

        await Promise.resolve();

        expect(createGitHubIssueMock).toHaveBeenCalledTimes(1);
        expect(storageMocks.updateDevelopmentRequest).not.toHaveBeenCalled();
        expect(result.status).toBe('in_progress');
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('createDevelopmentRequest should log GitHub integration errors and keep success response', async () => {
      const createGitHubIssueMock = vi.fn().mockRejectedValue(new Error('github down'));
      githubMocks.createGitHubIssue = createGitHubIssueMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);
      const loggerErrorSpy = loggerMock.error;

      try {
        storageMocks.createDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-create-3',
            status: 'open',
            title: 'Demande avec erreur github',
          },
        });

        const result = await adminService.createDevelopmentRequest(
          {
            title: 'Demande avec erreur github',
            description:
              'Description suffisamment longue pour déclencher le catch github et vérifier le log côté service.',
            type: 'feature',
            priority: 'medium',
          },
          { email: 'admin@example.org', firstName: 'Admin', lastName: 'User' },
        );

        await Promise.resolve();
        await Promise.resolve();

        expect(loggerErrorSpy).toHaveBeenCalledWith(
          'GitHub issue creation failed',
          expectObjectContaining({
            requestId: 'dev-create-3',
            error: expectAny(Error),
          }),
        );
        expect(result.status).toBe('pending');
      } finally {
        loggerErrorSpy.mockRestore();
        resetGitHubMocks(githubMocks);
      }
    });

    it('createDevelopmentRequest should rethrow non-zod errors from storage layer', async () => {
      storageMocks.createDevelopmentRequest.mockRejectedValue(
        new Error('storage exploded'),
      );

      await expectRejection(
        adminService.createDevelopmentRequest(
          {
            title: 'Demande avec exception stockage',
            description:
              'Description suffisamment longue pour passer la validation et atteindre le rethrow non-zod.',
            type: 'feature',
            priority: 'critical',
          },
          { email: 'admin@example.org', firstName: 'Admin', lastName: 'User' },
        ), 'storage exploded');
    });

    it('updateDevelopmentRequestStatus should reject non-super-admin in production', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      try {
        await expectRejection(
          adminService.updateDevelopmentRequestStatus(
            'dev-1',
            { status: 'open' },
            { email: 'manager@example.org', role: 'ideas_manager' },
          ), BadRequestException);

        expect(storageMocks.getDevelopmentRequests).not.toHaveBeenCalled();
      } finally {
        if (previousNodeEnv === undefined) { delete process.env['NODE_ENV']; } else { process.env['NODE_ENV'] = previousNodeEnv; }
      }
    });

    it('updateDevelopmentRequestStatus should throw when request list loading fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
        error: new Error('load failed'),
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-1',
          { status: 'open' },
          { email: 'super@example.org', role: 'super_admin' },
        ), BadRequestException);
    });

    it('updateDevelopmentRequestStatus should throw NotFoundException when request does not exist', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-existing', status: 'open', type: 'feature', priority: 'medium' }],
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-404',
          { status: 'done' },
          { email: 'super@example.org', role: 'super_admin' },
        ), NotFoundException);
    });

    it('updateDevelopmentRequestStatus should update and return mapped status', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-2', status: 'open', type: 'feature', priority: 'high' }],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-2', status: 'closed' },
      });

      const result = await adminService.updateDevelopmentRequestStatus(
        'dev-2',
        { status: 'closed', adminComment: 'Livré' },
        { email: 'super@example.org', role: 'super_admin' },
      );

      expect(storageMocks.updateDevelopmentRequestStatus).toHaveBeenCalledWith(
        'dev-2',
        'closed',
        'Livré',
        'super@example.org',
      );
      expect(asUnknown(result)).toEqual({
        id: 'dev-2',
        status: 'done',
      });
    });

    it('updateDevelopmentRequestStatus should sync linked GitHub issue and persist sync metadata', async () => {
      const updateGitHubIssueStatusMock = vi.fn().mockResolvedValue({ state: 'closed' });
      githubMocks.updateGitHubIssueStatus = updateGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-2b',
            status: 'open',
            type: 'feature',
            priority: 'high',
            githubIssueNumber: 456,
          },
        ],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-2b', status: 'cancelled' },
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: { id: 'dev-2b', githubStatus: 'closed' },
      });

      try {
        const result = await adminService.updateDevelopmentRequestStatus(
          'dev-2b',
          { status: 'cancelled', adminComment: 'Annulé côté admin' },
          { email: 'super@example.org', role: 'super_admin' },
        );

        expect(updateGitHubIssueStatusMock).toHaveBeenCalledWith(
          456,
          'closed',
          expect.arrayContaining(['status-cancelled']),
        );
        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
          'dev-2b',
          expectObjectContaining({
            githubStatus: 'closed',
            lastSyncedAt: expectAny(Date),
          }),
        );
        expect(asUnknown(result)).toEqual({
          id: 'dev-2b',
          status: 'cancelled',
        });
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('updateDevelopmentRequestStatus should throw BadRequestException on invalid payload (zod catch)', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-zod', status: 'open', type: 'feature', priority: 'low' }],
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-zod',
          { status: 'invalid-status' },
          { email: 'super@example.org', role: 'super_admin' },
        ), BadRequestException);

      expect(storageMocks.updateDevelopmentRequestStatus).not.toHaveBeenCalled();
    });

    it('syncDevelopmentRequestFromGitHub should return success=false when no linked request exists', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-77',
            githubIssueNumber: 100,
            title: 'Demande 77',
            status: 'open',
          },
        ],
      });

      const result = await adminService.syncDevelopmentRequestFromGitHub({
        issueNumber: 101,
        issueUrl: 'https://github.com/org/repo/issues/101',
        state: 'open',
        labels: ['feature'],
      });

      expect(asUnknown(result)).toEqual({
        success: false,
        message: 'Aucune demande liée à cette issue',
      });
    });

    it('syncDevelopmentRequestFromGitHub should throw when request list loading fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
        error: new Error('github sync listing failed'),
      });

      await expectRejection(
        adminService.syncDevelopmentRequestFromGitHub({
          issueNumber: 7,
          issueUrl: 'https://github.com/org/repo/issues/7',
          state: 'open',
          labels: ['feature'],
        }), BadRequestException);
    });

    it('syncDevelopmentRequestFromGitHub should throw when update fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-3', githubIssueNumber: 123, title: 'Titre actuel', status: 'open' }],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: false,
        error: new Error('github sync update failed'),
      });

      await expectRejection(
        adminService.syncDevelopmentRequestFromGitHub({
          issueNumber: 123,
          issueUrl: 'https://github.com/org/repo/issues/123',
          state: 'closed',
          labels: ['status-done'],
          title: 'Titre mis à jour',
        }), BadRequestException);
    });

    it('syncDevelopmentRequestFromGitHub should update title and map returned status', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-4', githubIssueNumber: 321, title: 'Titre initial', status: 'open' }],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: { id: 'dev-4', status: 'in_progress', title: 'Titre GitHub' },
      });

      const result = await adminService.syncDevelopmentRequestFromGitHub({
        issueNumber: 321,
        issueUrl: 'https://github.com/org/repo/issues/321',
        state: 'open',
        labels: ['status-in_progress'],
        title: 'Titre GitHub',
      });

      expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
        'dev-4',
        expect.objectContaining({
          status: 'in_progress',
          githubStatus: 'open',
          githubIssueUrl: 'https://github.com/org/repo/issues/321',
          title: 'Titre GitHub',
        }),
      );
      expect(asUnknown(result)).toEqual({
        success: true,
        data: { id: 'dev-4', status: 'in_progress', title: 'Titre GitHub' },
      });
    });

    it('deleteDevelopmentRequest should return success message', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-5', title: 'Demande locale', status: 'open' }],
      });
      storageMocks.deleteDevelopmentRequest.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteDevelopmentRequest('dev-5');

      expect(storageMocks.deleteDevelopmentRequest).toHaveBeenCalledWith('dev-5');
      expect(asUnknown(result)).toEqual({
        success: true,
        message: 'Demande supprimée avec succès',
      });
    });

    it('deleteDevelopmentRequest should still delete when prefetch requests call fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
        error: new Error('prefetch failed'),
      });
      storageMocks.deleteDevelopmentRequest.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteDevelopmentRequest('dev-7');

      expect(storageMocks.deleteDevelopmentRequest).toHaveBeenCalledWith('dev-7');
      expect(result.success).toBe(true);
    });

    it('deleteDevelopmentRequest should close linked GitHub issue when present', async () => {
      const closeGitHubIssueMock = vi.fn().mockResolvedValue(true);
      githubMocks.closeGitHubIssue = closeGitHubIssueMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-6', title: 'Demande GitHub', status: 'open', githubIssueNumber: 88 }],
      });
      storageMocks.deleteDevelopmentRequest.mockResolvedValue({
        success: true,
      });

      try {
        await adminService.deleteDevelopmentRequest('dev-6');
        expect(closeGitHubIssueMock).toHaveBeenCalledWith(88, 'not_planned');
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('deleteDevelopmentRequest should log and continue when GitHub close fails asynchronously', async () => {
      const closeGitHubIssueMock = vi.fn().mockRejectedValue(new Error('github close failed'));
      githubMocks.closeGitHubIssue = closeGitHubIssueMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);
      const loggerErrorSpy = loggerMock.error;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-6b', title: 'Demande GitHub', status: 'open', githubIssueNumber: 99 }],
      });
      storageMocks.deleteDevelopmentRequest.mockResolvedValue({
        success: true,
      });

      try {
        const result = await adminService.deleteDevelopmentRequest('dev-6b');
        await Promise.resolve();

        expect(closeGitHubIssueMock).toHaveBeenCalledWith(99, 'not_planned');
        expect(loggerErrorSpy).toHaveBeenCalledWith(
          'GitHub issue close failed',
          expectObjectContaining({ issueNumber: 99, error: expectAny(Error) }),
        );
        expect(asUnknown(result)).toEqual({ success: true, message: 'Demande supprimée avec succès' });
      } finally {
        loggerErrorSpy.mockRestore();
        resetGitHubMocks(githubMocks);
      }
    });

    it('deleteDevelopmentRequest should throw when storage deletion fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-8', title: 'Demande', status: 'open' }],
      });
      storageMocks.deleteDevelopmentRequest.mockResolvedValue({
        success: false,
        error: new Error('delete failed'),
      });

      await expectRejection(adminService.deleteDevelopmentRequest('dev-8'), BadRequestException,);
    });

    it('updateDevelopmentRequestStatus should throw when storage status update fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-9', status: 'open', type: 'feature', priority: 'low' }],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: false,
        error: new Error('status update failed'),
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-9',
          { status: 'closed' },
          { email: 'super@example.org', role: 'super_admin' },
        ), BadRequestException);
    });
  });

});
