import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave22 archimedes', () => {
  it('throws Unknown error message in createEvent when storage fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        createEvent: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(
      service.createEvent({
        title: 'Wave22 Event',
        description: 'Valid payload for wave22',
        date: '2099-12-22T10:00:00.000Z',
      }), BadRequestException);

    await expectRejection(
      service.createEvent({
        title: 'Wave22 Event',
        description: 'Valid payload for wave22',
        date: '2099-12-22T10:00:00.000Z',
      }), 'Unknown error');
  });
});
