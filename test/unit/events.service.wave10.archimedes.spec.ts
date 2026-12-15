import { describe, expect, it, vi } from 'bun:test';
import { EventsController } from '../../server/src/events/events.controller';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';
import { EventsService } from '../../server/src/events/events.service';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsController wave10 archimedes', () => {
  it('throws default fetch error when getEvents returns success=false without error payload', async () => {
    const getEventsMock = vi.fn(async () => ({
      success: false as const,
    }));

    const eventsService = new EventsService(createStubbedStorageService({}), new FederationService());
    Reflect.set(eventsService, 'getEvents', getEventsMock);
    const controller = new EventsController(eventsService);

    await expectRejection(controller.getEvents(undefined, undefined), 'Failed to fetch events');
    expect(getEventsMock).toHaveBeenCalledWith(1, 20);
  });
});
