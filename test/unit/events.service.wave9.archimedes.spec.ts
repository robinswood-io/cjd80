import { afterEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { db } from '../../server/db';
import { logger } from '../../server/lib/logger';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';
import { createStubbedStorageService, expectAny, expectObjectContaining, expectRejection, patchMethod, restorePatchedMethods } from '../utils/bun-test-compat';

describe('EventsService wave9 archimedes', () => {
  afterEach(() => {
    restorePatchedMethods();
    vi.restoreAllMocks();
  });

  it('throws BadRequestException when second stats query fails after first succeeds', async () => {
    spyOn(logger, 'info').mockImplementation(() => logger);
    spyOn(logger, 'warn').mockImplementation(() => logger);
    const errorSpy = spyOn(logger, 'error').mockImplementation(() => logger);
    spyOn(logger, 'debug').mockImplementation(() => logger);

    const firstFrom = vi.fn(async () => [
      {
        total: 2,
        upcoming: 1,
        past: 1,
      },
    ]);

    const secondFrom = vi.fn(async () => {
      throw new Error('wave9-inscriptions-count-failure');
    });

    const selectMock = vi.fn()
      .mockReturnValueOnce({ from: firstFrom })
      .mockReturnValueOnce({ from: secondFrom });
    patchMethod(db, 'select', selectMock);

    const service = new EventsService(createStubbedStorageService({}), new FederationService());

    await expectRejection(service.getEventsStats(), BadRequestException);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to get events stats',
      expectObjectContaining({ error: expectAny(Error) }),
    );
  });
});
