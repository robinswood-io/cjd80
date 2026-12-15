import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { asRecord, expectRejection, getSpyArg, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import {
  asUnknown,
  createAdminServiceHarness,
  resetGitHubMocks,
  type AdminEmailNotificationMock,
  type AdminEmailServiceMock,
  type AdminGitHubMocks,
  type AdminServiceMockFn,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 5 - Iterations 9 & 46-61)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;
  let emailServiceMock: AdminEmailServiceMock;
  let emailNotificationMock: AdminEmailNotificationMock;
  let checkDatabaseHealthMock: AdminServiceMockFn;
  let githubMocks: AdminGitHubMocks;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
    emailServiceMock = harness.emailServiceMock;
    emailNotificationMock = harness.emailNotificationMock;
    checkDatabaseHealthMock = harness.checkDatabaseHealthMock;
    githubMocks = harness.githubMocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('Iteration Batch 9 - Branch fallback coverage', () => {
    it('getDatabaseHealth should return checker payload on success', async () => {
      checkDatabaseHealthMock.mockResolvedValue({
        status: 'ok',
        checks: { database: true },
      });

      const result = await adminService.getDatabaseHealth();
      expect(asUnknown(result)).toEqual({
        status: 'ok',
        checks: { database: true },
      });
    });

    it('getEventUnsubscriptions should return data on success path', async () => {
      storageMocks.getEventUnsubscriptions.mockResolvedValue({
        success: true,
        data: [{ id: 'abs-1', email: 'member@example.org' }],
      });

      const result = await adminService.getEventUnsubscriptions('event-success');
      expect(asUnknown(result)).toEqual([{ id: 'abs-1', email: 'member@example.org' }]);
    });

    it('deleteUnsubscription should return success message on success path', async () => {
      storageMocks.deleteUnsubscription.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteUnsubscription('uns-success');
      expect(asUnknown(result)).toEqual({ message: 'Absence supprimée avec succès' });
    });

    it('updateUnsubscription should return updated entity on success path', async () => {
      storageMocks.updateUnsubscription.mockResolvedValue({
        success: true,
        data: { id: 'uns-ok', name: 'Alice', email: 'alice@example.org' },
      });

      const result = await adminService.updateUnsubscription('uns-ok', {
        name: 'Alice',
        email: 'alice@example.org',
      });

      expect(asUnknown(result)).toEqual({ id: 'uns-ok', name: 'Alice', email: 'alice@example.org' });
    });

    it('getDevelopmentRequests should fallback to Unknown error when storage returns no error object', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getDevelopmentRequests(), 'Unknown error');
    });

    it('getAdminStats should fallback to Unknown error when storage returns no error object', async () => {
      storageMocks.getAdminStats.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getAdminStats(), 'Unknown error');
    });

    it('bulkCreateInscriptions should fallback to Unknown error for failed row without error payload', async () => {
      storageMocks.createInscription.mockResolvedValue({
        success: false,
      });

      const result = await adminService.bulkCreateInscriptions('event-unknown', [
        { name: 'Bob', email: 'bob@example.org' },
      ]);

      expect(result.success).toBe(false);
      expect(result.errorMessages[0]).toContain('Unknown error');
    });
  });

  describe('Final block iterations 46-51', () => {
    describe('iteration46 - ideas/events fallback branches', () => {
      it('iteration46: getAllIdeas should propagate storage error message when error payload exists', async () => {
        storageMocks.getAllIdeas.mockResolvedValue({
          success: false,
          error: new Error('ideas list failed'),
        });

        await expectRejection(adminService.getAllIdeas(), 'ideas list failed');
      });

      it('iteration46: getAllEvents should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.getAllEvents.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.getAllEvents(), 'Unknown error');
      });

      it('iteration46: updateEvent should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.updateEvent.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateEvent('event-fallback', {
            title: 'Event valide',
            description: 'Description valide',
            date: new Date().toISOString(),
            location: 'Amiens',
            maxParticipants: 30,
            isActive: true,
          }), 'Unknown error');
      });

      it('iteration46: updateEventStatus should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.updateEventStatus.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.updateEventStatus('event-fallback', 'published'), 'Unknown error',);
      });

      it('iteration46: getEventInscriptions should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.getEventInscriptions.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.getEventInscriptions('event-fallback'), 'Unknown error');
      });

      it('iteration46: getFeatureConfig should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.getFeatureConfig.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.getFeatureConfig(), 'Unknown error');
      });
    });

    describe('iteration47 - CRUD fallback branches', () => {
      it('iteration47: createInscription should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.createInscription.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.createInscription({
            eventId: '550e8400-e29b-41d4-a716-446655440000',
            name: 'Alice Martin',
            email: 'alice@example.org',
          }), 'Unknown error');
      });

      it('iteration47: deleteInscription should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.deleteInscription.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.deleteInscription('ins-fallback'), 'Unknown error');
      });

      it('iteration47: deleteVote should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.deleteVote.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.deleteVote('vote-fallback'), 'Unknown error');
      });

      it('iteration47: getAllAdministrators should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.getAllAdmins.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.getAllAdministrators(), 'Unknown error');
      });

      it('iteration47: getPendingAdministrators should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.getPendingAdmins.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.getPendingAdministrators(), 'Unknown error');
      });
    });

    describe('iteration48 - admin management error payload branches', () => {
      it('iteration48: createAdministrator should throw storage error when valid role reaches createUser', async () => {
        storageMocks.createUser.mockResolvedValue({
          success: false,
          error: new Error('create user failed'),
        });

        await expectRejection(
          adminService.createAdministrator(
            {
              email: 'role-valid@example.org',
              firstName: 'Role',
              lastName: 'Valid',
              role: 'ideas_manager',
            },
            'creator@example.org',
          ), 'create user failed');
      });

      it('iteration48: updateAdministratorRole should throw storage error with valid role input', async () => {
        storageMocks.updateAdminRole.mockResolvedValue({
          success: false,
          error: new Error('role update failed'),
        });

        await expectRejection(
          adminService.updateAdministratorRole(
            'admin-role@example.org',
            'ideas_manager',
            'other-admin@example.org',
          ), 'role update failed');
      });

      it('iteration48: updateAdministratorStatus should throw storage error with valid status input', async () => {
        storageMocks.updateAdminStatus.mockResolvedValue({
          success: false,
          error: new Error('status update failed'),
        });

        await expectRejection(
          adminService.updateAdministratorStatus(
            'admin-status@example.org',
            true,
            'other-admin@example.org',
          ), 'status update failed');
      });

      it('iteration48: updateAdministratorInfo should throw storage error with valid payload', async () => {
        storageMocks.updateAdminInfo.mockResolvedValue({
          success: false,
          error: new Error('info update failed'),
        });

        await expectRejection(
          adminService.updateAdministratorInfo(
            'admin-info@example.org',
            {
              firstName: 'Updated',
              lastName: 'Admin',
              notificationEmail: 'notify@example.org',
            },
            'other-admin@example.org',
          ), 'info update failed');
      });

      it('iteration48: deleteAdministrator should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.deleteAdmin.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.deleteAdministrator('to-delete@example.org', 'other-admin@example.org'), 'Unknown error');
      });

      it('iteration48: approveAdministrator should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.approveAdmin.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.approveAdministrator('pending@example.org', 'ideas_reader'), 'Unknown error');
      });

      it('iteration48: rejectAdministrator should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.deleteAdmin.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.rejectAdministrator('pending@example.org'), 'Unknown error');
      });

      it('iteration48: getAdminStats should throw storage error message when error payload exists', async () => {
        storageMocks.getAdminStats.mockResolvedValue({
          success: false,
          error: new Error('stats unavailable'),
        });

        await expectRejection(adminService.getAdminStats(), 'stats unavailable');
      });
    });

    describe('iteration49 - development/create and bulk edge branches', () => {
      it('iteration49: updateUnsubscription should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.updateUnsubscription.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateUnsubscription('uns-fallback', {
            name: 'Alice',
            email: 'alice@example.org',
          }), 'Unknown error');
      });

      it('iteration49: bulkCreateInscriptions should use email when name is missing in invalid-entry error text', async () => {
        const result = await adminService.bulkCreateInscriptions('event-branch', [
          { email: 'no-name@example.org' },
        ]);

        expect(result.success).toBe(false);
        expect(result.errorMessages[0]).toContain('no-name@example.org');
      });

      it('iteration49: bulkCreateInscriptions should use default placeholder when both name and email are missing', async () => {
        const result = await adminService.bulkCreateInscriptions('event-branch', [{}]);

        expect(result.success).toBe(false);
        expect(result.errorMessages[0]).toContain('inscription inconnue');
      });

      it('iteration49: createDevelopmentRequest should fallback to Unknown error when storage fails without error payload', async () => {
        storageMocks.createDevelopmentRequest.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.createDevelopmentRequest(
            {
              title: 'Titre développement valide',
              description: 'Description suffisamment longue pour valider la demande.',
              type: 'feature',
              priority: 'medium',
            },
            { email: 'requester@example.org', firstName: 'Requester', lastName: 'User' },
          ), 'Unknown error');
      });

      it('iteration49: createDevelopmentRequest should fallback requestedByName to requester email when first/last names are empty', async () => {
        let capturedRequestedByName = '';
        storageMocks.createDevelopmentRequest.mockImplementation(
          async (payload: unknown) => {
            const typed = asRecord(payload);
            capturedRequestedByName = typeof typed['requestedByName'] === 'string' ? typed['requestedByName'] : '';
            return {
              success: true,
              data: {
                id: 'dev-name-fallback',
                title: 'Titre développement valide',
                description: 'Description suffisamment longue pour valider la demande.',
                type: 'feature',
                priority: 'medium',
                requestedBy: 'requester@example.org',
                requestedByName: capturedRequestedByName,
                status: typeof typed['status'] === 'string' ? typed['status'] : 'open',
              },
            };
          },
        );

        const result = await adminService.createDevelopmentRequest(
          {
            title: 'Titre développement valide',
            description: 'Description suffisamment longue pour valider la demande.',
            type: 'feature',
            priority: 'medium',
          },
          { email: 'requester@example.org', firstName: '', lastName: '' },
        );

        expect(capturedRequestedByName).toBe('requester@example.org');
        expect(result.requestedByName).toBe('requester@example.org');
      });
    });

    describe('iteration50 - updateDevelopmentRequest sync branches', () => {
      it('iteration50: updateDevelopmentRequest should fallback to Unknown error when list retrieval fails without error payload', async () => {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateDevelopmentRequest('dev-missing-list', { title: 'Titre modifié' }), 'Unknown error');
      });

      it('iteration50: updateDevelopmentRequest should fallback to Unknown error when update fails without error payload', async () => {
        storageMocks.getDevelopmentRequests.mockResolvedValue({
          success: true,
          data: [
            {
              id: 'dev-upd-fallback',
              title: 'Titre initial',
              description: 'Description initiale suffisamment longue.',
              type: 'feature',
              status: 'in_progress',
              priority: 'medium',
              requestedBy: 'user@example.org',
              requestedByName: 'User Name',
            },
          ],
        });
        storageMocks.updateDevelopmentRequest.mockResolvedValue({
          success: false,
        });

        await expectRejection(
          adminService.updateDevelopmentRequest('dev-upd-fallback', { title: 'Titre modifié' }), 'Unknown error');
      });

      it('iteration50: updateDevelopmentRequest should skip GitHub sync when issue exists but no sync-triggering field is provided', async () => {
        const updateGitHubIssueDetailsMock = vi.fn();
        githubMocks.updateGitHubIssueDetails = updateGitHubIssueDetailsMock;

        try {
          storageMocks.getDevelopmentRequests.mockResolvedValue({
            success: true,
            data: [
              {
                id: 'dev-no-sync',
                title: 'Titre initial',
                description: 'Description initiale suffisamment longue.',
                type: 'feature',
                status: 'in_progress',
                priority: 'medium',
                requestedBy: 'user@example.org',
                requestedByName: 'User Name',
              },
            ],
          });
          storageMocks.updateDevelopmentRequest.mockResolvedValue({
            success: true,
            data: {
              id: 'dev-no-sync',
              title: 'Titre initial',
              description: 'Description initiale suffisamment longue.',
              type: 'feature',
              status: 'in_progress',
              priority: 'medium',
              requestedBy: 'user@example.org',
              requestedByName: 'User Name',
              githubIssueNumber: 777,
            },
          });

          const result = await adminService.updateDevelopmentRequest('dev-no-sync', {});

          expect(updateGitHubIssueDetailsMock).not.toHaveBeenCalled();
          expect(result.id).toBe('dev-no-sync');
        } finally {
          resetGitHubMocks(githubMocks);
        }
      });
    });

    describe('iteration51 - email-testing fallback branches', () => {
      it('iteration51: testEmailConfiguration should fallback to Unknown error when provider fails without error payload', async () => {
        emailNotificationMock.testEmailConfiguration.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.testEmailConfiguration(), 'Unknown error');
      });

      it('iteration51: testEmailConfiguration should use generic fallback message when provider error message is empty', async () => {
        emailNotificationMock.testEmailConfiguration.mockResolvedValue({
          success: false,
          error: new Error(''),
        });

        await expectRejection(adminService.testEmailConfiguration(), 'Erreur lors du test email');
      });

      it('iteration51: testEmailSimple should use SMTP fromEmail directly and succeed', async () => {
        storageMocks.getEmailConfig.mockResolvedValue({
          success: true,
          data: {
            fromEmail: 'smtp-owner@example.org',
            host: '',
          },
        });
        emailServiceMock.sendEmail.mockResolvedValue({
          success: true,
        });

        const result = await adminService.testEmailSimple();

        expect(storageMocks.getAllAdmins).not.toHaveBeenCalled();
        expect(emailServiceMock.sendEmail).toHaveBeenCalledWith(
          expect.objectContaining({
            to: ['smtp-owner@example.org'],
          }),
        );
        expect(result.success).toBe(true);
        expect(result.message).toContain('Email envoyé à smtp-owner@example.org');
      });

      it('iteration51: testEmailSimple should fail when no fromEmail and admins lookup is unsuccessful', async () => {
        storageMocks.getEmailConfig.mockResolvedValue({
          success: true,
          data: {
            fromEmail: '',
            host: 'smtp.example.org',
          },
        });
        storageMocks.getAllAdmins.mockResolvedValue({
          success: false,
        });

        await expectRejection(adminService.testEmailSimple(), BadRequestException);
      });

      it('iteration51: testEmailSimple should return failure message when email send fails without error payload', async () => {
        storageMocks.getEmailConfig.mockResolvedValue({
          success: true,
          data: {
            fromEmail: 'smtp-owner@example.org',
            host: 'smtp.example.org',
          },
        });
        emailServiceMock.sendEmail.mockResolvedValue({
          success: false,
        });

        const result = await adminService.testEmailSimple();

        expect(result.success).toBe(false);
        expect(result.message).toBe("Erreur lors de l'envoi");
      });
    });
  });

  describe('New cycle iterations 52-61', () => {
    it('iteration52: syncDevelopmentRequestFromGitHub should fallback to Unknown error when request listing fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.syncDevelopmentRequestFromGitHub({
          issueNumber: 501,
          issueUrl: 'https://github.com/org/repo/issues/501',
          state: 'open',
          labels: ['feature'],
        }), 'Unknown error');
    });

    it('iteration53: syncDevelopmentRequestFromGitHub should fallback to Unknown error when update fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-53', githubIssueNumber: 53, title: 'Titre actuel', status: 'open' }],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.syncDevelopmentRequestFromGitHub({
          issueNumber: 53,
          issueUrl: 'https://github.com/org/repo/issues/53',
          state: 'closed',
          labels: ['status-done'],
          title: 'Titre mis à jour',
        }), 'Unknown error');
    });

    it('iteration54: syncDevelopmentRequestFromGitHub should not patch title when incoming title matches existing one', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-54', githubIssueNumber: 54, title: 'Titre identique', status: 'open' }],
      });
      storageMocks.updateDevelopmentRequest.mockResolvedValue({
        success: true,
        data: { id: 'dev-54', status: 'in_progress', title: 'Titre identique' },
      });

      await adminService.syncDevelopmentRequestFromGitHub({
        issueNumber: 54,
        issueUrl: 'https://github.com/org/repo/issues/54',
        state: 'open',
        labels: ['status-in_progress'],
        title: 'Titre identique',
      });

      const updatePayload = asRecord(getSpyArg(storageMocks.updateDevelopmentRequest.mock.calls, storageMocks.updateDevelopmentRequest.mock.calls.length - 1, 1));
      expect(updatePayload).toBeDefined();
      expect(updatePayload).not.toHaveProperty('title');
    });

    it('iteration55: deleteDevelopmentRequest should fallback to Unknown error when deletion fails without error payload', async () => {
      storageMocks.getDevelopmentRequests.mockResolvedValue({
        success: true,
        data: [{ id: 'dev-55', title: 'Demande', status: 'open' }],
      });
      storageMocks.deleteDevelopmentRequest.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.deleteDevelopmentRequest('dev-55'), 'Unknown error');
    });

    it('iteration56: testEmailSimple should throw when fromEmail is empty and admins payload is undefined despite success=true', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: true,
        data: {
          fromEmail: '',
          host: 'smtp.example.org',
        },
      });
      storageMocks.getAllAdmins.mockResolvedValue({
        success: true,
      });

      await expectRejection(adminService.testEmailSimple(), BadRequestException);
    });

    it('iteration57: testEmailSimple should fallback to first active admin when no real-domain email exists', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: true,
        data: {
          fromEmail: '',
          host: 'smtp.example.org',
        },
      });
      storageMocks.getAllAdmins.mockResolvedValue({
        success: true,
        data: [
          { email: 'setup@admin.cjd', isActive: true, status: 'active' },
          { email: 'team@admin.cjd', isActive: true, status: 'active' },
        ],
      });
      emailServiceMock.sendEmail.mockResolvedValue({
        success: true,
      });

      const result = await adminService.testEmailSimple();

      expect(emailServiceMock.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: ['setup@admin.cjd'] }),
      );
      expect(result.success).toBe(true);
      expect(result.message).toContain('setup@admin.cjd');
    });

    it('iteration58: getFeatureConfig should throw storage error message when error payload exists', async () => {
      storageMocks.getFeatureConfig.mockResolvedValue({
        success: false,
        error: new Error('feature read hard-fail'),
      });

      await expectRejection(adminService.getFeatureConfig(), 'feature read hard-fail');
    });

    it('iteration59: getFeatureConfig should fallback to Unknown error when error payload is missing', async () => {
      storageMocks.getFeatureConfig.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getFeatureConfig(), 'Unknown error');
    });

    it('iteration60: updateFeatureConfig should throw storage error message when error payload exists', async () => {
      storageMocks.updateFeatureConfig.mockResolvedValue({
        success: false,
        error: new Error('feature write hard-fail'),
      });

      await expectRejection(
        adminService.updateFeatureConfig('new_ideas_enabled', true, 'admin60@example.org'), 'feature write hard-fail');
    });

    it('iteration61: updateFeatureConfig should fallback to Unknown error when error payload is missing', async () => {
      storageMocks.updateFeatureConfig.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateFeatureConfig('new_ideas_enabled', true, 'admin61@example.org'), 'Unknown error');
    });
  });

});
