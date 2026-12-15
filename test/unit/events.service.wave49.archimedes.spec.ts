import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { logger } from '../../server/lib/logger';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave49 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps createUnsubscription successful when member upsert fails during activity tracking', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    const errorSpy = spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    const storageService = createStubbedStorageService({
      createUnsubscription: vi.fn(async () => ({
        success: true as const,
        data: { id: 'unsub-wave49' },
      })),
      getEvent: vi.fn(async () => ({
        success: true as const,
        data: { title: 'Event Wave49' },
      })),
      createOrUpdateMember: vi.fn(async () => {
        throw new Error('wave49-member-upsert-failure');
      }),
      trackMemberActivity: vi.fn(async () => ({ success: true })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createUnsubscription({
      eventId: 'f7656e35-29fa-4bf8-84ff-e184dc2f6b8d',
      name: 'Wave Forty Nine',
      email: 'wave49@example.com',
    });

    expect(result.id).toBe('unsub-wave49');
    expect(errorSpy).toHaveBeenCalledWith(
      'Member activity tracking failed',
      expect.objectContaining({
        email: 'wave49@example.com',
        activityType: 'event_unregistered',
      }),
    );
  });
});
