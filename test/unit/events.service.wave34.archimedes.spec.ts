import { BadRequestException } from '@nestjs/common';
import { describe, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave34 archimedes', () => {
  it('throws Unknown error message when updateEvent fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        updateEvent: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    const payload = {
      title: 'Wave34 Event',
      description: 'Description wave34',
      date: '2099-12-31T10:00:00.000Z',
    };

    await expectRejection(service.updateEvent('evt-wave34', payload), BadRequestException);
    await expectRejection(service.updateEvent('evt-wave34', payload), 'Unknown error');
  });
});
