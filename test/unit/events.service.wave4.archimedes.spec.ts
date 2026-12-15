import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { logger } from '../../server/lib/logger';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave4 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses fallback event title when event exists but title is empty in createUnsubscription', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    const trackMemberActivityMock = vi.fn(async () => ({ success: true }));

    const storageService = createStubbedStorageService({
      createUnsubscription: vi.fn(async () => ({
        success: true as const,
        data: { id: 'unsub-wave4' },
      })),
      getEvent: vi.fn(async () => ({
        success: true as const,
        data: { title: '' },
      })),
      createOrUpdateMember: vi.fn(async () => ({ success: true })),
      trackMemberActivity: trackMemberActivityMock,
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createUnsubscription({
      eventId: 'd6f7d9df-e8f9-46b9-9707-2486f178449d',
      name: 'Wave Four',
      email: 'wave4@example.com',
      comments: 'Absent',
    });

    expect(result.id).toBe('unsub-wave4');
    expect(trackMemberActivityMock).toHaveBeenCalledWith(
      expect.objectContaining({
        entityTitle: 'Événement',
        activityType: 'event_unregistered',
      }),
    );
  });
});
