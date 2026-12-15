import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { ZodError } from 'zod';
import type { EventsService as EventsServiceType } from '../../server/src/events/events.service';
import type { FederationService as FederationServiceType } from '../../server/src/federation/federation.service';
import {
  asRecord,
  createIsolatedRequire,
  createStubbedStorageService,
  expectRejection,
  loadIsolatedModule,
} from '../utils/bun-test-compat';

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('EventsService iteration147', () => {
  let EventsServiceCtor: typeof EventsServiceType;
  let FederationServiceCtor: typeof FederationServiceType;
  let dbSelectMock: ReturnType<typeof vi.fn>;
  let loggerErrorMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    cjsRequire.resetModules();

    dbSelectMock = vi.fn();
    loggerErrorMock = vi.fn();

    cjsRequire.mockModule('../../server/lib/logger', () => ({
      logger: { info: vi.fn(), warn: vi.fn(), error: loggerErrorMock, debug: vi.fn() },
    }));

    cjsRequire.mockModule('../../server/db', () => ({
      db: {
        select: dbSelectMock,
      },
    }));

    cjsRequire.mockModule('../../server/notification-service', () => ({
      notificationService: { notifyNewEvent: vi.fn() },
    }));

    cjsRequire.mockModule('../../server/email-notification-service', () => ({
      emailNotificationService: { notifyNewEvent: vi.fn() },
    }));

    const actualSchema = asRecord(cjsRequire('../../shared/schema'));
    cjsRequire.mockModule('../../shared/schema', () => ({
      ...actualSchema,
      insertUnsubscriptionSchema: {
        parse: vi.fn((data: unknown) => {
          if (!data || typeof data !== 'object' || !('eventId' in data) || !data.eventId) {
            throw new ZodError([]);
          }
          return data;
        }),
      },
    }));

    EventsServiceCtor = loadIsolatedModule<{ EventsService: typeof EventsServiceType }>(
      cjsRequire,
      '../../server/src/events/events.service',
      ['EventsService'],
    ).EventsService;
    FederationServiceCtor = loadIsolatedModule<{ FederationService: typeof FederationServiceType }>(
      cjsRequire,
      '../../server/src/federation/federation.service',
      ['FederationService'],
    ).FederationService;
  });

  afterEach(() => {
    cjsRequire.resetModules();
  });

  it('throws BadRequestException when events stats query fails', async () => {
    dbSelectMock.mockImplementation(() => {
      throw new Error('stats-db-crash-147');
    });

    const service = new EventsServiceCtor(createStubbedStorageService({}), new FederationServiceCtor());

    await expectRejection(service.getEventsStats(), BadRequestException);
  });

  it('maps Zod validation error to BadRequestException in createUnsubscription', async () => {
    const service = new EventsServiceCtor(createStubbedStorageService({}), new FederationServiceCtor());

    await expectRejection(
      service.createUnsubscription({ email: 'missing-event-id@example.com' }),
      BadRequestException,
    );
  });

  it('continues when member activity tracking fails in createUnsubscription', async () => {
    const storageService = createStubbedStorageService({
      createUnsubscription: vi.fn(async () => ({ success: true, data: { id: 'unsub-147' } })),
      getEvent: vi.fn(async () => ({ success: true, data: { title: 'Event 147' } })),
      createOrUpdateMember: vi.fn(async () => {
        throw new Error('member-upsert-failed-147');
      }),
      trackMemberActivity: vi.fn(async () => ({ success: true })),
    });

    const service = new EventsServiceCtor(storageService, new FederationServiceCtor());

    const result = await service.createUnsubscription({
      eventId: 'evt-147',
      email: 'user147@example.com',
      name: 'User 147',
    });

    expect(result.id).toBe('unsub-147');
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Member activity tracking failed',
      expect.objectContaining({ email: 'user147@example.com', activityType: 'event_unregistered' }),
    );
  });
});
