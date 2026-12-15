import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave8 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses string-date branch and fallback location in createEventWithInscriptions notifications', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    const notifSpy = spyOn(notificationService, 'notifyNewEvent').mockResolvedValueOnce(undefined);
    const emailNotifySpy = spyOn(emailNotificationService, 'notifyNewEvent').mockResolvedValueOnce({ success: true, data: undefined });

    const storageService = createStubbedStorageService({
      createEventWithInscriptions: vi.fn(async () => ({
        success: true as const,
        data: {
          event: {
            id: 'evt-wave8',
            title: 'Evenement Wave8',
            date: '2099-11-01T19:00:00.000Z',
            location: '',
          },
          initialInscriptions: [],
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const payload = {
      event: {
        title: 'Evenement Wave8',
        description: 'Description wave8',
        date: '2099-11-01T19:00:00.000Z',
      },
      initialInscriptions: [],
    };

    const result = await service.createEventWithInscriptions(payload, {
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada.wave8@example.com',
    });

    expect(result.event.id).toBe('evt-wave8');
    expect(notifSpy).toHaveBeenCalledWith({
      title: 'Evenement Wave8',
      date: '2099-11-01T19:00:00.000Z',
      location: 'Lieu à définir',
    });
    expect(emailNotifySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-wave8' }),
      'Ada Lovelace',
    );
  });
});
