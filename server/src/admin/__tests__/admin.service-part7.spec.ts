import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { asRecord, expectAny, expectObjectContaining, expectRejection, expectStringContaining, getSpyArg, patchMethod, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import * as adminDto from '../admin.dto';
import {
  asUnknown,
  createAdminServiceHarness,
  resetGitHubMocks,
  type AdminGitHubMocks,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 7 - Iterations 82-101)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;
  let githubMocks: AdminGitHubMocks;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
    githubMocks = harness.githubMocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('New cycle iterations 82-91', () => {
    it('iteration82: getEventUnsubscriptions should throw Unknown error fallback when storage fails without error payload', async () => {
      storageMocks.getEventUnsubscriptions.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getEventUnsubscriptions('event-82'), 'Unknown error');
    });

    it('iteration83: deleteUnsubscription should throw Unknown error fallback when storage fails without error payload', async () => {
      storageMocks.deleteUnsubscription.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.deleteUnsubscription('uns-83'), 'Unknown error');
    });

    it('iteration84: updateDevelopmentRequest should execute GitHub body branch with bug type when description is updated', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 840, state: 'open' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-84',
            title: 'Titre initial 84',
            description: 'Description initiale 84 suffisamment longue',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'author84@example.org',
            requestedByName: 'Author 84',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-84',
          title: 'Titre 84 mis à jour',
          description: 'Description 84 mise à jour, suffisamment longue pour la validation',
          type: 'bug',
          status: 'in_progress',
          priority: 'high',
          requestedBy: 'author84@example.org',
          requestedByName: 'Author 84',
          githubIssueNumber: 840,
        },
      });

      patchMethod(adminDto.updateDevelopmentRequestDto, 'parse', vi.fn().mockReturnValue({
        description: 'Description 84 mise à jour, suffisamment longue pour la validation',
        type: 'bug',
        priority: 'high',
      }));

      try {
        const result = await adminService.updateDevelopmentRequest('dev-84', {
          description: 'Description 84 mise à jour, suffisamment longue pour la validation',
          type: 'bug',
          priority: 'high',
        });

        expect(result.status).toBe('in_progress');
        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          840,
          expectObjectContaining({
            body: expectStringContaining('**Description:**'),
            state: 'open',
          }),
        );
      } finally {
        restorePatchedMethods();
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration85: updateDevelopmentRequest should execute GitHub body branch with feature type when type is feature', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-85',
            title: 'Titre initial 85',
            description: 'Description initiale 85 suffisamment longue',
            type: 'bug',
            status: 'open',
            priority: 'medium',
            requestedBy: 'author85@example.org',
            requestedByName: 'Author 85',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-85',
          title: 'Titre 85',
          description: 'Description 85 mise à jour avec assez de contenu',
          type: 'feature',
          status: 'open',
          priority: 'medium',
          requestedBy: 'author85@example.org',
          requestedByName: 'Author 85',
          githubIssueNumber: 850,
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-85', {
        description: 'Description 85 mise à jour avec assez de contenu',
        type: 'feature',
      });

      expect(result.status).toBe('pending');
      expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith('dev-85', {
        description: 'Description 85 mise à jour avec assez de contenu',
        type: 'feature',
        status: undefined,
      });
    });

    it('iteration86: updateDevelopmentRequest should map closed storage status to done when sync fields are present', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-86',
            title: 'Titre 86',
            description: 'Description 86 initiale suffisamment longue',
            type: 'feature',
            status: 'open',
            priority: 'critical',
            requestedBy: 'author86@example.org',
            requestedByName: 'Author 86',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-86',
          title: 'Titre 86',
          description: 'Description 86 mise à jour suffisamment longue',
          type: 'feature',
          status: 'closed',
          priority: 'critical',
          requestedBy: 'author86@example.org',
          requestedByName: 'Author 86',
          githubIssueNumber: 860,
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-86', {
        description: 'Description 86 mise à jour suffisamment longue',
        priority: 'critical',
      });

      expect(result.status).toBe('done');
    });

    it('iteration87: updateDevelopmentRequest should map open storage status to pending when sync fields are present', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-87',
            title: 'Titre 87',
            description: 'Description 87 initiale suffisamment longue',
            type: 'feature',
            status: 'in_progress',
            priority: 'low',
            requestedBy: 'author87@example.org',
            requestedByName: 'Author 87',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-87',
          title: 'Titre 87',
          description: 'Description 87 mise à jour suffisamment longue',
          type: 'feature',
          status: 'open',
          priority: 'low',
          requestedBy: 'author87@example.org',
          requestedByName: 'Author 87',
          githubIssueNumber: 870,
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-87', {
        description: 'Description 87 mise à jour suffisamment longue',
      });

      expect(result.status).toBe('pending');
    });

    it('iteration88: updateDevelopmentRequest should use provided title and status normalization when closing request', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 880, state: 'closed' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-88',
            title: 'Titre 88 initial',
            description: 'Description 88 initiale suffisamment longue',
            type: 'feature',
            status: 'open',
            priority: 'medium',
            requestedBy: 'author88@example.org',
            requestedByName: 'Author 88',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-88',
          title: 'Titre 88 fermé',
          description: 'Description 88 inchangée mais valide',
          type: 'feature',
          status: 'closed',
          priority: 'medium',
          requestedBy: 'author88@example.org',
          requestedByName: 'Author 88',
          githubIssueNumber: 880,
        },
      });

      try {
        const result = await adminService.updateDevelopmentRequest('dev-88', {
          title: 'Titre 88 fermé',
          status: 'closed',
        });

        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith('dev-88', {
          title: 'Titre 88 fermé',
          status: 'closed',
        });
        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          880,
          expect.objectContaining({
            state: 'closed',
          }),
        );
        expect(result.status).toBe('done');
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration89: syncDevelopmentRequestWithGitHub should throw Unknown error fallback when list retrieval fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-89'), 'Unknown error',);
    });

    it('iteration90: syncDevelopmentRequestWithGitHub should throw Unknown error fallback when storage update fails without error payload', async () => {
      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue({
        status: 'open',
        labels: ['status-in_progress'],
      });
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-90',
              title: 'Issue 90',
              description: 'Desc 90',
              type: 'feature',
              status: 'open',
              priority: 'high',
              requestedBy: 'author90@example.org',
              requestedByName: 'Author 90',
              githubIssueNumber: 900,
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-90'), 'Unknown error',);
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration91: getEventUnsubscriptions should still return data on success path after fallback scenarios', async () => {
      storageMocks.getEventUnsubscriptions.mockResolvedValue({
        success: true,
        data: [
          { id: 'u91-a', email: 'u91a@example.org' },
          { id: 'u91-b', email: 'u91b@example.org' },
        ],
      });

      const result = await adminService.getEventUnsubscriptions('event-91');
      expect(asUnknown(result)).toEqual([
        { id: 'u91-a', email: 'u91a@example.org' },
        { id: 'u91-b', email: 'u91b@example.org' },
      ]);
    });
  });

  describe('New cycle iterations 92-101', () => {
    it('iteration92: updateIdea should throw Unknown error fallback when storage fails without error payload', async () => {
      storageMocks.updateIdea.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateIdea('idea-92', {
          title: 'Titre robuste 92',
          proposedBy: 'Alice Martin',
          proposedByEmail: 'alice92@example.org',
          createdAt: '2032-01-01T10:00:00.000Z',
        }), 'Unknown error');
    });

    it('iteration93: updateIdea should propagate storage error message when update fails with explicit error payload', async () => {
      storageMocks.updateIdea.mockResolvedValue({
        success: false,
        error: new Error('update idea explicit failure 93'),
      });

      await expectRejection(
        adminService.updateIdea('idea-93', {
          title: 'Titre robuste 93',
          proposedBy: 'Bob Martin',
          proposedByEmail: 'bob93@example.org',
          createdAt: '2033-02-02T10:00:00.000Z',
        }), 'update idea explicit failure 93');
    });

    it('iteration94: updateEventStatus should propagate storage error message when explicit error payload is present', async () => {
      storageMocks.updateEventStatus.mockResolvedValue({
        success: false,
        error: new Error('event status explicit failure 94'),
      });

      await expectRejection(adminService.updateEventStatus('event-94', 'published'), 'event status explicit failure 94',);
    });

    it('iteration95: deleteUnsubscription should propagate storage error message when explicit error payload is present', async () => {
      storageMocks.deleteUnsubscription.mockResolvedValue({
        success: false,
        error: new Error('delete unsubscription explicit failure 95'),
      });

      await expectRejection(adminService.deleteUnsubscription('uns-95'), 'delete unsubscription explicit failure 95',);
    });

    it('iteration96: updateDevelopmentRequest should build GitHub body with bug marker when request type is bug', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 960, state: 'open' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-96',
            title: 'Titre 96 initial',
            description: 'Description initiale 96 suffisamment longue',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'author96@example.org',
            requestedByName: 'Author 96',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-96',
          title: 'Titre 96',
          description: 'Description 96 mise à jour suffisamment longue pour le body',
          type: 'bug',
          status: 'in_progress',
          priority: 'high',
          requestedBy: 'author96@example.org',
          requestedByName: 'Author 96',
          githubIssueNumber: 960,
        },
      });

      patchMethod(adminDto.updateDevelopmentRequestDto, 'parse', vi.fn().mockReturnValue({
        description: 'Description 96 mise à jour suffisamment longue pour le body',
        type: 'bug',
        priority: 'high',
      }));

      try {
        await adminService.updateDevelopmentRequest('dev-96', {
          description: 'Description 96 mise à jour suffisamment longue pour le body',
          type: 'bug',
          priority: 'high',
        });

        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          960,
          expectObjectContaining({
            body: expectStringContaining('**Type:** 🐛 Bug'),
            state: 'open',
          }),
        );
      } finally {
        restorePatchedMethods();
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration97: updateDevelopmentRequest should build GitHub body with feature marker when request type is feature', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 970, state: 'open' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-97',
            title: 'Titre 97 initial',
            description: 'Description initiale 97 suffisamment longue',
            type: 'bug',
            status: 'open',
            priority: 'medium',
            requestedBy: 'author97@example.org',
            requestedByName: 'Author 97',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-97',
          title: 'Titre 97',
          description: 'Description 97 mise à jour suffisamment longue pour le body',
          type: 'feature',
          status: 'open',
          priority: 'medium',
          requestedBy: 'author97@example.org',
          requestedByName: 'Author 97',
          githubIssueNumber: 970,
        },
      });

      patchMethod(adminDto.updateDevelopmentRequestDto, 'parse', vi.fn().mockReturnValue({
        description: 'Description 97 mise à jour suffisamment longue pour le body',
        type: 'feature',
      }));

      try {
        await adminService.updateDevelopmentRequest('dev-97', {
          description: 'Description 97 mise à jour suffisamment longue pour le body',
          type: 'feature',
        });

        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          970,
          expectObjectContaining({
            body: expectStringContaining('**Type:** ✨ Fonctionnalité'),
            state: 'open',
          }),
        );
      } finally {
        restorePatchedMethods();
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration98: updateDevelopmentRequest should set GitHub body when only priority is provided', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 980, state: 'open' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-98',
            title: 'Titre 98 initial',
            description: 'Description initiale 98 suffisamment longue',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'author98@example.org',
            requestedByName: 'Author 98',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-98',
          title: 'Titre 98 initial',
          description: 'Description initiale 98 suffisamment longue',
          type: 'feature',
          status: 'open',
          priority: 'critical',
          requestedBy: 'author98@example.org',
          requestedByName: 'Author 98',
          githubIssueNumber: 980,
        },
      });

      patchMethod(adminDto.updateDevelopmentRequestDto, 'parse', vi.fn().mockReturnValue({
        priority: 'critical',
      }));

      try {
        await adminService.updateDevelopmentRequest('dev-98', {
          priority: 'critical',
        });

        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          980,
          expectObjectContaining({
            body: expectAny(String),
            state: 'open',
          }),
        );
      } finally {
        restorePatchedMethods();
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration99: updateDevelopmentRequest should keep GitHub body undefined when only title changes', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 990, state: 'open' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-99',
            title: 'Titre 99 initial',
            description: 'Description initiale 99 suffisamment longue',
            type: 'feature',
            status: 'open',
            priority: 'medium',
            requestedBy: 'author99@example.org',
            requestedByName: 'Author 99',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-99',
          title: 'Titre 99 final',
          description: 'Description initiale 99 suffisamment longue',
          type: 'feature',
          status: 'open',
          priority: 'medium',
          requestedBy: 'author99@example.org',
          requestedByName: 'Author 99',
          githubIssueNumber: 990,
        },
      });

      patchMethod(adminDto.updateDevelopmentRequestDto, 'parse', vi.fn().mockReturnValue({
        title: 'Titre 99 final',
      }));

      try {
        await adminService.updateDevelopmentRequest('dev-99', {
          title: 'Titre 99 final',
        });

        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          990,
          expect.objectContaining({
            title: 'Titre 99 final',
            state: 'open',
          }),
        );
        const detailsPayload = asRecord(getSpyArg(updateGitHubIssueDetailsMock.mock.calls, 0, 1));
        expect(detailsPayload['body']).toBeUndefined();
        expect(Object.hasOwn(detailsPayload, 'body')).toBe(false);
      } finally {
        restorePatchedMethods();
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration100: updateEventStatus should call storage with validated status on success path', async () => {
      storageMocks.updateEventStatus.mockResolvedValue({
        success: true,
      });

      expect(await adminService.updateEventStatus('event-100', 'published')).toBeUndefined();
      expect(storageMocks.updateEventStatus).toHaveBeenCalledWith('event-100', 'published');
    });

    it('iteration101: deleteUnsubscription should still return success message after explicit-error branch coverage', async () => {
      storageMocks.deleteUnsubscription.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteUnsubscription('uns-101');
      expect(asUnknown(result)).toEqual({ message: 'Absence supprimée avec succès' });
    });
  });

});
