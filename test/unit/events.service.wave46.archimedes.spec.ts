import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave46 archimedes', () => {
  it('throws Unknown error message in getEventInscriptions when storage fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        getEventInscriptions: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.getEventInscriptions('evt-wave46'), BadRequestException);
    await expectRejection(service.getEventInscriptions('evt-wave46'), 'Unknown error');
  });
});
