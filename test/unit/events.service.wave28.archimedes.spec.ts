import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave28 archimedes', () => {
  it('throws Unknown error message in createUnsubscription when storage fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        createUnsubscription: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(
      service.createUnsubscription({
        eventId: 'cba4c1de-2df0-40ab-b8cd-c9eb55bebf6c',
        name: 'Wave Twenty Eight',
        email: 'wave28@example.com',
      }), BadRequestException);

    await expectRejection(
      service.createUnsubscription({
        eventId: 'cba4c1de-2df0-40ab-b8cd-c9eb55bebf6c',
        name: 'Wave Twenty Eight',
        email: 'wave28@example.com',
      }), 'Unknown error');
  });
});
