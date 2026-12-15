import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { asRecord, expectAny, expectObjectContaining, expectRejection, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import {
  asUnknown,
  createAdminServiceHarness,
  resetGitHubMocks,
  type AdminGitHubMocks,
  type AdminLoggerMock,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 2 - Development Requests, Creation & Security)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;
  let githubMocks: AdminGitHubMocks;
  let loggerMock: AdminLoggerMock;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
    githubMocks = harness.githubMocks;
    loggerMock = harness.loggerMock;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('Development requests mapping and filtering', () => {
    it('getDevelopmentRequests should map api filter and return API statuses', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'd1',
            title: 'Fix',
            description: 'Bug',
            type: 'bug',
            status: 'in_progress',
            priority: 'high',
            requestedBy: 'a@a.com',
            requestedByName: 'A',
          },
        ],
      });

      const result = await adminService.getDevelopmentRequests({ type: 'bug', status: 'open' });

      expect(storageMocks.getDevelopmentRequests).toHaveBeenCalledWith({
        type: 'bug',
        status: 'open',
      });
      expect(result[0]?.status).toBe('in_progress');
    });

    it('updateDevelopmentRequest should throw NotFoundException when request is unknown', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [],
      });

      await expectRejection(
        adminService.updateDevelopmentRequest('missing', { title: 'new title' }), NotFoundException);
    });

    it('getDevelopmentRequests should throw BadRequestException on storage failure', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
        error: new Error('list failed'),
      });

      await expectRejection(adminService.getDevelopmentRequests(), BadRequestException);
    });

    it('updateDevelopmentRequest should throw BadRequestException when list retrieval fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
        error: new Error('cannot list requests'),
      });

      await expectRejection(
        adminService.updateDevelopmentRequest('dev-1', { title: 'Titre modifié' }), BadRequestException);
    });

    it('updateDevelopmentRequest should throw BadRequestException when update fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-1',
            title: 'Ancien titre',
            description: 'Ancienne description',
            type: 'feature',
            status: 'in_progress',
            priority: 'medium',
            requestedBy: 'user@example.com',
            requestedByName: 'User Name',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: false,
        error: new Error('update failed'),
      });

      await expectRejection(
        adminService.updateDevelopmentRequest('dev-1', { title: 'Nouveau titre' }), BadRequestException);
    });

    it('updateDevelopmentRequest should pass undefined status when not provided', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-2',
            title: 'Titre',
            description: 'Description',
            type: 'feature',
            status: 'in_progress',
            priority: 'low',
            requestedBy: 'user@example.com',
            requestedByName: 'User Name',
          },
        ],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: {
          id: 'dev-2',
          title: 'Titre mis à jour',
          description: 'Description',
          type: 'feature',
          status: 'in_progress',
          priority: 'low',
          requestedBy: 'user@example.com',
          requestedByName: 'User Name',
        },
      });

      const result = await adminService.updateDevelopmentRequest('dev-2', {
        title: 'Titre mis à jour',
      });

      expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith('dev-2', {
        title: 'Titre mis à jour',
        status: undefined,
      });
      expect(result.status).toBe('in_progress');
    });

    it('updateDevelopmentRequest should sync linked GitHub issue when sync-triggering fields are provided', async () => {
      const updateGitHubIssueDetailsMock = vi.fn().mockResolvedValue({ number: 314, state: 'open' });
      githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-sync-update-1',
              title: 'Titre initial',
              description: 'Description initiale',
              type: 'feature',
              status: 'in_progress',
              priority: 'medium',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-sync-update-1',
            title: 'Titre synchronisé',
            description: 'Description suffisamment longue pour synchronisation.',
            type: 'bug',
            status: 'in_progress',
            priority: 'high',
            requestedBy: 'user@example.com',
            requestedByName: 'User Name',
            githubIssueNumber: 314,
          },
        });

        const result = await adminService.updateDevelopmentRequest('dev-sync-update-1', {
          title: 'Titre synchronisé',
          description: 'Description suffisamment longue pour synchronisation.',
          type: 'bug',
          status: 'open',
          priority: 'high',
        });

        expect(updateGitHubIssueDetailsMock).toHaveBeenCalledWith(
          314,
          expect.objectContaining({
            title: 'Titre synchronisé',
            state: 'open',
          }),
        );
        expect(result.status).toBe('in_progress');
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('updateDevelopmentRequest should throw BadRequestException on invalid payload (zod catch branch)', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [
          {
            id: 'dev-zod-update-1',
            title: 'Titre',
            description: 'Description',
            type: 'feature',
            status: 'open',
            priority: 'low',
            requestedBy: 'user@example.com',
            requestedByName: 'User Name',
          },
        ],
      });

      await expectRejection(
        adminService.updateDevelopmentRequest('dev-zod-update-1', { status: 'invalid-status' }), BadRequestException);

      expect(storageMocks.updateDevelopmentRequest).not.toHaveBeenCalled();
    });

    it('syncDevelopmentRequestWithGitHub should throw BadRequestException when list retrieval fails', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
        error: new Error('sync list failed'),
      });

      await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-1'), BadRequestException,);
    });

    it('syncDevelopmentRequestWithGitHub should throw NotFoundException when request is missing', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [],
      });

      await expectRejection(adminService.syncDevelopmentRequestWithGitHub('missing'), NotFoundException,);
    });

    it('syncDevelopmentRequestWithGitHub should return skipped sync in non-production when githubIssueNumber is missing', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-3',
              title: 'Sans issue',
              description: 'Description',
              type: 'bug',
              status: 'open',
              priority: 'high',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
            },
          ],
        });

        const result = await adminService.syncDevelopmentRequestWithGitHub('dev-3');

        expect(result.success).toBe(true);
        expect(result.message).toContain('ignorée');
        expect(result.data.status).toBe('pending');
      } finally {
        if (previousNodeEnv === undefined) { delete process.env['NODE_ENV']; } else { process.env['NODE_ENV'] = previousNodeEnv; }
      }
    });

    it('syncDevelopmentRequestWithGitHub should return skipped sync when github status cannot be fetched in non-production', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'test';

      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue(null);
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-sync-1',
              title: 'Avec issue',
              description: 'Desc',
              type: 'feature',
              status: 'open',
              priority: 'high',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
              githubIssueNumber: 55,
            },
          ],
        });

        const result = await adminService.syncDevelopmentRequestWithGitHub('dev-sync-1');

        expect(syncGitHubIssueStatusMock).toHaveBeenCalledWith(55);
        expect(result.success).toBe(true);
        expect(result.message).toContain('configuration manquante');
        expect(result.data.status).toBe('pending');
      } finally {
        resetGitHubMocks(githubMocks);
        if (previousNodeEnv === undefined) { delete process.env['NODE_ENV']; } else { process.env['NODE_ENV'] = previousNodeEnv; }
      }
    });

    it('syncDevelopmentRequestWithGitHub should throw in production when githubIssueNumber is missing', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-4',
              title: 'Sans issue prod',
              description: 'Description',
              type: 'feature',
              status: 'open',
              priority: 'medium',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
            },
          ],
        });

        await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-4'), BadRequestException,);
      } finally {
        if (previousNodeEnv === undefined) { delete process.env['NODE_ENV']; } else { process.env['NODE_ENV'] = previousNodeEnv; }
      }
    });

    it('syncDevelopmentRequestWithGitHub should throw in production when github status cannot be fetched', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue(null);
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-sync-2',
              title: 'Avec issue prod',
              description: 'Desc',
              type: 'bug',
              status: 'open',
              priority: 'medium',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
              githubIssueNumber: 56,
            },
          ],
        });

        await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-sync-2'), BadRequestException,);
        expect(syncGitHubIssueStatusMock).toHaveBeenCalledWith(56);
      } finally {
        resetGitHubMocks(githubMocks);
        if (previousNodeEnv === undefined) { delete process.env['NODE_ENV']; } else { process.env['NODE_ENV'] = previousNodeEnv; }
      }
    });

    it('syncDevelopmentRequestWithGitHub should throw when storage update fails after github sync', async () => {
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
              id: 'dev-sync-3',
              title: 'Issue',
              description: 'Desc',
              type: 'feature',
              status: 'in_progress',
              priority: 'high',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
              githubIssueNumber: 57,
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: false,
          error: new Error('update sync failed'),
        });

        await expectRejection(adminService.syncDevelopmentRequestWithGitHub('dev-sync-3'), BadRequestException,);
      } finally {
        resetGitHubMocks(githubMocks);
      }
    });

    it('syncDevelopmentRequestWithGitHub should return success payload and log when GitHub sync succeeds', async () => {
      const syncGitHubIssueStatusMock = vi.fn().mockResolvedValue({
        status: 'open',
        labels: ['status-in_progress'],
      });
      githubMocks.syncGitHubIssueStatus = syncGitHubIssueStatusMock;
      githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);
      const loggerInfoSpy = loggerMock.info;

      try {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-sync-success-1',
              title: 'Issue sync',
              description: 'Desc',
              type: 'feature',
              status: 'open',
              priority: 'high',
              requestedBy: 'user@example.com',
              requestedByName: 'User Name',
              githubIssueNumber: 58,
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: true,
          data: {
            id: 'dev-sync-success-1',
            title: 'Issue sync',
            description: 'Desc',
            type: 'feature',
            status: 'in_progress',
            priority: 'high',
            requestedBy: 'user@example.com',
            requestedByName: 'User Name',
            githubIssueNumber: 58,
            githubStatus: 'open',
          },
        });

        const result = await adminService.syncDevelopmentRequestWithGitHub('dev-sync-success-1');

        expect(syncGitHubIssueStatusMock).toHaveBeenCalledWith(58);
        expect(storageMocks.updateDevelopmentRequest).toHaveBeenCalledWith(
          'dev-sync-success-1',
          expectObjectContaining({
            githubStatus: 'open',
            status: 'in_progress',
            lastSyncedAt: expectAny(Date),
          }),
        );
        expect(loggerInfoSpy).toHaveBeenCalledWith(
          'GitHub sync successful',
          expect.objectContaining({ requestId: 'dev-sync-success-1', issueNumber: 58 }),
        );
        expect(asUnknown(result)).toEqual({
          success: true,
          message: 'Synchronisation avec GitHub réussie',
          data: expectObjectContaining({
            id: 'dev-sync-success-1',
            status: 'in_progress',
          }),
        });
      } finally {
        loggerInfoSpy.mockRestore();
        resetGitHubMocks(githubMocks);
      }
    });
  });

  describe('Administrator Creation', () => {
    it('should create administrator entry with hashed password', async () => {
      const userData = {
        email: 'newadmin@example.com',
        firstName: 'New',
        lastName: 'Admin',
        role: 'ideas_reader',
      };

      const mockCreatedAdmin = {
        ...userData,
        isActive: false, // Pending approval
        password: 'hashed-password', // StorageService handles hashing
      };

      storageMocks.createUser.mockResolvedValue({
        success: true,
        data: mockCreatedAdmin,
      });

      const result = await adminService.createAdministrator(
        userData,
        'admin@example.com',
      );

      expect(result.success).toBe(true);
      expect(result.data.email).toBe('newadmin@example.com');
    });

    it('should handle concurrent admin creation requests', async () => {
      const mockAdmin = {
        email: 'concurrent@example.com',
        firstName: 'Concurrent',
        lastName: 'Admin',
        role: 'ideas_manager',
        isActive: true,
      };

      storageMocks.createUser
        .mockResolvedValueOnce({ success: true, data: mockAdmin })
        .mockResolvedValueOnce({ success: true, data: mockAdmin });

      const results = await Promise.all([
        adminService.createAdministrator(
          { email: 'concurrent@example.com', firstName: 'Concurrent', lastName: 'Admin', role: 'ideas_manager' },
          'admin@example.com',
        ),
        adminService.createAdministrator(
          { email: 'concurrent@example.com', firstName: 'Concurrent', lastName: 'Admin', role: 'ideas_manager' },
          'admin@example.com',
        ),
      ]);

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(true);
    });
  });

  // ===== Tests d'Intégrité et de Sécurité =====

  describe('Security & Integrity', () => {
    it('should never expose passwords in responses', async () => {
      const mockAdmins = [
        {
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'super_admin',
          isActive: true,
          password: 'super_secret_hash',
        },
      ];

      storageMocks.getAllAdmins.mockResolvedValue({
        success: true,
        data: mockAdmins,
      });

      const result = await adminService.getAllAdministrators();

      expect(asRecord(result.data[0])['password']).toBeUndefined();
      result.data.forEach((admin) => {
        expect(asRecord(admin)['password']).toBeUndefined();
      });
    });

    it('should prevent privilege escalation - non-admins cannot create admins', async () => {
      // This is enforced by the controller with Permissions guard,
      // but service should validate role is valid
      const invalidRole = 'hacker';

      await expectRejection(
        adminService.createAdministrator(
          {
            email: 'hack@example.com',
            firstName: 'Hack',
            lastName: 'Attempt',
            role: invalidRole,
          },
          'viewer@example.com',
        ), BadRequestException);
    });

    it('should enforce business rule - cannot modify own account', async () => {
      const email = 'admin@example.com';

      // Cannot change own role
      await expectRejection(
        adminService.updateAdministratorRole(email, 'moderator', email),
      );

      // Cannot deactivate self
      await expectRejection(
        adminService.updateAdministratorStatus(email, false, email),
      );

      // Cannot delete self
      await expectRejection(
        adminService.deleteAdministrator(email, email),
      );

      // Cannot modify own info
      await expectRejection(
        adminService.updateAdministratorInfo(
          email,
          { firstName: 'Updated' },
          email,
        ),
      );
    });
  });

});
