import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave35 archimedes', () => {
  it('throws Unknown error message when deleteEvent fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        deleteEvent: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.deleteEvent('evt-wave35'), BadRequestException);
    await expectRejection(service.deleteEvent('evt-wave35'), 'Unknown error');
  });
});
