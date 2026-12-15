import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { logger } from '../../server/lib/logger';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('EventsService wave19 archimedes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps createInscription successful when member activity tracking fails internally', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    const errorSpy = spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    const storageService = createStubbedStorageService({
      createInscription: vi.fn(async () => ({
        success: true as const,
        data: { id: 'insc-wave19' },
      })),
      getEvent: vi.fn(async () => ({
        success: true as const,
        data: { title: 'Event Wave19' },
      })),
      createOrUpdateMember: vi.fn(async () => {
        throw new Error('member-upsert-failed');
      }),
      trackMemberActivity: vi.fn(async () => ({ success: true })),
    });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createInscription({
      eventId: '67d6e875-22bf-46fb-8f67-59629997d9c5',
      name: 'Wave Nineteen',
      email: 'wave19@example.com',
    });

    expect(result.id).toBe('insc-wave19');
    expect(errorSpy).toHaveBeenCalledWith(
      'Member activity tracking failed',
      expect.objectContaining({
        email: 'wave19@example.com',
        activityType: 'event_registered',
      }),
    );
  });
});
