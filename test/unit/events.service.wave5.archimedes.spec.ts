import { describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave5 archimedes', () => {
  it('throws NotFoundException in updateEvent when storage returns NotFoundError', async () => {
    const missingEventError = new Error('event-not-found-wave5');
    Object.defineProperty(missingEventError, 'name', { value: 'NotFoundError' });

    const storageService = createStubbedStorageService({
        updateEvent: vi.fn(async () => ({
          success: false as const,
          error: missingEventError,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    const validUpdatePayload = {
      title: 'Mise a jour Event Wave5',
      description: 'Description valide',
      date: '2099-07-10T19:30:00.000Z',
      location: 'Amiens',
      maxParticipants: 80,
    };

    await expectRejection(service.updateEvent('9f48d72a-a719-44d1-bfd9-7375f8f80f2b', validUpdatePayload), NotFoundException);
  });
});
