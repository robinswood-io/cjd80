import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave27 archimedes', () => {
  it('returns inscriptions list in getEventInscriptions when storage succeeds', async () => {
    const inscriptionsList = [
      {
        id: 'insc-wave27-1',
        eventId: 'evt-wave27',
        name: 'Wave Twenty Seven',
        email: 'wave27@example.com',
      },
    ];

    const storageService = createStubbedStorageService({
        getEventInscriptions: vi.fn(async () => ({
          success: true as const,
          data: inscriptionsList,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.getEventInscriptions('evt-wave27');

    const actualResult: unknown = result;

    expect(actualResult).toEqual(inscriptionsList);
  });
});
