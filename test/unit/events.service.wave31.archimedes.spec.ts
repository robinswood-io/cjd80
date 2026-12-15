import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave31 archimedes', () => {
  it('forwards default pagination to storage in getEvents', async () => {
    const getEventsMock = vi.fn(async () => ({
      success: true as const,
      data: [{ id: 'evt-wave31' }],
      total: 1,
    }));

    const storageService = createStubbedStorageService({
        getEvents: getEventsMock,
      });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.getEvents();

    const actualResult: unknown = result;

    expect(actualResult).toEqual({
      success: true,
      data: [{ id: 'evt-wave31' }],
      total: 1,
    });
    expect(getEventsMock).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });
});
