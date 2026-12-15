import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave37 archimedes', () => {
  it('throws BadRequestException for invalid createInscription payload before storage call', async () => {
    const createInscriptionMock = vi.fn(async () => ({
      success: true as const,
      data: { id: 'insc-wave37' },
    }));

    const storageService = createStubbedStorageService({
        createInscription: createInscriptionMock,
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.createInscription({}), BadRequestException);
    expect(createInscriptionMock).not.toHaveBeenCalled();
  });
});
