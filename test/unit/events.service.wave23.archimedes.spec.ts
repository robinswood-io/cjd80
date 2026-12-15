import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave23 archimedes', () => {
  it('throws BadRequestException for invalid createEvent payload before storage call', async () => {
    const createEventMock = vi.fn(async () => ({
      success: true as const,
      data: { id: 'evt-wave23' },
    }));

    const storageService = createStubbedStorageService({
        createEvent: createEventMock,
      });

    const service = new EventsService(storageService, new FederationService());

    await expectRejection(service.createEvent({}), BadRequestException);
    expect(createEventMock).not.toHaveBeenCalled();
  });
});
