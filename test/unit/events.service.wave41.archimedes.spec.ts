import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave41 archimedes', () => {
  it('throws BadRequestException in createEventWithInscriptions when storage returns explicit error', async () => {
    const storageService = createStubbedStorageService({
        createEventWithInscriptions: vi.fn(async () => ({
          success: false as const,
          error: new Error('wave41-storage-error'),
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(
      service.createEventWithInscriptions({
        event: {
          title: 'Wave41 Event',
          description: 'Description wave41',
          date: '2099-12-31T13:00:00.000Z',
        },
        initialInscriptions: [],
      }), BadRequestException);
  });
});
