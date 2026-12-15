import { afterEach, describe, expect, it, vi } from 'bun:test';
import { db } from '../../server/db';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService, patchMethod, restorePatchedMethods } from '../utils/bun-test-compat';

describe('EventsService wave39 archimedes', () => {
  afterEach(() => {
    restorePatchedMethods();
    vi.restoreAllMocks();
  });

  it('returns averageInscriptions=0 when total events is zero', async () => {
    const firstFrom = vi.fn(async () => [
      {
        total: 0,
        upcoming: 0,
        past: 0,
      },
    ]);

    const secondFrom = vi.fn(async () => [
      {
        count: 12,
      },
    ]);

    const selectMock = vi.fn()
      .mockReturnValueOnce({ from: firstFrom })
      .mockReturnValueOnce({ from: secondFrom });
    patchMethod(db, 'select', selectMock);

    const service = new EventsService(createStubbedStorageService({}), new FederationService());

    const result = await service.getEventsStats();

    expect(result).toEqual({
      total: 0,
      upcoming: 0,
      past: 0,
      totalInscriptions: 12,
      averageInscriptions: 0,
    });
  });
});
