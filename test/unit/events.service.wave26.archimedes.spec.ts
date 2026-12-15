import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave26 archimedes', () => {
  it('throws BadRequestException in deleteEvent when storage error is not NotFoundError', async () => {
    const storageService = createStubbedStorageService({
        deleteEvent: vi.fn(async () => ({
          success: false as const,
          error: new Error('wave26-delete-failure'),
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.deleteEvent('evt-wave26'), BadRequestException);
  });
});
