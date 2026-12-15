import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave7 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps success and logs warn when createEventWithInscriptions notification fails', async () => {
    const warnSpy = spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    spyOn(notificationService, 'notifyNewEvent').mockRejectedValueOnce(new Error('notif-wave7-failure'));
    const emailNotifySpy = spyOn(emailNotificationService, 'notifyNewEvent').mockResolvedValueOnce({ success: true, data: undefined });

    const storageService = createStubbedStorageService({
      createEventWithInscriptions: vi.fn(async () => ({
        success: true as const,
        data: {
          event: {
            id: 'evt-wave7',
            title: 'Evenement Wave7',
            date: new Date('2099-09-15T18:00:00.000Z'),
            location: undefined,
          },
          initialInscriptions: [],
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEventWithInscriptions(
      {
        event: {
          title: 'Evenement Wave7',
          date: '2099-09-15T18:00:00.000Z',
          description: 'Description wave7',
        },
        initialInscriptions: [],
      },
      { email: 'organizer.wave7@example.com' },
    );

    expect(result.event.id).toBe('evt-wave7');
    expect(emailNotifySpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      'Event notification failed',
      expect.objectContaining({ eventId: 'evt-wave7' }),
    );
  });
});
