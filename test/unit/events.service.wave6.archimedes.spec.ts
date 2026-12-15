import { describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave6 archimedes', () => {
  it('throws BadRequestException in createUnsubscription when storage reports failure', async () => {
    const storageService = createStubbedStorageService({
        createUnsubscription: vi.fn(async () => ({
          success: false as const,
          error: new Error('duplicate-unsubscription-wave6'),
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(
      service.createUnsubscription({
        eventId: 'ea2f0d6a-a56d-4bf7-8e4b-7c24d5d2a5bc',
        name: 'Wave Six Member',
        email: 'wavesix.member@example.com',
        comments: 'Empêchement',
      }), BadRequestException);
  });
});
