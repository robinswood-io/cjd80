import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave38 archimedes', () => {
  it('throws BadRequestException for invalid createUnsubscription payload before storage call', async () => {
    const createUnsubscriptionMock = vi.fn(async () => ({
      success: true as const,
      data: { id: 'unsub-wave38' },
    }));

    const storageService = createStubbedStorageService({
        createUnsubscription: createUnsubscriptionMock,
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.createUnsubscription({}), BadRequestException);
    expect(createUnsubscriptionMock).not.toHaveBeenCalled();
  });
});
