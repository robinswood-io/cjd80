import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave43 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps createEventWithInscriptions successful when email notification fails after event notification', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    const warnSpy = spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    const notifSpy = spyOn(notificationService, 'notifyNewEvent').mockResolvedValueOnce(undefined);
    const emailNotifySpy = spyOn(emailNotificationService, 'notifyNewEvent').mockRejectedValueOnce(new Error('wave43-email-failure'));

    const storageService = createStubbedStorageService({
      createEventWithInscriptions: vi.fn(async () => ({
        success: true as const,
        data: {
          event: {
            id: 'evt-wave43',
            title: 'Wave43 Event',
            date: '2099-12-31T15:00:00.000Z',
            location: 'Paris',
          },
          initialInscriptions: [],
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEventWithInscriptions({
      event: {
        title: 'Wave43 Event',
        description: 'Description wave43',
        date: '2099-12-31T15:00:00.000Z',
      },
      initialInscriptions: [],
    });

    expect(result.event.id).toBe('evt-wave43');
    expect(notifSpy).toHaveBeenCalledTimes(1);
    expect(emailNotifySpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      'Event notification failed',
      expect.objectContaining({ eventId: 'evt-wave43' }),
    );
  });
});
