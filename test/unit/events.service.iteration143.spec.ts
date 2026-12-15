import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import type { EventsService as EventsServiceType } from '../../server/src/events/events.service';
import type { FederationService as FederationServiceType } from '../../server/src/federation/federation.service';
import { asRecord, createIsolatedRequire, createStubbedStorageService, loadIsolatedModule } from '../utils/bun-test-compat';

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('EventsService iteration143', () => {
  let eventsService: EventsServiceType;
  let createEventMock: ReturnType<typeof vi.fn>;
  let notifyPushMock: ReturnType<typeof vi.fn>;
  let notifyEmailMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    notifyPushMock = vi.fn(async () => undefined);
    notifyEmailMock = vi.fn(async () => ({ success: true }));

    cjsRequire.mockModule('../../server/lib/logger', () => ({
      logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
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
        select: vi.fn(() => {
          throw new Error('db not expected');
        }),
      },
    }));

    const actualSchema = asRecord(cjsRequire('../../shared/schema'));
    cjsRequire.mockModule('../../shared/schema', () => ({
      ...actualSchema,
      insertEventSchema: { parse: vi.fn((data: unknown) => data) },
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

    createEventMock = vi.fn();
    const storageService = createStubbedStorageService({
      createEvent: createEventMock,
    });
    const federationService = new FederationService();
    eventsService = new EventsService(storageService, federationService);
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  it('uses fallback organizerName from user.email and keeps success on notification warning path', async () => {
    notifyPushMock.mockRejectedValueOnce(new Error('notif-fail-143'));

    const eventDate = new Date('2099-02-20T18:30:00.000Z');
    createEventMock.mockResolvedValue({
      success: true,
      data: {
        id: 'evt-143',
        title: 'Event 143',
        date: eventDate,
        location: 'Amiens',
      },
    });

    const result = await eventsService.createEvent(
      {
        title: 'Event 143',
        description: 'Desc',
        date: eventDate.toISOString(),
      },
      { email: 'organizer143@example.com' },
    );

    expect(result.id).toBe('evt-143');
    expect(notifyEmailMock).not.toHaveBeenCalled();
  });

  it('uses user.email as organizerName when first/last names are absent and notifications succeed', async () => {
    notifyPushMock.mockResolvedValueOnce(undefined);
    notifyEmailMock.mockResolvedValueOnce({ success: true });

    const eventDate = new Date('2099-04-10T10:15:00.000Z');
    createEventMock.mockResolvedValue({
      success: true,
      data: {
        id: 'evt-143-b',
        title: 'Event 143 B',
        date: eventDate,
        location: 'Lille',
      },
    });

    const result = await eventsService.createEvent(
      {
        title: 'Event 143 B',
        date: eventDate.toISOString(),
      },
      { email: 'fallback143@example.com' },
    );

    expect(result.id).toBe('evt-143-b');
    expect(notifyEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-143-b' }),
      'fallback143@example.com',
    );
  });

  it('uses default organizerName when user identity data is missing', async () => {
    notifyPushMock.mockResolvedValueOnce(undefined);
    notifyEmailMock.mockResolvedValueOnce({ success: true });

    const eventDate = new Date('2099-05-11T09:00:00.000Z');
    createEventMock.mockResolvedValue({
      success: true,
      data: {
        id: 'evt-143-c',
        title: 'Event 143 C',
        date: eventDate,
        location: null,
      },
    });

    const result = await eventsService.createEvent({
      title: 'Event 143 C',
      date: eventDate.toISOString(),
    });

    expect(result.id).toBe('evt-143-c');
    expect(notifyEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-143-c' }),
      'Organisateur inconnu',
    );
  });
});
