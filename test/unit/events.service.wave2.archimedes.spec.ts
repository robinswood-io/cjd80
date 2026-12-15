import { describe, expect, it, vi } from 'bun:test';
import { EventsController } from '../../server/src/events/events.controller';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsController wave2 archimedes', () => {
  it('throws when getEvents service returns success=false branch', async () => {
    const getEventsMock = vi.fn(async () => ({
      success: false as const,
      error: new Error('wave2-events-fetch-failure'),
    }));

    const eventsService = new EventsService(createStubbedStorageService({}), new FederationService());
    Reflect.set(eventsService, 'getEvents', getEventsMock);
    const controller = new EventsController(eventsService);

    await expectRejection(controller.getEvents('3', '7'), 'wave2-events-fetch-failure');
    expect(getEventsMock).toHaveBeenCalledWith(3, 7);
  });
});
