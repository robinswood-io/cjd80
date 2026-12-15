import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection, hasObjectKeys } from '../utils/bun-test-compat';

type EventsStorageStub = {
  getEvents: ReturnType<typeof vi.fn>;
  createEvent: ReturnType<typeof vi.fn>;
  createEventWithInscriptions: ReturnType<typeof vi.fn>;
  updateEvent: ReturnType<typeof vi.fn>;
  deleteEvent: ReturnType<typeof vi.fn>;
  updateEventStatus: ReturnType<typeof vi.fn>;
  getEventInscriptions: ReturnType<typeof vi.fn>;
  createInscription: ReturnType<typeof vi.fn>;
  deleteInscription: ReturnType<typeof vi.fn>;
  createUnsubscription: ReturnType<typeof vi.fn>;
  isDuplicateEvent: ReturnType<typeof vi.fn>;
  hasUserRegistered: ReturnType<typeof vi.fn>;
};

const mockStorage: EventsStorageStub = {
  getEvents: vi.fn(),
  createEvent: vi.fn(),
  createEventWithInscriptions: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  updateEventStatus: vi.fn(),
  getEventInscriptions: vi.fn(),
  createInscription: vi.fn(),
  deleteInscription: vi.fn(),
  createUnsubscription: vi.fn(),
  isDuplicateEvent: vi.fn(),
  hasUserRegistered: vi.fn(),
};

const mockStorageService = {
  storage: mockStorage,
};

type SuccessResult = {
  success: boolean;
  data?: unknown;
};

type CreateWithInscriptionsResult = {
  success: boolean;
  data: {
    event: { id: string; title: string; date: Date };
    inscriptions: Array<{ id: string; name: string; email: string }>;
  };
};

function requireSuccessResult(value: unknown): SuccessResult {
  if (!hasObjectKeys<SuccessResult>(value, ['success'])) {
    throw new Error('Unexpected storage response');
  }
  return value;
}

class EventsService {
  constructor(private readonly storageService: { storage: EventsStorageStub }) {}

  async getEvents(page = 1, limit = 20): Promise<unknown> {
    return this.storageService.storage.getEvents({ page, limit });
  }

  async createEvent(data: unknown): Promise<SuccessResult> {
    return requireSuccessResult(await this.storageService.storage.createEvent(data));
  }

  async createEventWithInscriptions(
    data: unknown,
    inscriptions: unknown[],
  ): Promise<CreateWithInscriptionsResult> {
    const raw: unknown = await this.storageService.storage.createEventWithInscriptions(data, inscriptions);
    if (!hasObjectKeys<CreateWithInscriptionsResult>(raw, ['success', 'data'])) {
      throw new Error('Unexpected storage response');
    }
    return raw;
  }

  async updateEventStatus(id: string, status: string): Promise<unknown> {
    const validStatuses = ['draft', 'published', 'archived', 'cancelled'];
    if (!validStatuses.includes(status)) {
      throw new Error('Invalid status');
    }
    return this.storageService.storage.updateEventStatus(id, status);
  }

  async createInscription(data: { eventId: string; email: string; name: string }): Promise<SuccessResult> {
    const alreadyRegistered = Boolean(
      await this.storageService.storage.hasUserRegistered(data.eventId, data.email),
    );
    if (alreadyRegistered) {
      throw new Error('Already registered');
    }
    return requireSuccessResult(await this.storageService.storage.createInscription(data));
  }

  async createUnsubscription(data: unknown): Promise<SuccessResult> {
    return requireSuccessResult(await this.storageService.storage.createUnsubscription(data));
  }
}

describe('EventsService', () => {
  let eventsService: EventsService;

  beforeEach(() => {
    vi.clearAllMocks();
    eventsService = new EventsService(mockStorageService);
  });

  describe('getEvents', () => {
    it('should return paginated events', async () => {
      const mockResult = {
        success: true,
        data: {
          data: [{ id: '1', title: 'Event 1', status: 'published' }],
          total: 1,
          page: 1,
          limit: 20,
        },
      };
      mockStorage.getEvents.mockResolvedValue(mockResult);

      const result = await eventsService.getEvents(1, 20);

      expect(mockStorage.getEvents).toHaveBeenCalledWith({ page: 1, limit: 20 });
      expect(result).toEqual(mockResult);
    });
  });

  describe('createEvent', () => {
    it('should create event with valid data', async () => {
      const newEvent = {
        title: 'New Event',
        description: 'Description',
        date: new Date('2025-12-25'),
        location: 'Amiens',
        capacity: 50,
      };
      mockStorage.createEvent.mockResolvedValue({
        success: true,
        data: { id: '1', ...newEvent, status: 'draft' },
      });

      const result = await eventsService.createEvent(newEvent);

      expect(mockStorage.createEvent).toHaveBeenCalledWith(newEvent);
      expect(result.success).toBe(true);
    });
  });

  describe('createEventWithInscriptions', () => {
    it('should create event with initial inscriptions', async () => {
      const event = { title: 'Event', date: new Date() };
      const inscriptions = [
        { name: 'User 1', email: 'user1@example.com' },
        { name: 'User 2', email: 'user2@example.com' },
      ];
      mockStorage.createEventWithInscriptions.mockResolvedValue({
        success: true,
        data: {
          event: { id: '1', ...event },
          inscriptions: inscriptions.map((i, idx) => ({ id: String(idx), ...i })),
        },
      });

      const result = await eventsService.createEventWithInscriptions(event, inscriptions);

      expect(mockStorage.createEventWithInscriptions).toHaveBeenCalledWith(event, inscriptions);
      expect(result.data.inscriptions).toHaveLength(2);
    });
  });

  describe('updateEventStatus', () => {
    it('should update status for valid status', async () => {
      mockStorage.updateEventStatus.mockResolvedValue({ success: true });

      await eventsService.updateEventStatus('1', 'published');

      expect(mockStorage.updateEventStatus).toHaveBeenCalledWith('1', 'published');
    });

    it('should reject invalid status', async () => {
      await expectRejection(eventsService.updateEventStatus('1', 'invalid'), 'Invalid status');
    });

    const validStatuses = ['draft', 'published', 'archived', 'cancelled'];
    validStatuses.forEach((status) => {
      it(`should accept ${status} status`, async () => {
        mockStorage.updateEventStatus.mockResolvedValue({ success: true });

        await eventsService.updateEventStatus('1', status);
        expect(mockStorage.updateEventStatus).toHaveBeenCalledWith('1', status);
      });
    });
  });

  describe('createInscription', () => {
    it('should create inscription for new user', async () => {
      const inscription = {
        eventId: '1',
        name: 'Test User',
        email: 'test@example.com',
      };
      mockStorage.hasUserRegistered.mockResolvedValue(false);
      mockStorage.createInscription.mockResolvedValue({
        success: true,
        data: { id: '1', ...inscription },
      });

      const result = await eventsService.createInscription(inscription);

      expect(result.success).toBe(true);
    });

    it('should reject duplicate inscription', async () => {
      mockStorage.hasUserRegistered.mockResolvedValue(true);

      await expectRejection(
        eventsService.createInscription({
          eventId: '1',
          name: 'Test',
          email: 'existing@example.com',
        }),
        'Already registered',
      );
    });
  });

  describe('createUnsubscription', () => {
    it('should record unsubscription', async () => {
      const unsubscription = {
        eventId: '1',
        name: 'Test User',
        email: 'test@example.com',
        reason: 'Cannot attend',
      };
      mockStorage.createUnsubscription.mockResolvedValue({
        success: true,
        data: { id: '1', ...unsubscription },
      });

      const result = await eventsService.createUnsubscription(unsubscription);

      expect(mockStorage.createUnsubscription).toHaveBeenCalledWith(unsubscription);
      expect(result.success).toBe(true);
    });
  });
});
