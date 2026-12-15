import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave40 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses user email as organizer name fallback in createEvent notifications', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    spyOn(notificationService, 'notifyNewEvent').mockResolvedValueOnce(undefined);
    const emailNotifySpy = spyOn(emailNotificationService, 'notifyNewEvent').mockResolvedValueOnce({ success: true, data: undefined });

    const storageService = createStubbedStorageService({
      createEvent: vi.fn(async () => ({
        success: true as const,
        data: {
          id: 'evt-wave40',
          title: 'Wave40 Event',
          date: '2099-12-31T12:00:00.000Z',
          location: 'Bordeaux',
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEvent(
      {
        title: 'Wave40 Event',
        description: 'Description wave40',
        date: '2099-12-31T12:00:00.000Z',
      },
      { email: 'organizer40@example.com' },
    );

    expect(result.id).toBe('evt-wave40');
    expect(emailNotifySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-wave40' }),
      'organizer40@example.com',
    );
  });
});
