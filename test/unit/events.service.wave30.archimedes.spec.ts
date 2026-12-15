import { afterEach, describe, expect, it, vi } from 'bun:test';
import { db } from '../../server/db';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService, patchMethod, restorePatchedMethods } from '../utils/bun-test-compat';

describe('EventsService wave30 archimedes', () => {
  afterEach(() => {
    restorePatchedMethods();
    vi.restoreAllMocks();
  });

  it('returns computed stats with rounded averageInscriptions when stats queries succeed', async () => {
    const firstFrom = vi.fn(async () => [
      {
        total: 3,
        upcoming: 2,
        past: 1,
      },
    ]);

    const secondFrom = vi.fn(async () => [
      {
        count: 5,
      },
    ]);

    const selectMock = vi.fn()
      .mockReturnValueOnce({ from: firstFrom })
      .mockReturnValueOnce({ from: secondFrom });
    patchMethod(db, 'select', selectMock);

    const service = new EventsService(createStubbedStorageService({}), new FederationService());

    const result = await service.getEventsStats();

    expect(result).toEqual({
      total: 3,
      upcoming: 2,
      past: 1,
      totalInscriptions: 5,
      averageInscriptions: 2,
    });
  });
});
