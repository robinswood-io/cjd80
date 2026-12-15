import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave15 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps createEvent successful when notification throws and logs warning', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    const warnSpy = spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);
    spyOn(notificationService, 'notifyNewEvent').mockRejectedValueOnce(new Error('wave15-notif-fail'));
    spyOn(emailNotificationService, 'notifyNewEvent').mockResolvedValueOnce({ success: true, data: undefined });

    const storageService = createStubbedStorageService({
      createEvent: vi.fn(async () => ({
        success: true as const,
        data: {
          id: 'evt-wave15',
          title: 'Evenement Wave15',
          date: '2099-11-15T09:00:00.000Z',
          location: 'Nantes',
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEvent({
      title: 'Evenement Wave15',
      description: 'Description wave15',
      date: '2099-11-15T09:00:00.000Z',
    });

    expect(result.id).toBe('evt-wave15');
    expect(warnSpy).toHaveBeenCalledWith(
      'Event notification failed',
      expect.objectContaining({ eventId: 'evt-wave15' }),
    );
  });
});
