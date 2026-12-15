import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { asRecord, expectRejection, restorePatchedMethods } from '../../../test/utils/bun-test-compat';
import type { AdminService } from './admin.service';
import {
  asUnknown,
  createAdminServiceHarness,
  invokeAdminServiceMethod,
  type AdminEmailNotificationMock,
  type AdminEmailServiceMock,
  type AdminServiceMockFn,
  type AdminStorageMocks,
} from './__tests__/admin-service-test-helpers';

describe('AdminService (Part 1 - Ideas, Events, Health, Logs, Email & Feature Config)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;
  let emailServiceMock: AdminEmailServiceMock;
  let emailNotificationMock: AdminEmailNotificationMock;
  let checkDatabaseHealthMock: AdminServiceMockFn;
  let fsReadFileMock: AdminServiceMockFn;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
    emailServiceMock = harness.emailServiceMock;
    emailNotificationMock = harness.emailNotificationMock;
    checkDatabaseHealthMock = harness.checkDatabaseHealthMock;
    fsReadFileMock = harness.fsReadFileMock;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('Ideas and events', () => {
    it('getAllIdeas should compute totalPages', async () => {
      storageMocks.getAllIdeas.mockResolvedValue({
        success: true,
        data: {
          data: [{ id: 'i1' }],
          total: 21,
          page: 2,
          limit: 10,
        },
      });

      const result = await adminService.getAllIdeas(2, 10, 'approved', 'true');

      expect(storageMocks.getAllIdeas).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
        status: 'approved',
        featured: 'true',
      });
      expect(result.totalPages).toBe(3);
      expect(result.data).toHaveLength(1);
    });

    it('iteration44: getAllIdeas should throw BadRequestException with fallback Unknown error', async () => {
      storageMocks.getAllIdeas.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getAllIdeas(1, 20), 'Unknown error');
    });

    it('getAllEvents should throw on storage failure', async () => {
      storageMocks.getAllEvents.mockResolvedValue({
        success: false,
        error: new Error('events error'),
      });

      await expectRejection(adminService.getAllEvents(), BadRequestException);
    });

    it('iteration44: getAllEvents should return paginated payload on success', async () => {
      storageMocks.getAllEvents.mockResolvedValue({
        success: true,
        data: {
          data: [{ id: 'event-1' }],
          total: 15,
          page: 2,
          limit: 10,
        },
      });

      const result = await adminService.getAllEvents(2, 10);

      expect(asUnknown(result)).toEqual({
        success: true,
        data: [{ id: 'event-1' }],
        total: 15,
        page: 2,
        limit: 10,
        totalPages: 2,
      });
    });

    it('toggleIdeaFeatured should return featured value', async () => {
      storageMocks.toggleIdeaFeatured.mockResolvedValue({
        success: true,
        data: true,
      });

      const result = await adminService.toggleIdeaFeatured('idea-1');
      expect(asUnknown(result)).toEqual({ featured: true });
    });

    it('iteration44: toggleIdeaFeatured should throw fallback Unknown error when storage failure has no error payload', async () => {
      storageMocks.toggleIdeaFeatured.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.toggleIdeaFeatured('idea-1'), 'Unknown error');
    });

    it('transformIdeaToEvent should map event id', async () => {
      storageMocks.transformIdeaToEvent.mockResolvedValue({
        success: true,
        data: { id: 'event-10' },
      });

      const result = await adminService.transformIdeaToEvent('idea-1');
      expect(asUnknown(result)).toEqual({ success: true, eventId: 'event-10' });
    });

    it('iteration44: transformIdeaToEvent should throw fallback Unknown error when storage failure has no error payload', async () => {
      storageMocks.transformIdeaToEvent.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.transformIdeaToEvent('idea-1'), 'Unknown error');
    });

    it('updateEvent should throw NotFoundException when storage fails', async () => {
      storageMocks.updateEvent.mockResolvedValue({
        success: false,
        error: new Error('not found'),
      });

      await expectRejection(
        adminService.updateEvent('event-1', {
          title: 'Conférence',
          description: 'Desc',
          date: new Date().toISOString(),
          location: 'Amiens',
          maxParticipants: 20,
          isActive: true,
        }), NotFoundException);
    });

    it('iteration44: updateEvent should return success payload on valid data', async () => {
      const updatedEvent = {
        id: 'event-1',
        title: 'Conférence',
      };

      storageMocks.updateEvent.mockResolvedValue({
        success: true,
        data: updatedEvent,
      });

      const result = await adminService.updateEvent('event-1', {
        title: 'Conférence',
        description: 'Desc valide',
        date: new Date().toISOString(),
        location: 'Amiens',
        maxParticipants: 25,
        isActive: true,
      });

      expect(asUnknown(result)).toEqual({
        success: true,
        data: updatedEvent,
      });
    });

    it('iteration43: updateEvent should throw BadRequestException on invalid payload (zod catch branch)', async () => {
      await expectRejection(
        adminService.updateEvent('event-1', {
          title: '',
          description: '',
          date: 'not-a-date',
          location: '',
          maxParticipants: -1,
          isActive: true,
        }), BadRequestException);
    });

    it('updateEventStatus should throw BadRequestException when status is invalid', async () => {
      await expectRejection(adminService.updateEventStatus('event-1', 'invalid-status'), BadRequestException,);
    });

    it('updateEventStatus should throw BadRequestException when storage update fails', async () => {
      storageMocks.updateEventStatus.mockResolvedValue({
        success: false,
        error: new Error('cannot update status'),
      });

      await expectRejection(adminService.updateEventStatus('event-1', 'published'), BadRequestException,);
    });

    it('getEventInscriptions should throw BadRequestException on storage failure', async () => {
      storageMocks.getEventInscriptions.mockResolvedValue({
        success: false,
        error: new Error('cannot list inscriptions'),
      });

      await expectRejection(adminService.getEventInscriptions('event-1'), BadRequestException,);
    });

    it('iteration43: getEventInscriptions should return data on success', async () => {
      const inscriptions = [
        {
          id: 'ins-1',
          eventId: 'evt-1',
          name: 'Alice Martin',
          email: 'alice@example.org',
          company: null,
          phone: null,
          comments: null,
          status: 'confirmed',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      storageMocks.getEventInscriptions.mockResolvedValue({
        success: true,
        data: inscriptions,
      });

      const result = await adminService.getEventInscriptions('evt-1');

      expect(storageMocks.getEventInscriptions).toHaveBeenCalledWith('evt-1');
      expect(asUnknown(result)).toEqual(inscriptions);
    });
  });

  describe('Bulk inscriptions', () => {
    it('should reject invalid input when eventId or inscriptions are missing', async () => {
      await expectRejection(adminService.bulkCreateInscriptions('', []), BadRequestException,);
      await expectRejection(
        invokeAdminServiceMethod(adminService, 'bulkCreateInscriptions', 'event-1', 'bad'), BadRequestException);
    });

    it('should create valid inscriptions, trim fields, and collect errors', async () => {
      storageMocks.createInscription
        .mockResolvedValueOnce({
          success: true,
          data: { id: 'ins-1' },
        })
        .mockResolvedValueOnce({
          success: false,
          error: new Error('already exists'),
        });

      const result = await adminService.bulkCreateInscriptions('event-1', [
        { name: '  Alice  ', email: '  alice@example.com  ', company: ' ACME ', comments: ' note ' },
        { name: 'Bob', email: 'bob@example.com' },
        { name: 'NoMail' },
      ]);

      expect(result.success).toBe(true);
      expect(result.created).toBe(1);
      expect(result.errors).toBe(2);
      expect(result.errorMessages[0]).toContain('Bob');
      expect(result.errorMessages[1]).toContain('nom et email requis');
      expect(storageMocks.createInscription).toHaveBeenNthCalledWith(1, {
        eventId: 'event-1',
        name: 'Alice',
        email: 'alice@example.com',
        company: 'ACME',
        phone: undefined,
        comments: 'note',
      });
    });
  });

  describe('Inscriptions, votes and unsubscriptions errors', () => {
    it('deleteInscription should return success payload when storage succeeds', async () => {
      storageMocks.deleteInscription.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteInscription('ins-1');

      expect(storageMocks.deleteInscription).toHaveBeenCalledWith('ins-1');
      expect(asUnknown(result)).toEqual({ success: true });
    });

    it('createInscription should throw BadRequestException for invalid payload', async () => {
      await expectRejection(
        adminService.createInscription({
          eventId: 'not-a-uuid',
          name: 'A',
          email: 'invalid',
        }), BadRequestException);
    });

    it('createInscription should throw BadRequestException when storage fails', async () => {
      storageMocks.createInscription.mockResolvedValue({
        success: false,
        error: new Error('duplicate inscription'),
      });

      await expectRejection(
        adminService.createInscription({
          eventId: '550e8400-e29b-41d4-a716-446655440000',
          name: 'Alice Martin',
          email: 'alice@example.org',
        }), BadRequestException);
    });

    it('iteration43: createInscription should return created payload on success', async () => {
      const createdInscription = {
        id: 'ins-created-1',
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Alice Martin',
        email: 'alice@example.org',
        company: null,
        phone: null,
        comments: null,
        status: 'confirmed',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      storageMocks.createInscription.mockResolvedValue({
        success: true,
        data: createdInscription,
      });

      const result = await adminService.createInscription({
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Alice Martin',
        email: 'alice@example.org',
      });

      expect(asUnknown(result)).toEqual(createdInscription);
    });

    it('deleteInscription should throw BadRequestException when storage fails', async () => {
      storageMocks.deleteInscription.mockResolvedValue({
        success: false,
        error: new Error('delete failed'),
      });

      await expectRejection(adminService.deleteInscription('ins-1'), BadRequestException);
    });

    it('deleteVote should throw BadRequestException when storage fails', async () => {
      storageMocks.deleteVote.mockResolvedValue({
        success: false,
        error: new Error('delete vote failed'),
      });

      await expectRejection(adminService.deleteVote('vote-1'), BadRequestException);
    });

    it('deleteVote should return success payload when storage succeeds', async () => {
      storageMocks.deleteVote.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteVote('vote-1');

      expect(storageMocks.deleteVote).toHaveBeenCalledWith('vote-1');
      expect(asUnknown(result)).toEqual({ success: true });
    });

    it('getEventUnsubscriptions should throw BadRequestException on storage failure', async () => {
      storageMocks.getEventUnsubscriptions.mockResolvedValue({
        success: false,
        error: new Error('cannot list absences'),
      });

      await expectRejection(adminService.getEventUnsubscriptions('event-1'), BadRequestException,);
    });

    it('updateUnsubscription should throw BadRequestException for invalid payload', async () => {
      await expectRejection(
        adminService.updateUnsubscription('uns-1', {
          name: '',
          email: 'bad-email',
        }), BadRequestException);
    });

    it('updateUnsubscription should throw BadRequestException when storage fails', async () => {
      storageMocks.updateUnsubscription.mockResolvedValue({
        success: false,
        error: new Error('update absence failed'),
      });

      await expectRejection(
        adminService.updateUnsubscription('uns-1', {
          name: 'Alice',
          email: 'alice@example.org',
        }), BadRequestException);
    });
  });

  describe('Dashboard and health', () => {
    it('getAdminStats should return data', async () => {
      storageMocks.getAdminStats.mockResolvedValue({
        success: true,
        data: { ideas: 10, events: 3 },
      });

      const result = await adminService.getAdminStats();
      expect(asUnknown(result)).toEqual({ success: true, data: { ideas: 10, events: 3 } });
    });

    it('getDatabaseHealth should throw on checker failure', async () => {
      checkDatabaseHealthMock.mockRejectedValue(new Error('db down'));
      await expectRejection(adminService.getDatabaseHealth(), BadRequestException);
    });

    it('getPoolStats should expose process metrics envelope', async () => {
      const result = await adminService.getPoolStats();
      expect(result).toHaveProperty('pool');
      expect(result).toHaveProperty('uptime');
      expect(result).toHaveProperty('memory');
      expect(result).toHaveProperty('timestamp');
    });
  });

  describe('Error logs and email tests', () => {
    it('getErrorLogs should parse JSON lines, keep raw lines and reverse result order', async () => {
      fsReadFileMock.mockResolvedValue(
        '{"level":"error","msg":"first"}\nplain text line\n{"level":"warn","msg":"last"}\n',
      );

      const result = await adminService.getErrorLogs(2);

      expect(result.success).toBe(true);
      expect(result.data.count).toBe(2);
      expect(result.data.errors).toEqual([
        { level: 'warn', msg: 'last' },
        { raw: 'plain text line' },
      ]);
    });

    it('getErrorLogs should return empty payload when file does not exist', async () => {
      const enoentError = Object.assign(new Error('missing log file'), { code: 'ENOENT' });
      fsReadFileMock.mockRejectedValueOnce(enoentError);

      const result = await adminService.getErrorLogs();

      expect(result.success).toBe(true);
      expect(result.data.count).toBe(0);
      expect(result.data.errors).toEqual([]);
      expect(result.data.message).toContain('No error log file found yet');
    });

    it('getErrorLogs should throw BadRequestException on unexpected fs error', async () => {
      const eaccesError = Object.assign(new Error('permission denied'), { code: 'EACCES' });
      fsReadFileMock.mockRejectedValueOnce(eaccesError);

      await expectRejection(adminService.getErrorLogs(), BadRequestException);
    });

    it('testEmailConfiguration should return success message', async () => {
      emailNotificationMock.testEmailConfiguration.mockResolvedValue({
        success: true,
      });

      const result = await adminService.testEmailConfiguration();

      expect(result.success).toBe(true);
      expect(result.message).toContain('Email de test envoyé avec succès');
    });

    it('testEmailConfiguration should throw BadRequestException when provider fails', async () => {
      emailNotificationMock.testEmailConfiguration.mockResolvedValue({
        success: false,
        error: new Error('smtp error'),
      });

      await expectRejection(adminService.testEmailConfiguration(), BadRequestException);
    });

    it('testEmailSimple should throw BadRequestException when no usable destination is found', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: false,
        error: new Error('config missing'),
      });
      storageMocks.getAllAdmins.mockResolvedValue({
        success: true,
        data: [],
      });

      await expectRejection(adminService.testEmailSimple(), BadRequestException);
    });

    it('testEmailSimple should fallback to an active real admin email and return failure message on send error', async () => {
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
          {
            email: 'setup@admin.cjd',
            isActive: true,
            status: 'active',
          },
          {
            email: 'real.admin@example.org',
            isActive: true,
            status: 'active',
          },
        ],
      });
      emailServiceMock.sendEmail.mockResolvedValue({
        success: false,
        error: new Error('smtp rejected'),
      });

      const result = await adminService.testEmailSimple();

      expect(emailServiceMock.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['real.admin@example.org'],
        }),
      );
      expect(result.success).toBe(false);
      expect(result.message).toBe("Erreur lors de l'envoi");
    });
  });

  describe('Feature and email config', () => {
    it('updateFeatureConfig should reject non-boolean enabled', async () => {
      await expectRejection(
        invokeAdminServiceMethod(adminService, 'updateFeatureConfig', 'ideas', 'true', 'admin@x.com'), BadRequestException);
    });

    it('getEmailConfig should return defaults when no config exists', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: true,
        data: null,
      });

      const result = await adminService.getEmailConfig();
      expect(result.success).toBe(true);
      expect(result.data.isDefault).toBe(true);
      expect(result.data.host).toBeTypeOf('string');
    });

    it('getEmailConfig should mask stored password', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: true,
        data: {
          host: 'smtp.example.com',
          port: 465,
          secure: true,
          username: 'user',
          password: 'secret',
          fromEmail: 'noreply@example.com',
          fromName: 'CJD',
        },
      });

      const result = await adminService.getEmailConfig();
      expect(asRecord(result.data)['password']).toBe('***');
    });

    it('iteration45: getEmailConfig should expose empty masked password when stored password is missing', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: true,
        data: {
          host: 'smtp.example.com',
          port: 465,
          secure: true,
          username: 'user',
          password: '',
          fromEmail: 'noreply@example.com',
          fromName: 'CJD',
        },
      });

      const result = await adminService.getEmailConfig();
      expect(asRecord(result.data)['password']).toBe('');
    });

    it('getEmailConfig should throw when storage fails', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: false,
        error: new Error('smtp read failed'),
      });

      await expectRejection(adminService.getEmailConfig(), BadRequestException);
    });

    it('iteration45: getEmailConfig should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.getEmailConfig.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getEmailConfig(), 'Unknown error');
    });

    it('updateEmailConfig should not persist masked password placeholder', async () => {
      storageMocks.updateEmailConfig.mockResolvedValue({
        success: true,
        data: { updated: true },
      });

      const result = await adminService.updateEmailConfig(
        {
          host: 'smtp.example.com',
          port: 465,
          secure: true,
          username: 'user',
          password: '***',
          fromEmail: 'noreply@example.com',
          fromName: 'CJD',
        },
        'admin@example.com',
      );

      expect(storageMocks.updateEmailConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          password: undefined,
          provider: 'smtp',
        }),
        'admin@example.com',
      );
      expect(result.success).toBe(true);
    });

    it('updateEmailConfig should throw when storage update fails', async () => {
      storageMocks.updateEmailConfig.mockResolvedValue({
        success: false,
        error: new Error('smtp write failed'),
      });

      await expectRejection(
        adminService.updateEmailConfig(
          {
            host: 'smtp.example.com',
            port: 587,
            secure: false,
            username: 'user',
            password: 'new-secret',
            fromEmail: 'noreply@example.com',
            fromName: 'CJD',
          },
          'admin@example.com',
        ), BadRequestException);
    });

    it('iteration45: updateEmailConfig should fallback to Unknown error when storage update fails without error payload', async () => {
      storageMocks.updateEmailConfig.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateEmailConfig(
          {
            host: 'smtp.example.com',
            port: 587,
            secure: false,
            username: 'user',
            password: 'new-secret',
            fromEmail: 'noreply@example.com',
            fromName: 'CJD',
          },
          'admin@example.com',
        ), 'Unknown error');
    });

    it('updateEmailConfig should succeed even when reloadConfig fails', async () => {
      storageMocks.updateEmailConfig.mockResolvedValue({
        success: true,
        data: { updated: true },
      });
      emailServiceMock.reloadConfig.mockClear();
      emailServiceMock.reloadConfig.mockRejectedValue(new Error('reload failed'));

      const result = await adminService.updateEmailConfig(
        {
          host: 'smtp.example.com',
          port: 465,
          secure: true,
          username: 'user',
          password: 'new-secret',
          fromEmail: 'noreply@example.com',
          fromName: 'CJD',
        },
        'admin@example.com',
      );

      expect(result.success).toBe(true);
      expect(emailServiceMock.reloadConfig).toHaveBeenCalled();
    });
  });

  // ===== Tests des Administrateurs (CRUD + RBAC) =====

});
