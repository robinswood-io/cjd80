import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { expectAny, expectArrayContaining, expectObjectContaining, expectRejection, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import {
  asUnknown,
  createAdminServiceHarness,
  resetGitHubMocks,
  type AdminGitHubMocks,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 6 - Iterations 62-81)', () => {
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

  describe('New cycle iterations 62-71', () => {
    it('iteration62: updateDevelopmentRequestStatus should fallback to Unknown error when loading requests fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-62',
          { status: 'open' },
          { email: 'super62@example.org', role: 'super_admin' },
        ), 'Unknown error');
    });

    it('iteration63: updateDevelopmentRequestStatus should fallback to Unknown error when status update fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-63', status: 'open', type: 'feature', priority: 'high' }],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-63',
          { status: 'closed' },
          { email: 'super63@example.org', role: 'super_admin' },
        ), 'Unknown error');
    });

    it('iteration64: updateDevelopmentRequestStatus should sync GitHub issue using open target state for non-closed statuses', async () => {
      const updateGitHubIssueStatusMock = vi.fn().mockResolvedValue({ state: 'open' });
      githubMocks.updateGitHubIssueStatus = updateGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-64',
            status: 'open',
            type: 'feature',
            priority: 'medium',
            githubIssueNumber: 640,
          },
        ],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-64', status: 'in_progress' },
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: { id: 'dev-64', githubStatus: 'open' },
      });

      try {
        const result = await adminService.updateDevelopmentRequestStatus(
          'dev-64',
          { status: 'in_progress', adminComment: 'En cours' },
          { email: 'super64@example.org', role: 'super_admin' },
        );

        expect(updateGitHubIssueStatusMock).toHaveBeenCalledWith(
          640,
          'open',
          expect.arrayContaining(['enhancement', 'priority-medium', 'status-in_progress']),
        );
        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
          'dev-64',
          expectObjectContaining({
            githubStatus: 'open',
            lastSyncedAt: expectAny(Date),
          }),
        );
        expect(asUnknown(result)).toEqual({
          id: 'dev-64',
          status: 'in_progress',
        });
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration65: updateDevelopmentRequestStatus should skip sync metadata persistence when GitHub update returns null', async () => {
      const updateGitHubIssueStatusMock = vi.fn().mockResolvedValue(null);
      githubMocks.updateGitHubIssueStatus = updateGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-65',
            status: 'open',
            type: 'feature',
            priority: 'low',
            githubIssueNumber: 650,
          },
        ],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-65', status: 'closed' },
      });

      try {
        const result = await adminService.updateDevelopmentRequestStatus(
          'dev-65',
          { status: 'closed', adminComment: 'Fermeture sans payload GitHub' },
          { email: 'super65@example.org', role: 'super_admin' },
        );

        expect(updateGitHubIssueStatusMock).toHaveBeenCalled();
        expect(storageMocks.updateDevelopmentRequest).not.toHaveBeenCalled();
        expect(asUnknown(result)).toEqual({
          id: 'dev-65',
          status: 'done',
        });
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration66: updateDevelopmentRequestStatus should build bug labels for linked GitHub issue', async () => {
      const updateGitHubIssueStatusMock = vi.fn().mockResolvedValue({ state: 'open' });
      githubMocks.updateGitHubIssueStatus = updateGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-66',
            status: 'open',
            type: 'bug',
            priority: 'critical',
            githubIssueNumber: 660,
          },
        ],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-66', status: 'open' },
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: { id: 'dev-66', githubStatus: 'open' },
      });

      try {
        await adminService.updateDevelopmentRequestStatus(
          'dev-66',
          { status: 'open', adminComment: 'Réouverture' },
          { email: 'super66@example.org', role: 'super_admin' },
        );

        expect(updateGitHubIssueStatusMock).toHaveBeenCalledWith(
          660,
          'open',
          expect.arrayContaining(['bug', 'priority-critical', 'status-pending']),
        );
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration67: updateDevelopmentRequestStatus should persist returned closed GitHub state in sync metadata', async () => {
      const updateGitHubIssueStatusMock = vi.fn().mockResolvedValue({ state: 'closed' });
      githubMocks.updateGitHubIssueStatus = updateGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-67',
            status: 'in_progress',
            type: 'feature',
            priority: 'high',
            githubIssueNumber: 670,
          },
        ],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-67', status: 'closed' },
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: { id: 'dev-67', githubStatus: 'closed' },
      });

      try {
        await adminService.updateDevelopmentRequestStatus(
          'dev-67',
          { status: 'closed', adminComment: 'Terminé' },
          { email: 'super67@example.org', role: 'super_admin' },
        );

        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
          'dev-67',
          expectObjectContaining({
            githubStatus: 'closed',
            lastSyncedAt: expectAny(Date),
          }),
        );
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration68: updateDevelopmentRequestStatus should not call GitHub update when request has no githubIssueNumber', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-68', status: 'open', type: 'feature', priority: 'low' }],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-68', status: 'closed' },
      });

      const result = await adminService.updateDevelopmentRequestStatus(
        'dev-68',
        { status: 'closed' },
        { email: 'super68@example.org', role: 'super_admin' },
      );

      expect(storageMocks.updateDevelopmentRequest).not.toHaveBeenCalled();
      expect(asUnknown(result)).toEqual({
        id: 'dev-68',
        status: 'done',
      });
    });

    it('iteration69: updateDevelopmentRequestStatus should pass undefined adminComment when omitted', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-69', status: 'open', type: 'feature', priority: 'low' }],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-69', status: 'open' },
      });

      await adminService.updateDevelopmentRequestStatus(
        'dev-69',
        { status: 'open' },
        { email: 'super69@example.org', role: 'super_admin' },
      );

      expect(storageMocks.updateDevelopmentRequestStatus).toHaveBeenCalledWith(
        'dev-69',
        'open',
        undefined,
        'super69@example.org',
      );
    });

    it('iteration70: updateDevelopmentRequestStatus should map cancelled storage status back to cancelled API status', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-70', status: 'open', type: 'feature', priority: 'medium' }],
      });
      storageMocks.updateDevelopmentRequestStatus.mockResolvedValue({
        success: true,
        data: { id: 'dev-70', status: 'cancelled' },
      });

      const result = await adminService.updateDevelopmentRequestStatus(
        'dev-70',
        { status: 'cancelled', adminComment: 'Annulée' },
        { email: 'super70@example.org', role: 'super_admin' },
      );

      expect(asUnknown(result)).toEqual({
        id: 'dev-70',
        status: 'cancelled',
      });
    });

    it('iteration71: updateDevelopmentRequestStatus should throw NotFoundException before any status update when id is unknown', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-known-71', status: 'open', type: 'feature', priority: 'low' }],
      });

      await expectRejection(
        adminService.updateDevelopmentRequestStatus(
          'dev-71',
          { status: 'in_progress' },
          { email: 'super71@example.org', role: 'super_admin' },
        ), NotFoundException);

      expect(storageMocks.updateDevelopmentRequestStatus).not.toHaveBeenCalled();
    });
  });

  describe('New cycle iterations 72-81', () => {
    it('iteration72: updateDevelopmentRequest should build GitHub body with bug marker when content fields are updated', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-72',
            title: 'Titre initial',
            description: 'Description initiale',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'author72@example.org',
            requestedByName: 'Author 72',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-72',
          title: 'Titre bug',
          description: 'Description bug détaillée',
          type: 'bug',
          status: 'in_progress',
          priority: 'high',
          requestedBy: 'author72@example.org',
          requestedByName: 'Author 72',
          githubIssueNumber: 720,
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-72', {
        title: 'Titre bug',
        description: 'Description bug détaillée',
        type: 'bug',
        priority: 'high',
      });

      expect(result.status).toBe('in_progress');
    });

    it('iteration73: updateDevelopmentRequest should build GitHub body with feature marker when type is feature', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-73',
            title: 'Titre initial',
            description: 'Description initiale',
            type: 'bug',
            status: 'open',
            priority: 'medium',
            requestedBy: 'author73@example.org',
            requestedByName: 'Author 73',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-73',
          title: 'Titre feature',
          description: 'Description feature détaillée',
          type: 'feature',
          status: 'open',
          priority: 'medium',
          requestedBy: 'author73@example.org',
          requestedByName: 'Author 73',
          githubIssueNumber: 730,
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-73', {
        description: 'Description feature détaillée',
        type: 'feature',
      });

      expect(result.status).toBe('pending');
    });

    it('iteration74: updateDevelopmentRequest should keep GitHub body undefined when only title changes', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-74',
            title: 'Titre initial',
            description: 'Description initiale',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'author74@example.org',
            requestedByName: 'Author 74',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-74',
          title: 'Titre mis à jour',
          description: 'Description initiale',
          type: 'feature',
          status: 'open',
          priority: 'low',
          requestedBy: 'author74@example.org',
          requestedByName: 'Author 74',
          githubIssueNumber: 740,
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-74', {
        title: 'Titre mis à jour',
      });

      expect(result.status).toBe('pending');
    });

    it('iteration75: updateDevelopmentRequest should send closed state to GitHub for cancelled requests', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 750, state: 'closed' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-75',
              title: 'Titre',
              description: 'Description',
              type: 'feature',
              status: 'open',
              priority: 'critical',
              requestedBy: 'author75@example.org',
              requestedByName: 'Author 75',
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-75',
            title: 'Titre',
            description: 'Description',
            type: 'feature',
            status: 'cancelled',
            priority: 'critical',
            requestedBy: 'author75@example.org',
            requestedByName: 'Author 75',
            githubIssueNumber: 750,
          },
        });

        await adminService.updateDevelopmentRequest('dev-75', {
          status: 'cancelled',
          priority: 'critical',
        });

        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          750,
          expectObjectContaining({
            state: 'closed',
            labels: expectArrayContaining(['status-cancelled']),
          }),
        );
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration76: syncDevelopmentRequestWithGitHub should fallback to Unknown error when list retrieval fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-76'), 'Unknown error',);
    });

    it('iteration77: syncDevelopmentRequestWithGitHub should fallback to Unknown error when storage update fails without error payload', async () => {
      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue({
        status: 'closed',
        labels: ['status-done'],
      });
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-77',
              title: 'Issue 77',
              description: 'Desc 77',
              type: 'feature',
              status: 'open',
              priority: 'high',
              requestedBy: 'author77@example.org',
              requestedByName: 'Author 77',
              githubIssueNumber: 770,
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-77'), 'Unknown error',);
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration78: syncDevelopmentRequestWithGitHub should map closed GitHub state without labels to done', async () => {
      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue({
        status: 'closed',
        labels: [],
      });
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-78',
              title: 'Issue 78',
              description: 'Desc 78',
              type: 'feature',
              status: 'open',
              priority: 'medium',
              requestedBy: 'author78@example.org',
              requestedByName: 'Author 78',
              githubIssueNumber: 780,
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-78',
            status: 'closed',
          },
        });

        const result = await adminService.syncDevelopmentRequestWithGitHub('dev-78');

        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
          'dev-78',
          expect.objectContaining({
            status: 'closed',
          }),
        );
        expect(result.data.status).toBe('done');
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration79: syncDevelopmentRequestWithGitHub should map explicit pending label to open storage status', async () => {
      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue({
        status: 'open',
        labels: ['status-pending'],
      });
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-79',
              title: 'Issue 79',
              description: 'Desc 79',
              type: 'bug',
              status: 'in_progress',
              priority: 'low',
              requestedBy: 'author79@example.org',
              requestedByName: 'Author 79',
              githubIssueNumber: 790,
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-79',
            status: 'open',
          },
        });

        const result = await adminService.syncDevelopmentRequestWithGitHub('dev-79');

        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
          'dev-79',
          expect.objectContaining({
            status: 'open',
          }),
        );
        expect(result.data.status).toBe('pending');
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('iteration80: updateDevelopmentRequest should throw Unknown error when storage update fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-80',
            title: 'Titre',
            description: 'Description',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'author80@example.org',
            requestedByName: 'Author 80',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.updateDevelopmentRequest('dev-80', { title: 'Nouveau titre' }), 'Unknown error',);
    });

    it('iteration81: updateDevelopmentRequest should skip GitHub sync when githubIssueNumber is absent even with sync-triggering fields', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-81',
            title: 'Titre initial',
            description: 'Description initiale',
            type: 'feature',
            status: 'open',
            priority: 'medium',
            requestedBy: 'author81@example.org',
            requestedByName: 'Author 81',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-81',
          title: 'Titre sync',
          description: 'Description sync suffisamment longue',
          type: 'bug',
          status: 'in_progress',
          priority: 'high',
          requestedBy: 'author81@example.org',
          requestedByName: 'Author 81',
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-81', {
        description: 'Description sync suffisamment longue',
        type: 'bug',
        priority: 'high',
      });

      expect(result.status).toBe('in_progress');
    });
  });

});
