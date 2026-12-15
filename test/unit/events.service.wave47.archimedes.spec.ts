import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { logger } from '../../server/lib/logger';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave47 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps createInscription successful when trackMemberActivity storage call fails', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    const errorSpy = spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    const storageService = createStubbedStorageService({
      createInscription: vi.fn(async () => ({
        success: true as const,
        data: { id: 'insc-wave47' },
      })),
      getEvent: vi.fn(async () => ({
        success: true as const,
        data: { title: 'Event Wave47' },
      })),
      createOrUpdateMember: vi.fn(async () => ({ success: true })),
      trackMemberActivity: vi.fn(async () => {
        throw new Error('wave47-track-failure');
      }),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createInscription({
      eventId: '22d4f304-7019-4e44-9878-081d6945e2fe',
      name: 'Wave Forty Seven',
      email: 'wave47@example.com',
    });

    expect(result.id).toBe('insc-wave47');
    expect(errorSpy).toHaveBeenCalledWith(
      'Member activity tracking failed',
      expect.objectContaining({
        email: 'wave47@example.com',
        activityType: 'event_registered',
      }),
    );
  });
});
