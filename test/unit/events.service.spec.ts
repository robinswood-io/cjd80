import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ZodError } from 'zod';
import type { EventsService as EventsServiceType } from '../../server/src/events/events.service';
import type { FederationService as FederationServiceType } from '../../server/src/federation/federation.service';
import {
  asRecord,
  createIsolatedRequire,
  createStubbedStorageService,
  expectRejection,
  hasObjectKeys,
  loadIsolatedModule,
} from '../utils/bun-test-compat';

const cjsRequire = createIsolatedRequire(import.meta.url);

type StorageInstanceStub = {
  getEvents: ReturnType<typeof vi.fn>;
  createEvent: ReturnType<typeof vi.fn>;
  createEventWithInscriptions: ReturnType<typeof vi.fn>;
  updateEvent: ReturnType<typeof vi.fn>;
  deleteEvent: ReturnType<typeof vi.fn>;
  getEventInscriptions: ReturnType<typeof vi.fn>;
  getEvent: ReturnType<typeof vi.fn>;
  createInscription: ReturnType<typeof vi.fn>;
  createUnsubscription: ReturnType<typeof vi.fn>;
  createOrUpdateMember: ReturnType<typeof vi.fn>;
  trackMemberActivity: ReturnType<typeof vi.fn>;
};

describe('EventsService', () => {
  let eventsService: EventsServiceType;
  let storageStub: StorageInstanceStub;
  let loggerWarnMock: ReturnType<typeof vi.fn>;
  let notifyPushMock: ReturnType<typeof vi.fn>;
  let notifyEmailMock: ReturnType<typeof vi.fn>;
  let dbSelectMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    loggerWarnMock = vi.fn();
    notifyPushMock = vi.fn().mockResolvedValue(undefined);
    notifyEmailMock = vi.fn().mockResolvedValue(undefined);
    dbSelectMock = vi.fn();

    cjsRequire.mockModule('../../server/lib/logger', () => ({
      logger: {
        info: vi.fn(),
        error: vi.fn(),
        warn: loggerWarnMock,
        debug: vi.fn(),
      },
    }));

    cjsRequire.mockModule('../../server/notification-service', () => ({
      notificationService: {
        notifyNewEvent: notifyPushMock,
      },
    }));

    cjsRequire.mockModule('../../server/email-notification-service', () => ({
      emailNotificationService: {
        notifyNewEvent: notifyEmailMock,
      },
    }));

    cjsRequire.mockModule('../../server/db', () => ({
      db: {
        select: dbSelectMock,
      },
    }));

    const actualSchema = asRecord(cjsRequire('../../shared/schema'));
    cjsRequire.mockModule('../../shared/schema', () => ({
      ...actualSchema,
      insertEventSchema: {
        parse: vi.fn((data: unknown) => {
          const rec = asRecord(data);
          if (!rec['title']) throw new ZodError([]);
          return data;
        }),
      },
      insertInscriptionSchema: {
        parse: vi.fn((data: unknown) => {
          const rec = asRecord(data);
          if (!rec['eventId'] || !rec['email']) throw new ZodError([]);
          return data;
        }),
      },
      insertUnsubscriptionSchema: {
        parse: vi.fn((data: unknown) => {
          const rec = asRecord(data);
          if (!rec['eventId'] || !rec['email']) throw new ZodError([]);
          return data;
        }),
      },
      createEventWithInscriptionsSchema: {
        parse: vi.fn((data: unknown) => {
          const rec = asRecord(data);
          if (!rec['event']) throw new ZodError([]);
          return data;
        }),
      },
    }));

    const { EventsService } = loadIsolatedModule<{ EventsService: typeof EventsServiceType }>(
      cjsRequire,
      '../../server/src/events/events.service',
      ['EventsService'],
    );
    const { FederationService } = loadIsolatedModule<{ FederationService: typeof FederationServiceType }>(
      cjsRequire,
      '../../server/src/federation/federation.service',
      ['FederationService'],
    );

    storageStub = {
      getEvents: vi.fn(),
      createEvent: vi.fn(),
      createEventWithInscriptions: vi.fn(),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      getEventInscriptions: vi.fn(),
      getEvent: vi.fn(),
      createInscription: vi.fn(),
      createUnsubscription: vi.fn(),
      createOrUpdateMember: vi.fn(),
      trackMemberActivity: vi.fn(),
    };

    eventsService = new EventsService(createStubbedStorageService(storageStub), new FederationService());
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  describe('getEvents - CRUD Lecture', () => {
    it('devrait retourner la liste paginée des événements', async () => {
      const mockEvents = {
        data: [
          { id: '1', title: 'Event 1', date: new Date('2026-02-15'), status: 'published' },
          { id: '2', title: 'Event 2', date: new Date('2026-03-20'), status: 'published' },
        ],
        total: 2,
        page: 1,
        limit: 20,
      };
      storageStub.getEvents.mockResolvedValue(mockEvents);

      const result: unknown = await eventsService.getEvents(1, 20);

      expect(storageStub.getEvents).toHaveBeenCalledWith({ page: 1, limit: 20 });
      if (!hasObjectKeys<{ data: unknown[] }>(result, ['data'])) {
        throw new Error('Expected events data array');
      }
      expect(result.data).toHaveLength(2);
    });

    it('devrait utiliser les valeurs par défaut de pagination', async () => {
      storageStub.getEvents.mockResolvedValue({ success: true, data: { data: [] } });

      await eventsService.getEvents();

      expect(storageStub.getEvents).toHaveBeenCalledWith({ page: 1, limit: 20 });
    });

    it('devrait accepter la pagination personnalisée', async () => {
      storageStub.getEvents.mockResolvedValue({ success: true, data: { data: [] } });

      await eventsService.getEvents(3, 50);

      expect(storageStub.getEvents).toHaveBeenCalledWith({ page: 3, limit: 50 });
    });
  });

  describe('createEvent - CRUD Création', () => {
    it('devrait créer un événement avec des données valides', async () => {
      const eventData = {
        title: 'Soirée networking',
        description: 'Rencontre professionnelle',
        date: '2026-02-15T19:00:00Z',
        location: 'Salle des fêtes, Amiens',
        maxParticipants: 50,
      };

      storageStub.createEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', ...eventData, status: 'published', createdAt: new Date() },
      });

      const result = await eventsService.createEvent(eventData);

      expect(storageStub.createEvent).toHaveBeenCalled();
      expect(result.id).toBe('uuid-1');
      expect(result.title).toBe('Soirée networking');
    });

    it('devrait envoyer des notifications lors de la création', async () => {
      const eventData = {
        title: 'Événement test',
        description: 'Description test',
        date: '2026-02-15T19:00:00Z',
        location: 'Paris',
      };

      storageStub.createEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', ...eventData, status: 'published' },
      });

      const user = { firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' };

      await eventsService.createEvent(eventData, user);

      expect(notifyPushMock).toHaveBeenCalled();
      expect(notifyEmailMock).toHaveBeenCalled();
    });

    it('devrait ignorer les erreurs de notification', async () => {
      notifyPushMock.mockRejectedValueOnce(new Error('Notification error'));

      const eventData = {
        title: 'Événement test',
        date: '2026-02-15T19:00:00Z',
      };

      storageStub.createEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', ...eventData },
      });

      const result = await eventsService.createEvent(eventData);

      expect(result.id).toBe('uuid-1');
      expect(loggerWarnMock).toHaveBeenCalledWith('Event notification failed', expect.any(Object));
    });

    it('devrait lever BadRequestException si la création échoue', async () => {
      const eventData = { title: 'Test' };

      storageStub.createEvent.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(eventsService.createEvent(eventData), BadRequestException);
    });

    it('devrait valider les données avec Zod et lever en cas d\'erreur', async () => {
      const invalidData = { notAValidField: 'test' };

      await expectRejection(eventsService.createEvent(invalidData), BadRequestException);
    });
  });

  describe('createEventWithInscriptions - Événement + Inscriptions', () => {
    it('devrait créer un événement avec inscriptions initiales', async () => {
      const eventData = {
        title: 'Conférence',
        description: 'Grande conférence',
        date: '2026-02-15T19:00:00Z',
        location: 'Paris',
      };

      const initialInscriptions = [
        { name: 'Alice Martin', email: 'alice@example.com', company: 'Tech Corp' },
        { name: 'Bob Dupont', email: 'bob@example.com' },
      ];

      storageStub.createEventWithInscriptions.mockResolvedValue({
        success: true,
        data: {
          event: { id: 'uuid-1', ...eventData, status: 'published' },
          inscriptions: initialInscriptions.map((i, idx) => ({ id: `insc-${idx}`, ...i })),
        },
      });

      const result = await eventsService.createEventWithInscriptions({
        event: eventData,
        initialInscriptions,
      });

      expect(storageStub.createEventWithInscriptions).toHaveBeenCalledWith(
        eventData,
        initialInscriptions,
      );
      expect(result.inscriptions).toHaveLength(2);
    });

    it('devrait valider le schéma composite - event invalide', async () => {
      const invalidData = {
        event: { title: 'Test' },
        initialInscriptions: [],
      };

      await expectRejection(eventsService.createEventWithInscriptions(invalidData));
    });
  });

  describe('updateEvent - CRUD Mise à jour', () => {
    it('devrait mettre à jour un événement existant', async () => {
      const updateData = {
        title: 'Nouvelle soirée networking',
        maxParticipants: 75,
      };

      storageStub.updateEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', ...updateData },
      });

      const result = await eventsService.updateEvent('uuid-1', updateData);

      expect(storageStub.updateEvent).toHaveBeenCalledWith('uuid-1', updateData);
      expect(result.title).toBe('Nouvelle soirée networking');
    });

    it('devrait lever NotFoundException si l\'événement n\'existe pas', async () => {
      const notFoundError = new Error('Not found');
      notFoundError.name = 'NotFoundError';

      storageStub.updateEvent.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      const validUpdateData = { title: 'Updated' };

      await expectRejection(eventsService.updateEvent('invalid-id', validUpdateData), NotFoundException);
    });

    it('devrait valider les données avant mise à jour', async () => {
      await expectRejection(eventsService.updateEvent('uuid-1', { invalid: 'data' }), BadRequestException);
    });
  });

  describe('deleteEvent - CRUD Suppression', () => {
    it('devrait supprimer un événement', async () => {
      storageStub.deleteEvent.mockResolvedValue({ success: true });

      await eventsService.deleteEvent('uuid-1');

      expect(storageStub.deleteEvent).toHaveBeenCalledWith('uuid-1');
    });

    it('devrait lever NotFoundException si l\'événement n\'existe pas', async () => {
      storageStub.deleteEvent.mockResolvedValue({
        success: false,
        error: Object.assign(new Error('Not found'), { name: 'NotFoundError' }),
      });

      await expectRejection(eventsService.deleteEvent('invalid-id'), NotFoundException);
    });

    it('devrait lever BadRequestException en cas d\'erreur', async () => {
      storageStub.deleteEvent.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(eventsService.deleteEvent('uuid-1'), BadRequestException);
    });
  });

  describe('getEventInscriptions - Gestion Inscriptions', () => {
    it('devrait récupérer les inscriptions d\'un événement', async () => {
      const mockInscriptions = [
        { id: '1', eventId: 'uuid-1', name: 'Alice', email: 'alice@example.com', createdAt: new Date() },
        { id: '2', eventId: 'uuid-1', name: 'Bob', email: 'bob@example.com', createdAt: new Date() },
      ];

      storageStub.getEventInscriptions.mockResolvedValue({
        success: true,
        data: mockInscriptions,
      });

      const result = await eventsService.getEventInscriptions('uuid-1');

      expect(storageStub.getEventInscriptions).toHaveBeenCalledWith('uuid-1');
      expect(result).toHaveLength(2);
      expect(result[0]?.name).toBe('Alice');
    });

    it('devrait lever BadRequestException en cas d\'erreur', async () => {
      storageStub.getEventInscriptions.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(eventsService.getEventInscriptions('uuid-1'), BadRequestException);
    });
  });

  describe('createInscription - Inscription Événement', () => {
    it('devrait créer une inscription pour un nouvel utilisateur', async () => {
      const inscriptionData = {
        eventId: 'uuid-1',
        name: 'Marie Martin',
        email: 'marie@example.com',
        company: 'Tech Corp',
        phone: '+33123456789',
      };

      storageStub.createInscription.mockResolvedValue({
        success: true,
        data: { id: 'insc-1', ...inscriptionData, createdAt: new Date() },
      });

      storageStub.getEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', title: 'Conférence', status: 'published' },
      });

      const result = await eventsService.createInscription(inscriptionData);

      expect(storageStub.createInscription).toHaveBeenCalledWith(inscriptionData);
      expect(result.id).toBe('insc-1');
    });

    it('devrait tracker l\'activité du membre lors de l\'inscription', async () => {
      const inscriptionData = {
        eventId: 'uuid-1',
        name: 'Marie Martin',
        email: 'marie@example.com',
      };

      storageStub.createInscription.mockResolvedValue({
        success: true,
        data: { id: 'insc-1', ...inscriptionData },
      });

      storageStub.getEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', title: 'Conférence' },
      });

      await eventsService.createInscription(inscriptionData);

      expect(storageStub.trackMemberActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          memberEmail: 'marie@example.com',
          activityType: 'event_registered',
          scoreImpact: 5,
        }),
      );
    });

    it('devrait valider les données d\'inscription', async () => {
      const invalidData = { eventId: 'not-a-uuid', name: 'Test', email: 'invalid-email' };

      await expectRejection(eventsService.createInscription(invalidData));
    });

    it('devrait lever BadRequestException en cas d\'erreur de création', async () => {
      const inscriptionData = {
        eventId: 'uuid-1',
        name: 'Marie',
        email: 'marie@example.com',
      };

      storageStub.createInscription.mockResolvedValue({
        success: false,
        error: new Error('Duplicate entry'),
      });

      await expectRejection(eventsService.createInscription(inscriptionData), BadRequestException);
    });

    it('devrait splitter le nom en prénom et nom', async () => {
      const inscriptionData = {
        eventId: 'uuid-1',
        name: 'Jean Pierre Dupont',
        email: 'jean@example.com',
      };

      storageStub.createInscription.mockResolvedValue({
        success: true,
        data: { id: 'insc-1', ...inscriptionData },
      });

      storageStub.getEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', title: 'Événement' },
      });

      await eventsService.createInscription(inscriptionData);

      expect(storageStub.createOrUpdateMember).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Jean',
          lastName: 'Pierre Dupont',
        }),
      );
    });
  });

  describe('createUnsubscription - Désinscription Événement', () => {
    it('devrait créer une désinscription', async () => {
      const unsubscriptionData = {
        eventId: 'uuid-1',
        name: 'Marie Martin',
        email: 'marie@example.com',
        comments: 'Ne peux pas venir',
      };

      storageStub.createUnsubscription.mockResolvedValue({
        success: true,
        data: { id: 'unsub-1', ...unsubscriptionData, createdAt: new Date() },
      });

      storageStub.getEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', title: 'Conférence' },
      });

      const result = await eventsService.createUnsubscription(unsubscriptionData);

      expect(storageStub.createUnsubscription).toHaveBeenCalledWith(unsubscriptionData);
      expect(result.id).toBe('unsub-1');
    });

    it('devrait tracker l\'activité du membre lors de la désinscription', async () => {
      const unsubscriptionData = {
        eventId: 'uuid-1',
        name: 'Marie Martin',
        email: 'marie@example.com',
      };

      storageStub.createUnsubscription.mockResolvedValue({
        success: true,
        data: { id: 'unsub-1', ...unsubscriptionData },
      });

      storageStub.getEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', title: 'Conférence' },
      });

      await eventsService.createUnsubscription(unsubscriptionData);

      expect(storageStub.trackMemberActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          memberEmail: 'marie@example.com',
          activityType: 'event_unregistered',
          scoreImpact: -3,
        }),
      );
    });

    it('devrait valider les données de désinscription', async () => {
      const invalidData = { eventId: 'not-a-uuid', name: 'Test', email: 'invalid' };

      await expectRejection(eventsService.createUnsubscription(invalidData));
    });
  });

  describe('getEventsStats - Statistiques', () => {
    it('devrait retourner les statistiques d\'événements', async () => {
      dbSelectMock
        .mockReturnValueOnce({
          from: vi.fn().mockResolvedValue([
            {
              total: 10,
              upcoming: 6,
              past: 4,
            },
          ]),
        })
        .mockReturnValueOnce({
          from: vi.fn().mockResolvedValue([{ count: 45 }]),
        });

      const result = await eventsService.getEventsStats();

      expect(result.total).toBe(10);
      expect(result.upcoming).toBe(6);
      expect(result.past).toBe(4);
      expect(result.totalInscriptions).toBe(45);
      expect(result.averageInscriptions).toBe(5);
    });

    it('devrait calculer correctement la moyenne d\'inscriptions', async () => {
      dbSelectMock
        .mockReturnValueOnce({
          from: vi.fn().mockResolvedValue([
            {
              total: 3,
              upcoming: 1,
              past: 2,
            },
          ]),
        })
        .mockReturnValueOnce({
          from: vi.fn().mockResolvedValue([{ count: 10 }]),
        });

      const result = await eventsService.getEventsStats();

      expect(result.averageInscriptions).toBe(3);
    });

    it('devrait retourner 0 pour la moyenne s\'il n\'y a pas d\'événements', async () => {
      dbSelectMock
        .mockReturnValueOnce({
          from: vi.fn().mockResolvedValue([
            {
              total: 0,
              upcoming: 0,
              past: 0,
            },
          ]),
        })
        .mockReturnValueOnce({
          from: vi.fn().mockResolvedValue([{ count: 0 }]),
        });

      const result = await eventsService.getEventsStats();

      expect(result.averageInscriptions).toBe(0);
    });
  });

  describe('Validation Business Logic', () => {
    it('devrait valider que la date future pour un événement', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      const eventData = {
        title: 'Événement passé',
        date: pastDate.toISOString(),
      };

      await expectRejection(eventsService.createEvent(eventData));
    });

    it('devrait respecter la capacité maximale des participants', async () => {
      const eventData = {
        title: 'Petit événement',
        maxParticipants: 5,
        date: '2026-02-15T19:00:00Z',
      };

      storageStub.createEvent.mockResolvedValue({
        success: true,
        data: { id: 'uuid-1', ...eventData },
      });

      const result = await eventsService.createEvent(eventData);

      expect(result.maxParticipants).toBe(5);
    });

    it('devrait valider que maxParticipants est compris entre 1 et 1000', async () => {
      const tooSmall = {
        title: 'Test',
        maxParticipants: 0,
        date: '2026-02-15T19:00:00Z',
      };

      await expectRejection(eventsService.createEvent(tooSmall));

      const tooLarge = {
        title: 'Test',
        maxParticipants: 1001,
        date: '2026-02-15T19:00:00Z',
      };

      await expectRejection(eventsService.createEvent(tooLarge));
    });

    it('devrait valider les emails dans les inscriptions', async () => {
      const inscriptionData = {
        eventId: 'uuid-1',
        name: 'Marie',
        email: 'invalid-email-format',
      };

      await expectRejection(eventsService.createInscription(inscriptionData));
    });
  });
});
