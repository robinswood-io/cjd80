import { describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave17 archimedes', () => {
  it('throws NotFoundException in deleteEvent when storage reports NotFoundError', async () => {
    const storageService = createStubbedStorageService({
        deleteEvent: vi.fn(async () => ({
          success: false as const,
          error: Object.assign(new Error('event missing'), { name: 'NotFoundError' }),
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.deleteEvent('evt-wave17'), NotFoundException);
  });
});
