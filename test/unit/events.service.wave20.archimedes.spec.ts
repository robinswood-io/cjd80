import { describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave20 archimedes', () => {
  it('throws default BadRequestException message in createInscription when storage fails without error payload', async () => {
    const storageService = createStubbedStorageService({
        createInscription: vi.fn(async () => ({
          success: false as const,
        })),
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(
      service.createInscription({
        eventId: '9b4df455-5f87-4185-b589-fbcbd5fd1d0e',
        name: 'Wave Twenty',
        email: 'wave20@example.com',
      }), BadRequestException);

    await expectRejection(
      service.createInscription({
        eventId: '9b4df455-5f87-4185-b589-fbcbd5fd1d0e',
        name: 'Wave Twenty',
        email: 'wave20@example.com',
      }), 'Unknown error');
  });
});
