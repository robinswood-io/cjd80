import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { logger } from '../../server/lib/logger';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave3 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses fallback event title when getEvent lookup fails in createInscription', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    const trackMemberActivityMock = vi.fn(async () => ({ success: true }));

    const storageService = createStubbedStorageService({
      createInscription: vi.fn(async () => ({
        success: true as const,
        data: { id: 'insc-wave3' },
      })),
      getEvent: vi.fn(async () => ({
        success: false as const,
        error: new Error('wave3-event-missing'),
      })),
      createOrUpdateMember: vi.fn(async () => ({ success: true })),
      trackMemberActivity: trackMemberActivityMock,
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createInscription({
      eventId: '6f10f4fb-0c83-4697-95eb-6986cd7f6ca8',
      name: 'Wave Three',
      email: 'wave3@example.com',
      company: 'CJD',
      phone: '+33123456789',
    });

    expect(result.id).toBe('insc-wave3');
    expect(trackMemberActivityMock).toHaveBeenCalledWith(
      expect.objectContaining({
        entityTitle: 'Événement',
        activityType: 'event_registered',
      }),
    );
  });
});
