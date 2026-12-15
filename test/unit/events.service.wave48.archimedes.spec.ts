import { describe, expect, it, vi } from 'bun:test';
import { EventsService } from '../../server/src/events/events.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';
import { FederationService } from '../../server/src/federation/federation.service';

describe('EventsService wave48 archimedes', () => {
  it('stores empty lastName when inscription name contains a single word', async () => {
    const createOrUpdateMemberMock = vi.fn(async () => ({ success: true }));

    const storageService = createStubbedStorageService({
        createInscription: vi.fn(async () => ({
          success: true as const,
          data: { id: 'insc-wave48' },
        })),
        getEvent: vi.fn(async () => ({
          success: true as const,
          data: { title: 'Event Wave48' },
        })),
        createOrUpdateMember: createOrUpdateMemberMock,
        trackMemberActivity: vi.fn(async () => ({ success: true })),
      });

    const service = new EventsService(storageService, new FederationService());

    const result = await service.createInscription({
      eventId: 'e4f4b9a4-0a13-454f-98d4-d37eab8e2217',
      name: 'Mononym',
      email: 'wave48@example.com',
    });

    expect(result.id).toBe('insc-wave48');
    expect(createOrUpdateMemberMock).toHaveBeenCalledWith({
      email: 'wave48@example.com',
      firstName: 'Mononym',
      lastName: '',
      company: undefined,
      phone: undefined,
    });
  });
});
