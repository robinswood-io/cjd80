import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { emailNotificationService } from '../../server/email-notification-service';
import { logger } from '../../server/lib/logger';
import { notificationService } from '../../server/notification-service';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave11 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses default organizer label in createEventWithInscriptions when user is missing', async () => {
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
            id: 'evt-wave11',
            title: 'Evenement Wave11',
            date: '2099-12-12T18:00:00.000Z',
            location: 'Lille',
          },
          initialInscriptions: [],
        },
      })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createEventWithInscriptions({
      event: {
        title: 'Evenement Wave11',
        description: 'Description wave11',
        date: '2099-12-12T18:00:00.000Z',
      },
      initialInscriptions: [],
    });

    expect(result.event.id).toBe('evt-wave11');
    expect(emailNotifySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt-wave11' }),
      'Organisateur inconnu',
    );
  });
});
