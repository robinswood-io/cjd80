import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectEqualUnknown, expectObjectContaining } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave44 archimedes', () => {
  it('returns updated event data in updateEvent success path', async () => {
    const storageService = createStubbedStorageService({
        updateEvent: vi.fn(async () => ({
          success: true as const,
          data: {
            id: 'evt-wave44',
            title: 'Wave44 Updated Event',
            description: 'Updated description wave44',
            date: '2099-12-31T16:00:00.000Z',
          },
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.updateEvent('evt-wave44', {
      title: 'Wave44 Updated Event',
      description: 'Updated description wave44',
      date: '2099-12-31T16:00:00.000Z',
    });

    expectEqualUnknown(
      result,
      expectObjectContaining({
        id: 'evt-wave44',
        title: 'Wave44 Updated Event',
      }),
    );
  });
});
