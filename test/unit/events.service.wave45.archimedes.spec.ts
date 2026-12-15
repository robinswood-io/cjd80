import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave45 archimedes', () => {
  it('resolves without throwing in deleteEvent success path', async () => {
    const deleteEventMock = vi.fn(async () => ({
      success: true as const,
    }));

    const storageService = createStubbedStorageService({
        deleteEvent: deleteEventMock,
      });

    const service = new EventsService(storageService, new FederationService());

    expect(await service.deleteEvent('evt-wave45')).toBeUndefined();
    expect(deleteEventMock).toHaveBeenCalledWith('evt-wave45');
  });
});
