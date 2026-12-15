import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { expectArrayContaining, expectRejection, expectStringContaining, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { AdminService } from '../admin.service';
import {
  asUnknown,
  createAdminServiceHarness,
  type AdminStorageMocks,
} from './admin-service-test-helpers';

describe('AdminService (Part 8 - Iterations 102-141)', () => {
  let adminService: AdminService;
  let storageMocks: AdminStorageMocks;

  beforeEach(() => {
    const harness = createAdminServiceHarness();
    adminService = harness.adminService;
    storageMocks = harness.storageMocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('New cycle iterations 102-111', () => {
    it('iteration102: toggleIdeaFeatured should propagate explicit storage error message', async () => {
      storageMocks.toggleIdeaFeatured.mockResolvedValue({
        success: false,
        error: new Error('toggle explicit failure 102'),
      });

      await expectRejection(adminService.toggleIdeaFeatured('idea-102'), 'toggle explicit failure 102');
    });

    it('iteration103: transformIdeaToEvent should propagate explicit storage error message', async () => {
      storageMocks.transformIdeaToEvent.mockResolvedValue({
        success: false,
        error: new Error('transform explicit failure 103'),
      });

      await expectRejection(adminService.transformIdeaToEvent('idea-103'), 'transform explicit failure 103',);
    });

    it('iteration104: toggleIdeaFeatured should return featured false when storage data is false', async () => {
      storageMocks.toggleIdeaFeatured.mockResolvedValue({
        success: true,
        data: false,
      });

      const result = await adminService.toggleIdeaFeatured('idea-104');
      expect(asUnknown(result)).toEqual({ featured: false });
    });

    it('iteration105: transformIdeaToEvent should map event id from success payload', async () => {
      storageMocks.transformIdeaToEvent.mockResolvedValue({
        success: true,
        data: { id: 'evt-105' },
      });

      const result = await adminService.transformIdeaToEvent('idea-105');
      expect(asUnknown(result)).toEqual({ success: true, eventId: 'evt-105' });
    });

    it('iteration106: toggleIdeaFeatured should call storage with provided idea id', async () => {
      storageMocks.toggleIdeaFeatured.mockResolvedValue({
        success: true,
        data: true,
      });

      await adminService.toggleIdeaFeatured('idea-106');
      expect(storageMocks.toggleIdeaFeatured).toHaveBeenCalledWith('idea-106');
    });

    it('iteration107: transformIdeaToEvent should call storage with provided idea id', async () => {
      storageMocks.transformIdeaToEvent.mockResolvedValue({
        success: true,
        data: { id: 'evt-107' },
      });

      await adminService.transformIdeaToEvent('idea-107');
      expect(storageMocks.transformIdeaToEvent).toHaveBeenCalledWith('idea-107');
    });

    it('iteration108: toggleIdeaFeatured should rethrow rejected storage promise as-is', async () => {
      const rejection = new Error('toggle rejection 108');
      storageMocks.toggleIdeaFeatured.mockRejectedValue(rejection);

      await expectRejection(adminService.toggleIdeaFeatured('idea-108'), 'toggle rejection 108');
    });

    it('iteration109: transformIdeaToEvent should rethrow rejected storage promise as-is', async () => {
      const rejection = new Error('transform rejection 109');
      storageMocks.transformIdeaToEvent.mockRejectedValue(rejection);

      await expectRejection(adminService.transformIdeaToEvent('idea-109'), 'transform rejection 109');
    });

    it('iteration110: toggleIdeaFeatured should keep explicit error precedence over Unknown fallback', async () => {
      storageMocks.toggleIdeaFeatured.mockResolvedValue({
        success: false,
        error: new Error('priority explicit error 110'),
      });

      await expectRejection(adminService.toggleIdeaFeatured('idea-110'), 'priority explicit error 110');
    });

    it('iteration111: transformIdeaToEvent should keep explicit error precedence over Unknown fallback', async () => {
      storageMocks.transformIdeaToEvent.mockResolvedValue({
        success: false,
        error: new Error('priority explicit error 111'),
      });

      await expectRejection(adminService.transformIdeaToEvent('idea-111'), 'priority explicit error 111');
    });
  });

  describe('New cycle iterations 112-121', () => {
    it('iteration112: updateEventStatus should reject invalid status and avoid storage call', async () => {
      await expectRejection(adminService.updateEventStatus('event-112', 'invalid-status-112'));
      expect(storageMocks.updateEventStatus).not.toHaveBeenCalled();
    });

    it('iteration113: updateEventStatus should propagate explicit storage error message', async () => {
      storageMocks.updateEventStatus.mockResolvedValue({
        success: false,
        error: new Error('event status explicit failure 113'),
      });

      await expectRejection(adminService.updateEventStatus('event-113', 'published'), 'event status explicit failure 113',);
    });

    it('iteration114: updateEventStatus should call storage with validated status when successful', async () => {
      storageMocks.updateEventStatus.mockResolvedValue({
        success: true,
      });

      expect(await adminService.updateEventStatus('event-114', 'published')).toBeUndefined();
      expect(storageMocks.updateEventStatus).toHaveBeenCalledWith('event-114', 'published');
    });

    it('iteration115: deleteInscription should return success payload when storage deletion succeeds', async () => {
      storageMocks.deleteInscription.mockResolvedValue({
        success: true,
      });

      const result = await adminService.deleteInscription('ins-115');
      expect(asUnknown(result)).toEqual({ success: true });
    });

    it('iteration116: deleteInscription should propagate explicit storage failure message', async () => {
      storageMocks.deleteInscription.mockResolvedValue({
        success: false,
        error: new Error('delete inscription explicit failure 116'),
      });

      await expectRejection(adminService.deleteInscription('ins-116'), 'delete inscription explicit failure 116',);
    });

    it('iteration117: deleteInscription should use Unknown error fallback when storage error payload is missing', async () => {
      storageMocks.deleteInscription.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.deleteInscription('ins-117'), 'Unknown error');
    });

    it('iteration118: getAllIdeas should compute totalPages using Math.ceil for non-divisible totals', async () => {
      storageMocks.getAllIdeas.mockResolvedValue({
        success: true,
        data: {
          data: [{ id: 'idea-118' }],
          total: 15,
          page: 2,
          limit: 7,
        },
      });

      const result = await adminService.getAllIdeas(2, 7);
      expect(asUnknown(result)).toEqual({
        success: true,
        data: [{ id: 'idea-118' }],
        total: 15,
        page: 2,
        limit: 7,
        totalPages: 3,
      });
    });

    it('iteration119: getAllIdeas should pass optional status and featured filters to storage', async () => {
      storageMocks.getAllIdeas.mockResolvedValue({
        success: true,
        data: {
          data: [],
          total: 0,
          page: 1,
          limit: 20,
        },
      });

      await adminService.getAllIdeas(1, 20, 'approved', 'true');
      expect(storageMocks.getAllIdeas).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        status: 'approved',
        featured: 'true',
      });
    });

    it('iteration120: getAllEvents should compute totalPages using Math.ceil for non-divisible totals', async () => {
      storageMocks.getAllEvents.mockResolvedValue({
        success: true,
        data: {
          data: [{ id: 'event-120' }],
          total: 41,
          page: 3,
          limit: 20,
        },
      });

      const result = await adminService.getAllEvents(3, 20);
      expect(asUnknown(result)).toEqual({
        success: true,
        data: [{ id: 'event-120' }],
        total: 41,
        page: 3,
        limit: 20,
        totalPages: 3,
      });
    });

    it('iteration121: getAllEvents should propagate explicit storage failure message', async () => {
      storageMocks.getAllEvents.mockResolvedValue({
        success: false,
        error: new Error('events explicit failure 121'),
      });

      await expectRejection(adminService.getAllEvents(1, 10), 'events explicit failure 121');
    });
  });

  describe('New cycle iterations 122-131', () => {
    it('iteration122: updateEvent should call storage with event id and validated payload on success', async () => {
      const payload = {
        title: 'Événement 122',
        description: 'Description robuste iteration 122',
        date: '2030-01-01T10:00:00.000Z',
        location: 'Paris',
        maxParticipants: 42,
        isActive: false,
      };

      storageMocks.updateEvent.mockResolvedValue({
        success: true,
        data: { id: 'event-122', ...payload },
      });

      await adminService.updateEvent('event-122', payload);
      expect(storageMocks.updateEvent).toHaveBeenCalledWith(
        'event-122',
        expect.objectContaining({
          title: 'Événement 122',
          description: 'Description robuste iteration 122',
          date: '2030-01-01T10:00:00.000Z',
          location: 'Paris',
          maxParticipants: 42,
        }),
      );
    });

    it('iteration123: updateEvent should propagate explicit storage failure message', async () => {
      storageMocks.updateEvent.mockResolvedValue({
        success: false,
        error: new Error('event explicit failure 123'),
      });

      await expectRejection(
        adminService.updateEvent('event-123', {
          title: 'Événement 123',
          description: 'Description robuste iteration 123',
          date: '2030-02-01T10:00:00.000Z',
          location: 'Lyon',
          maxParticipants: 30,
          isActive: true,
        }), 'event explicit failure 123');
    });

    it('iteration124: updateEvent should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.updateEvent.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.updateEvent('event-124', {
          title: 'Événement 124',
          description: 'Description robuste iteration 124',
          date: '2030-03-01T10:00:00.000Z',
          location: 'Nantes',
          maxParticipants: 25,
          isActive: true,
        }), 'Unknown error');
    });

    it('iteration125: getEventInscriptions should propagate explicit storage failure message', async () => {
      storageMocks.getEventInscriptions.mockResolvedValue({
        success: false,
        error: new Error('inscriptions explicit failure 125'),
      });

      await expectRejection(adminService.getEventInscriptions('event-125'), 'inscriptions explicit failure 125',);
    });

    it('iteration126: getEventInscriptions should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.getEventInscriptions.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getEventInscriptions('event-126'), 'Unknown error');
    });

    it('iteration127: createInscription should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.createInscription.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        adminService.createInscription({
          eventId: '550e8400-e29b-41d4-a716-446655440000',
          name: 'Creator 127',
          email: 'creator127@example.org',
        }), 'Unknown error');
    });

    it('iteration128: createInscription should return storage payload unchanged on success', async () => {
      const createdInscription = {
        id: 'ins-128',
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Creator 128',
        email: 'creator128@example.org',
        company: 'UGC Co',
        phone: '+33123456789',
        comments: 'ok',
        status: 'confirmed',
        createdAt: new Date('2030-01-01T10:00:00.000Z'),
        updatedAt: new Date('2030-01-01T10:00:00.000Z'),
      };

      storageMocks.createInscription.mockResolvedValue({
        success: true,
        data: createdInscription,
      });

      const result = await adminService.createInscription({
        eventId: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Creator 128',
        email: 'creator128@example.org',
      });

      expect(asUnknown(result)).toEqual(createdInscription);
    });

    it('iteration129: bulkCreateInscriptions should return success false when every entry is invalid', async () => {
      const result = await adminService.bulkCreateInscriptions('event-129', [{}, { name: 'OnlyName' }]);

      expect(asUnknown(result)).toEqual({
        success: false,
        created: 0,
        errors: 2,
        errorMessages: expectArrayContaining([
          expectStringContaining('nom et email requis'),
          expectStringContaining('OnlyName'),
        ]),
        data: [],
      });
      expect(storageMocks.createInscription).not.toHaveBeenCalled();
    });

    it('iteration130: bulkCreateInscriptions should include Unknown error fallback when storage fails without error payload', async () => {
      storageMocks.createInscription.mockResolvedValue({
        success: false,
      });

      const result = await adminService.bulkCreateInscriptions('event-130', [
        { name: 'Creator 130', email: 'creator130@example.org' },
      ]);

      expect(result.success).toBe(false);
      expect(result.created).toBe(0);
      expect(result.errors).toBe(1);
      expect(result.errorMessages[0]).toContain('Creator 130');
      expect(result.errorMessages[0]).toContain('Unknown error');
    });

    it('iteration131: deleteVote should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.deleteVote.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.deleteVote('vote-131'), 'Unknown error');
    });
  });

  describe('New cycle iterations 132-141', () => {
    it('iteration132: getAllIdeas should use defaults when called without params', async () => {
      storageMocks.getAllIdeas.mockResolvedValue({
        success: true,
        data: {
          data: [],
          total: 0,
          page: 1,
          limit: 20,
        },
      });

      await adminService.getAllIdeas();
      expect(storageMocks.getAllIdeas).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        status: undefined,
        featured: undefined,
      });
    });

    it('iteration133: getAllIdeas should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.getAllIdeas.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getAllIdeas(1, 20), 'Unknown error');
    });

    it('iteration134: getAllEvents should use defaults when called without params', async () => {
      storageMocks.getAllEvents.mockResolvedValue({
        success: true,
        data: {
          data: [],
          total: 0,
          page: 1,
          limit: 20,
        },
      });

      await adminService.getAllEvents();
      expect(storageMocks.getAllEvents).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      });
    });

    it('iteration135: getAllEvents should fallback to Unknown error when storage fails without error payload', async () => {
      storageMocks.getAllEvents.mockResolvedValue({
        success: false,
      });

      await expectRejection(adminService.getAllEvents(1, 20), 'Unknown error');
    });

    it('iteration136: updateEventStatus should rethrow non-zod storage rejection as-is', async () => {
      const rejection = new Error('status rejection 136');
      storageMocks.updateEventStatus.mockRejectedValue(rejection);

      await expectRejection(adminService.updateEventStatus('event-136', 'published'), 'status rejection 136',);
    });

    it('iteration137: updateEventStatus should reject undefined status and avoid storage call', async () => {
      await expectRejection(adminService.updateEventStatus('event-137', undefined));
      expect(storageMocks.updateEventStatus).not.toHaveBeenCalled();
    });

    it('iteration138: deleteInscription should call storage with provided inscription id', async () => {
      storageMocks.deleteInscription.mockResolvedValue({
        success: true,
      });

      await adminService.deleteInscription('ins-138');
      expect(storageMocks.deleteInscription).toHaveBeenCalledWith('ins-138');
    });

    it('iteration139: deleteVote should propagate explicit storage failure message', async () => {
      storageMocks.deleteVote.mockResolvedValue({
        success: false,
        error: new Error('delete vote explicit failure 139'),
      });

      await expectRejection(adminService.deleteVote('vote-139'), 'delete vote explicit failure 139');
    });

    it('iteration140: createInscription should reject invalid payload and avoid storage call', async () => {
      await expectRejection(
        adminService.createInscription({
          eventId: 'invalid-event-id',
          name: '',
          email: 'invalid-email',
        }),
      );
      expect(storageMocks.createInscription).not.toHaveBeenCalled();
    });

    it('iteration141: createInscription should propagate explicit storage failure message', async () => {
      storageMocks.createInscription.mockResolvedValue({
        success: false,
        error: new Error('create inscription explicit failure 141'),
      });

      await expectRejection(
        adminService.createInscription({
          eventId: '550e8400-e29b-41d4-a716-446655440000',
          name: 'Creator 141',
          email: 'creator141@example.org',
        }), 'create inscription explicit failure 141');
    });
  });
});
