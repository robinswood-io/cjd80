import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave21 archimedes', () => {
  it('throws BadRequestException in createEvent when storage fails with explicit error', async () => {
    const storageService = createStubbedStorageService({
        createEvent: vi.fn(async () => ({
          success: false as const,
          error: new Error('wave21-create-event-failure'),
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(
      service.createEvent({
        title: 'Wave21 Event',
        description: 'Valid payload for wave21',
        date: '2099-12-21T10:00:00.000Z',
      }), BadRequestException);
  });
});
