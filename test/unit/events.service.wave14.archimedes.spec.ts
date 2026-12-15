import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave14 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses Date toISOString and full organizer name in createEvent notifications', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    const notifSpy = spyOn(notificationService, 'notifyNewEvent').mockResolvedValueOnce(undefined);
    const emailNotifySpy = spyOn(emailNotificationService, 'notifyNewEvent').mockResolvedValueOnce({ success: true, data: undefined });

    const eventDate = new Date('2099-11-14T10:30:00.000Z');

    const storageService = createStubbedStorageService({
      createEvent: vi.fn(async () => ({
        success: true as const,
        data: {
          id: 'evt-wave14',
          title: 'Evenement Wave14',
          date: eventDate,
          location: undefined,
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEvent(
      {
        title: 'Evenement Wave14',
        description: 'Description wave14',
        date: eventDate.toISOString(),
      },
      {
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
      },
    );

    expect(result.id).toBe('evt-wave14');
    expect(notifSpy).toHaveBeenCalledWith({
      title: 'Evenement Wave14',
      date: '2099-11-14T10:30:00.000Z',
      location: 'Lieu à définir',
    });
    expect(emailNotifySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-wave14' }),
      'Ada Lovelace',
    );
  });
});
