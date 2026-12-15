import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave33 archimedes', () => {
  it('throws Unknown error message when createEventWithInscriptions fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        createEventWithInscriptions: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    const payload = {
      event: {
        title: 'Wave33 Event',
        description: 'Description wave33',
        date: '2099-12-31T09:00:00.000Z',
      },
      initialInscriptions: [],
    };

    await expectRejection(service.createEventWithInscriptions(payload), BadRequestException);
    await expectRejection(service.createEventWithInscriptions(payload), 'Unknown error');
  });
});
