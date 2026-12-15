import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave42 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses full organizer name in createEventWithInscriptions notification email', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    spyOn(notificationService, 'notifyNewEvent').mockResolvedValueOnce(undefined);
    const emailNotifySpy = spyOn(emailNotificationService, 'notifyNewEvent').mockResolvedValueOnce({ success: true, data: undefined });

    const storageService = createStubbedStorageService({
      createEventWithInscriptions: vi.fn(async () => ({
        success: true as const,
        data: {
          event: {
            id: 'evt-wave42',
            title: 'Wave42 Event',
            date: '2099-12-31T14:00:00.000Z',
            location: 'Lyon',
          },
          initialInscriptions: [],
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEventWithInscriptions(
      {
        event: {
          title: 'Wave42 Event',
          description: 'Description wave42',
          date: '2099-12-31T14:00:00.000Z',
        },
        initialInscriptions: [],
      },
      {
        firstName: 'Grace',
        lastName: 'Hopper',
        email: 'grace@example.com',
      },
    );

    expect(result.event.id).toBe('evt-wave42');
    expect(emailNotifySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-wave42' }),
      'Grace Hopper',
    );
  });
});
