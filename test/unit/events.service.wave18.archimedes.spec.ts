import { describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave18 archimedes', () => {
  it('throws BadRequestException in getEventInscriptions when storage returns failure', async () => {
    const storageService = createStubbedStorageService({
        getEventInscriptions: vi.fn(async () => ({
          success: false as const,
          error: new Error('inscriptions-fetch-failed'),
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.getEventInscriptions('evt-wave18'), BadRequestException);
  });
});
