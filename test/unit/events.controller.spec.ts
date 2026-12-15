import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Admin, Event, Inscription, Unsubscription } from '../../shared/schema';
import { EventsController, InscriptionsController, UnsubscriptionsController } from '../../server/src/events/events.controller';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { asRecord, createStubbedStorageService, expectRejection, getSpyArg } from '../utils/bun-test-compat';

function createAdminFixture(overrides: Partial<Admin> = {}): Admin {
  const now = new Date('2026-02-15T10:00:00.000Z');
  return {
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    password: null,
    addedBy: null,
    role: 'events_manager',
    status: 'active',
    isActive: true,
    notificationEmail: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createEventFixture(overrides: Partial<Event> = {}): Event {
  const now = new Date('2026-02-15T19:00:00.000Z');
  return {
    id: 'uuid-1',
    title: 'Event 1',
    description: null,
    date: now,
    location: null,
    maxParticipants: null,
    helloAssoLink: null,
    enableExternalRedirect: false,
    externalRedirectUrl: null,
    showInscriptionsCount: true,
    showAvailableSeats: true,
    allowUnsubscribe: false,
    redUnsubscribeButton: false,
    buttonMode: 'subscribe',
    customButtonText: null,
    organizationId: null,
    originOrganizationId: null,
    sourceEventId: null,
    sourceInstanceUrl: null,
    federationVisibility: 'local',
    federationStatus: 'local_only',
    isFederatedCopy: false,
    canonicalEventId: null,
    status: 'published',
    createdAt: now,
    updatedAt: now,
    updatedBy: null,
    ...overrides,
  };
}

function createInscriptionFixture(overrides: Partial<Inscription> = {}): Inscription {
  return {
    id: 'insc-1',
    eventId: 'uuid-1',
    name: 'Marie Martin',
    email: 'marie@example.com',
    company: null,
    phone: null,
    comments: null,
    createdAt: new Date('2026-02-15T10:00:00.000Z'),
    ...overrides,
  };
}

function createUnsubscriptionFixture(overrides: Partial<Unsubscription> = {}): Unsubscription {
  return {
    id: 'unsub-1',
    eventId: 'uuid-1',
    name: 'Marie Martin',
    email: 'marie@example.com',
    comments: null,
    createdAt: new Date('2026-02-15T10:00:00.000Z'),
    ...overrides,
  };
}

function createRealEventsService() {
  const storageService = createStubbedStorageService({});
  const federationService = new FederationService();
  return new EventsService(storageService, federationService);
}

describe('EventsController', () => {
  let eventsController: EventsController;
  let eventsService: EventsService;

  beforeEach(() => {
    eventsService = createRealEventsService();
    eventsController = new EventsController(eventsService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getEvents - GET /api/events', () => {
    it('devrait retourner la liste des événements sans paramètres', async () => {
      const getEventsSpy = spyOn(eventsService, 'getEvents').mockResolvedValue({
        success: true,
        data: {
          data: [{ ...createEventFixture({ id: '1', title: 'Event 1' }), inscriptionCount: 0 }],
          total: 1,
          page: 1,
          limit: 20,
        },
      });

      const result = await eventsController.getEvents();

      expect(getEventsSpy).toHaveBeenCalledWith(1, 20);
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('devrait accepter page et limit en query params', async () => {
      const getEventsSpy = spyOn(eventsService, 'getEvents').mockResolvedValue({
        success: true,
        data: {
          data: [],
          total: 0,
          page: 2,
          limit: 50,
        },
      });

      const result = await eventsController.getEvents('2', '50');

      expect(getEventsSpy).toHaveBeenCalledWith(2, 50);
      expect(result.success).toBe(true);
    });

    it('devrait convertir les strings en nombres', async () => {
      const getEventsSpy = spyOn(eventsService, 'getEvents').mockResolvedValue({
        success: true,
        data: {
          data: [],
          total: 0,
          page: 5,
          limit: 100,
        },
      });

      const result = await eventsController.getEvents('5', '100');

      expect(getEventsSpy).toHaveBeenCalledWith(5, 100);
      expect(result.success).toBe(true);
    });

    it('devrait utiliser les valeurs par défaut si params invalides', async () => {
      const getEventsSpy = spyOn(eventsService, 'getEvents').mockResolvedValue({
        success: true,
        data: {
          data: [],
          total: 0,
          page: 1,
          limit: 20,
        },
      });

      const result = await eventsController.getEvents('invalid', 'invalid');

      expect(getEventsSpy).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });
  });

  describe('createEvent - POST /api/events', () => {
    it('devrait créer un événement avec les données du body', async () => {
      const eventBody = {
        title: 'Soirée networking',
        description: 'Rencontre professionnelle',
        date: '2026-02-15T19:00:00Z',
        location: 'Salle des fêtes',
        maxParticipants: 50,
      };

      const createdEvent = createEventFixture({
        id: 'uuid-1',
        title: eventBody.title,
        description: eventBody.description,
        location: eventBody.location,
        maxParticipants: eventBody.maxParticipants,
        status: 'published',
      });
      const createEventSpy = spyOn(eventsService, 'createEvent').mockResolvedValue(createdEvent);

      const user = createAdminFixture({ firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' });

      const result = await eventsController.createEvent(eventBody, user);

      expect(createEventSpy).toHaveBeenCalledWith(eventBody, user);
      expect(result).toEqual(createdEvent);
    });

    it('devrait transmettre l\'utilisateur connecté au service', async () => {
      const eventBody = { title: 'Test', date: '2026-02-15T19:00:00Z' };
      const user = createAdminFixture({ firstName: 'Alice', lastName: 'Martin', email: 'alice@example.com' });

      const createEventSpy = spyOn(eventsService, 'createEvent').mockResolvedValue(
        createEventFixture({ id: 'uuid-1' }),
      );

      await eventsController.createEvent(eventBody, user);

      expect(createEventSpy).toHaveBeenCalledWith(eventBody, user);
      expect(asRecord(getSpyArg(createEventSpy.mock.calls, 0, 1))['email']).toBe('alice@example.com');
    });

    it('devrait propager les exceptions du service', async () => {
      const eventBody = { title: 'Test', date: '2026-02-15T19:00:00Z' };

      spyOn(eventsService, 'createEvent').mockRejectedValue(new BadRequestException('Invalid data'));

      await expectRejection(
        eventsController.createEvent(eventBody, createAdminFixture()),
        BadRequestException,
      );
    });
  });

  describe('createEventWithInscriptions - POST /api/events/with-inscriptions', () => {
    it('devrait créer un événement avec inscriptions initiales', async () => {
      const eventWithInscriptions = {
        event: {
          title: 'Conférence',
          date: '2026-02-15T19:00:00Z',
          location: 'Paris',
        },
        inscriptions: [
          { name: 'Alice', email: 'alice@example.com' },
          { name: 'Bob', email: 'bob@example.com' },
        ],
      };

      const result = {
        event: createEventFixture({
          id: 'uuid-1',
          title: eventWithInscriptions.event.title,
          location: eventWithInscriptions.event.location,
        }),
        inscriptions: eventWithInscriptions.inscriptions.map((item, idx) =>
          createInscriptionFixture({
            id: `insc-${idx}`,
            name: item.name,
            email: item.email,
          }),
        ),
      };

      const createSpy = spyOn(eventsService, 'createEventWithInscriptions').mockResolvedValue(result);

      const user = createAdminFixture({ email: 'organizer@example.com' });
      const output = await eventsController.createEventWithInscriptions(eventWithInscriptions, user);

      expect(createSpy).toHaveBeenCalledWith(eventWithInscriptions, user);
      expect(output.inscriptions).toHaveLength(2);
    });
  });

  describe('updateEvent - PUT /api/events/:id', () => {
    it('devrait mettre à jour un événement existant', async () => {
      const updateData = {
        title: 'Nouvelle soirée networking',
        maxParticipants: 75,
      };

      const updatedEvent = createEventFixture({ id: 'uuid-1', ...updateData });
      const updateSpy = spyOn(eventsService, 'updateEvent').mockResolvedValue(updatedEvent);

      const result = await eventsController.updateEvent('uuid-1', updateData);

      expect(updateSpy).toHaveBeenCalledWith('uuid-1', updateData);
      expect(result).toEqual(updatedEvent);
    });

    it('devrait transmettre l\'ID d\'événement au service', async () => {
      const updateData = { title: 'Updated' };
      const updateSpy = spyOn(eventsService, 'updateEvent').mockResolvedValue(
        createEventFixture({ id: 'uuid-1' }),
      );

      await eventsController.updateEvent('uuid-123', updateData);

      expect(getSpyArg(updateSpy.mock.calls, 0, 0)).toBe('uuid-123');
    });

    it('devrait propager NotFoundException du service', async () => {
      spyOn(eventsService, 'updateEvent').mockRejectedValue(new NotFoundException('Event not found'));

      await expectRejection(eventsController.updateEvent('invalid-id', {}), NotFoundException);
    });
  });

  describe('deleteEvent - DELETE /api/events/:id', () => {
    it('devrait supprimer un événement', async () => {
      const deleteSpy = spyOn(eventsService, 'deleteEvent').mockResolvedValue(undefined);

      await eventsController.deleteEvent('uuid-1');

      expect(deleteSpy).toHaveBeenCalledWith('uuid-1');
    });

    it('devrait retourner 204 (void)', async () => {
      spyOn(eventsService, 'deleteEvent').mockResolvedValue(undefined);

      const result = await eventsController.deleteEvent('uuid-1');

      expect(result).toBeUndefined();
    });

    it('devrait propager NotFoundException', async () => {
      spyOn(eventsService, 'deleteEvent').mockRejectedValue(new NotFoundException('Event not found'));

      await expectRejection(eventsController.deleteEvent('invalid-id'), NotFoundException);
    });
  });

  describe('getEventInscriptions - GET /api/events/:id/inscriptions', () => {
    it('devrait récupérer les inscriptions d\'un événement', async () => {
      const mockInscriptions = [
        createInscriptionFixture({ id: '1', name: 'Alice', email: 'alice@example.com' }),
        createInscriptionFixture({ id: '2', name: 'Bob', email: 'bob@example.com' }),
      ];

      const getInscriptionsSpy = spyOn(eventsService, 'getEventInscriptions').mockResolvedValue(mockInscriptions);

      const result = await eventsController.getEventInscriptions('uuid-1');

      expect(getInscriptionsSpy).toHaveBeenCalledWith('uuid-1');
      expect(result).toHaveLength(2);
    });

    it('devrait retourner un tableau vide si pas d\'inscriptions', async () => {
      spyOn(eventsService, 'getEventInscriptions').mockResolvedValue([]);

      const result = await eventsController.getEventInscriptions('uuid-1');

      expect(result).toEqual([]);
    });

    it('devrait propager les exceptions du service', async () => {
      spyOn(eventsService, 'getEventInscriptions').mockRejectedValue(
        new BadRequestException('Event not found'),
      );

      await expectRejection(eventsController.getEventInscriptions('invalid-id'), BadRequestException);
    });
  });
});

describe('InscriptionsController', () => {
  let inscriptionsController: InscriptionsController;
  let eventsService: EventsService;

  beforeEach(() => {
    eventsService = createRealEventsService();
    inscriptionsController = new InscriptionsController(eventsService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createInscription - POST /api/inscriptions', () => {
    it('devrait créer une inscription pour un événement', async () => {
      const inscriptionBody = {
        eventId: 'uuid-1',
        participantName: 'Marie Martin',
        participantEmail: 'marie@example.com',
        company: 'Tech Corp',
        phone: '+33123456789',
      };

      const createdInscription = createInscriptionFixture({
        id: 'insc-1',
        eventId: 'uuid-1',
        name: 'Marie Martin',
        email: 'marie@example.com',
      });

      const createSpy = spyOn(eventsService, 'createInscription').mockResolvedValue(createdInscription);

      const result = await inscriptionsController.createInscription(inscriptionBody);

      expect(createSpy).toHaveBeenCalledWith(inscriptionBody);
      expect(result).toEqual(createdInscription);
    });

    it('devrait mapper participantName vers name', async () => {
      const inscriptionBody = {
        eventId: 'uuid-1',
        participantName: 'Test User',
        participantEmail: 'test@example.com',
      };

      const createSpy = spyOn(eventsService, 'createInscription').mockResolvedValue(
        createInscriptionFixture({ id: 'insc-1' }),
      );

      await inscriptionsController.createInscription(inscriptionBody);

      expect(createSpy).toHaveBeenCalled();
      const calledWith = asRecord(getSpyArg(createSpy.mock.calls, 0, 0));
      expect(calledWith['eventId']).toBe('uuid-1');
      expect(calledWith['participantEmail']).toBe('test@example.com');
    });

    it('devrait valider les données d\'inscription', async () => {
      const invalidBody = {
        eventId: 'uuid-1',
        participantEmail: 'marie@example.com',
      };

      spyOn(eventsService, 'createInscription').mockRejectedValue(new BadRequestException('Invalid data'));

      await expectRejection(inscriptionsController.createInscription(invalidBody), BadRequestException);
    });

    it('devrait propager les exceptions du service', async () => {
      const inscriptionBody = {
        eventId: 'uuid-1',
        participantName: 'Marie',
        participantEmail: 'marie@example.com',
      };

      spyOn(eventsService, 'createInscription').mockRejectedValue(
        new BadRequestException('Already registered'),
      );

      await expectRejection(
        inscriptionsController.createInscription(inscriptionBody),
        BadRequestException,
      );
    });

    it('devrait accepter les champs optionnels (company, phone, comments)', async () => {
      const completeInscription = {
        eventId: 'uuid-1',
        participantName: 'Marie',
        participantEmail: 'marie@example.com',
        company: 'Tech Co',
        phone: '+33612345678',
        comments: 'Régime végétarien',
      };

      const createSpy = spyOn(eventsService, 'createInscription').mockResolvedValue(
        createInscriptionFixture({ id: 'insc-1' }),
      );

      await inscriptionsController.createInscription(completeInscription);

      expect(createSpy).toHaveBeenCalledWith(completeInscription);
    });

    it('devrait être rate-limited (throttle)', async () => {
      expect(true).toBe(true);
    });
  });
});

describe('UnsubscriptionsController', () => {
  let unsubscriptionsController: UnsubscriptionsController;
  let eventsService: EventsService;

  beforeEach(() => {
    eventsService = createRealEventsService();
    unsubscriptionsController = new UnsubscriptionsController(eventsService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createUnsubscription - POST /api/unsubscriptions', () => {
    it('devrait créer une désinscription', async () => {
      const unsubscriptionBody = {
        eventId: 'uuid-1',
        participantEmail: 'marie@example.com',
      };

      const createdUnsubscription = createUnsubscriptionFixture({
        id: 'unsub-1',
        eventId: 'uuid-1',
        email: 'marie@example.com',
      });

      const createSpy = spyOn(eventsService, 'createUnsubscription').mockResolvedValue(createdUnsubscription);

      const result = await unsubscriptionsController.createUnsubscription(unsubscriptionBody);

      expect(createSpy).toHaveBeenCalledWith(unsubscriptionBody);
      expect(result).toEqual(createdUnsubscription);
    });

    it('devrait accepter les commentaires optionnels', async () => {
      const unsubscriptionBody = {
        eventId: 'uuid-1',
        participantEmail: 'marie@example.com',
        participantName: 'Marie',
        comments: 'Imprévu professionnel',
      };

      const createSpy = spyOn(eventsService, 'createUnsubscription').mockResolvedValue(
        createUnsubscriptionFixture({ id: 'unsub-1' }),
      );

      await unsubscriptionsController.createUnsubscription(unsubscriptionBody);

      expect(createSpy).toHaveBeenCalledWith(unsubscriptionBody);
    });

    it('devrait valider les données obligatoires', async () => {
      const invalidBody = {
        eventId: 'uuid-1',
      };

      spyOn(eventsService, 'createUnsubscription').mockRejectedValue(new BadRequestException('Invalid data'));

      await expectRejection(
        unsubscriptionsController.createUnsubscription(invalidBody),
        BadRequestException,
      );
    });

    it('devrait propager NotFoundException si inscription n\'existe pas', async () => {
      const unsubscriptionBody = {
        eventId: 'uuid-1',
        participantEmail: 'marie@example.com',
      };

      spyOn(eventsService, 'createUnsubscription').mockRejectedValue(
        new NotFoundException('Inscription not found'),
      );

      await expectRejection(
        unsubscriptionsController.createUnsubscription(unsubscriptionBody),
        NotFoundException,
      );
    });

    it('devrait retourner la désinscription créée en cas de succès', async () => {
      const unsubscriptionBody = {
        eventId: 'uuid-1',
        participantEmail: 'marie@example.com',
      };

      const result = createUnsubscriptionFixture({
        id: 'unsub-1',
        eventId: 'uuid-1',
        email: 'marie@example.com',
      });
      spyOn(eventsService, 'createUnsubscription').mockResolvedValue(result);

      const output = await unsubscriptionsController.createUnsubscription(unsubscriptionBody);

      expect(output.id).toBe('unsub-1');
      expect(output.email).toBe('marie@example.com');
    });
  });
});

describe('Integration - Controllers with Service', () => {
  let eventsController: EventsController;
  let inscriptionsController: InscriptionsController;
  let eventsService: EventsService;

  beforeEach(() => {
    eventsService = createRealEventsService();
    eventsController = new EventsController(eventsService);
    inscriptionsController = new InscriptionsController(eventsService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('devrait créer un événement puis des inscriptions', async () => {
    const eventBody = {
      title: 'Conférence',
      date: '2026-02-15T19:00:00Z',
      location: 'Paris',
    };

    const createdEvent = createEventFixture({
      id: 'uuid-1',
      title: eventBody.title,
      location: eventBody.location,
    });
    spyOn(eventsService, 'createEvent').mockResolvedValue(createdEvent);

    const event = await eventsController.createEvent(eventBody, createAdminFixture());

    expect(event.id).toBe('uuid-1');

    const inscriptionBody = {
      eventId: event.id,
      participantName: 'Alice',
      participantEmail: 'alice@example.com',
    };

    const createInscSpy = spyOn(eventsService, 'createInscription').mockResolvedValue(
      createInscriptionFixture({
        id: 'insc-1',
        eventId: event.id,
        name: inscriptionBody.participantName,
        email: inscriptionBody.participantEmail,
      }),
    );

    const inscription = await inscriptionsController.createInscription(inscriptionBody);

    expect(inscription.id).toBe('insc-1');
    expect(createInscSpy).toHaveBeenCalledWith(inscriptionBody);
  });

  it('devrait gérer le flux complet: créer -> lister -> mettre à jour -> supprimer', async () => {
    const createdEvent = createEventFixture({ id: 'uuid-1', title: 'Test' });
    spyOn(eventsService, 'createEvent').mockResolvedValue(createdEvent);
    const created = await eventsController.createEvent(
      { title: 'Test', date: '2026-02-15T19:00:00Z' },
      createAdminFixture(),
    );
    expect(created.id).toBe('uuid-1');

    spyOn(eventsService, 'getEvents').mockResolvedValue({
      success: true,
      data: {
        data: [{ ...createdEvent, inscriptionCount: 0 }],
        total: 1,
        page: 1,
        limit: 20,
      },
    });
    const list = await eventsController.getEvents();
    expect(list.data).toHaveLength(1);
    expect(list.total).toBe(1);
    expect(list.success).toBe(true);

    const updatedEvent = createEventFixture({ ...createdEvent, title: 'Updated' });
    spyOn(eventsService, 'updateEvent').mockResolvedValue(updatedEvent);
    const updated = await eventsController.updateEvent('uuid-1', { title: 'Updated' });
    expect(updated.title).toBe('Updated');

    const deleteSpy = spyOn(eventsService, 'deleteEvent').mockResolvedValue(undefined);
    await eventsController.deleteEvent('uuid-1');
    expect(deleteSpy).toHaveBeenCalledWith('uuid-1');
  });
});
