import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave32 archimedes', () => {
  it('forwards explicit pagination to storage in getEvents', async () => {
    const getEventsMock = vi.fn(async () => ({
      success: true as const,
      data: [{ id: 'evt-wave32' }],
      total: 1,
    }));

    const storageService = createStubbedStorageService({
        getEvents: getEventsMock,
      });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.getEvents(4, 7);

    const actualResult: unknown = result;

    expect(actualResult).toEqual({
      success: true,
      data: [{ id: 'evt-wave32' }],
      total: 1,
    });
    expect(getEventsMock).toHaveBeenCalledWith({ page: 4, limit: 7 });
  });
});
