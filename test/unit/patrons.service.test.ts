import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { expectRejection, hasObjectKeys } from '../utils/bun-test-compat';

type PatronsStorageStub = {
  createPatron: ReturnType<typeof vi.fn>;
  getPatrons: ReturnType<typeof vi.fn>;
  getPatronById: ReturnType<typeof vi.fn>;
  updatePatron: ReturnType<typeof vi.fn>;
  deletePatron: ReturnType<typeof vi.fn>;
  createPatronDonation: ReturnType<typeof vi.fn>;
  getPatronDonations: ReturnType<typeof vi.fn>;
  createPatronUpdate: ReturnType<typeof vi.fn>;
  createEventSponsorship: ReturnType<typeof vi.fn>;
  getEventSponsorships: ReturnType<typeof vi.fn>;
  proposeIdeaPatron: ReturnType<typeof vi.fn>;
  createTrackingMetric: ReturnType<typeof vi.fn>;
};

const mockStorage: PatronsStorageStub = {
  createPatron: vi.fn(),
  getPatrons: vi.fn(),
  getPatronById: vi.fn(),
  updatePatron: vi.fn(),
  deletePatron: vi.fn(),
  createPatronDonation: vi.fn(),
  getPatronDonations: vi.fn(),
  createPatronUpdate: vi.fn(),
  createEventSponsorship: vi.fn(),
  getEventSponsorships: vi.fn(),
  proposeIdeaPatron: vi.fn(),
  createTrackingMetric: vi.fn(),
};

const mockStorageService = { storage: mockStorage };

type StorageResponse = {
  success: boolean;
  data?: unknown;
};

type PatronsPageResponse = {
  success: boolean;
  data: {
    data: unknown[];
    total: number;
  };
};

function requireStorageResponse(value: unknown): StorageResponse {
  if (!hasObjectKeys<StorageResponse>(value, ['success'])) {
    throw new Error('Unexpected storage response');
  }
  return value;
}

class PatronsService {
  constructor(private readonly storageService: { storage: PatronsStorageStub }) {}

  async proposePatron(data: unknown): Promise<StorageResponse> {
    const result = requireStorageResponse(await this.storageService.storage.createPatron(data));
    if (result.success && hasObjectKeys<{ id: string }>(result.data, ['id'])) {
      await this.storageService.storage.createTrackingMetric({
        entityType: 'patron',
        entityId: result.data.id,
        metricType: 'proposal',
        value: 1,
      });
    }
    return result;
  }

  async getPatrons(page = 1, limit = 20, status?: string, search?: string): Promise<PatronsPageResponse> {
    const raw: unknown = await this.storageService.storage.getPatrons({ page, limit, status, search });
    if (!hasObjectKeys<PatronsPageResponse>(raw, ['success', 'data'])) {
      throw new Error('Unexpected patrons response');
    }
    return raw;
  }

  async createPatronDonation(data: { patronId?: string; amount?: number; description?: string }): Promise<StorageResponse> {
    if (!data.amount || data.amount <= 0) {
      throw new Error('Invalid donation amount');
    }
    return requireStorageResponse(await this.storageService.storage.createPatronDonation(data));
  }

  async createEventSponsorship(data: { patronId?: string; eventId?: string; amount?: number }): Promise<StorageResponse> {
    if (!data.patronId || !data.eventId) {
      throw new Error('Patron and event are required');
    }
    return requireStorageResponse(await this.storageService.storage.createEventSponsorship(data));
  }
}

describe('PatronsService', () => {
  let patronsService: PatronsService;

  beforeEach(() => {
    vi.clearAllMocks();
    patronsService = new PatronsService(mockStorageService);
  });

  describe('proposePatron', () => {
    it('should create patron and track metric', async () => {
      const patronData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        company: 'Acme Inc',
      };
      mockStorage.createPatron.mockResolvedValue({ success: true, data: { id: '1', ...patronData } });
      mockStorage.createTrackingMetric.mockResolvedValue({ success: true });

      const result = await patronsService.proposePatron(patronData);

      expect(mockStorage.createPatron).toHaveBeenCalledWith(patronData);
      expect(mockStorage.createTrackingMetric).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it('should not track metric on creation failure', async () => {
      mockStorage.createPatron.mockResolvedValue({ success: false });

      await patronsService.proposePatron({});

      expect(mockStorage.createTrackingMetric).not.toHaveBeenCalled();
    });
  });

  describe('getPatrons', () => {
    it('should return paginated patrons', async () => {
      const mockPatrons = [
        { id: '1', firstName: 'John', lastName: 'Doe', status: 'active' },
        { id: '2', firstName: 'Jane', lastName: 'Smith', status: 'pending' },
      ];
      mockStorage.getPatrons.mockResolvedValue({ success: true, data: { data: mockPatrons, total: 2 } });

      const result = await patronsService.getPatrons(1, 20);

      expect(mockStorage.getPatrons).toHaveBeenCalledWith({ page: 1, limit: 20, status: undefined, search: undefined });
      expect(result.data.data).toHaveLength(2);
    });

    it('should filter by status', async () => {
      mockStorage.getPatrons.mockResolvedValue({ success: true, data: { data: [], total: 0 } });

      await patronsService.getPatrons(1, 20, 'active');

      expect(mockStorage.getPatrons).toHaveBeenCalledWith({ page: 1, limit: 20, status: 'active', search: undefined });
    });

    it('should filter by search term', async () => {
      mockStorage.getPatrons.mockResolvedValue({ success: true, data: { data: [], total: 0 } });

      await patronsService.getPatrons(1, 20, undefined, 'john');

      expect(mockStorage.getPatrons).toHaveBeenCalledWith({ page: 1, limit: 20, status: undefined, search: 'john' });
    });
  });

  describe('createPatronDonation', () => {
    it('should create donation with valid amount', async () => {
      const donation = { patronId: '1', amount: 1000, description: 'Annual donation' };
      mockStorage.createPatronDonation.mockResolvedValue({ success: true, data: { id: '1', ...donation } });

      const result = await patronsService.createPatronDonation(donation);

      expect(result.success).toBe(true);
    });

    it('should reject donation with zero amount', async () => {
      await expectRejection(
        patronsService.createPatronDonation({ patronId: '1', amount: 0 }),
        'Invalid donation amount',
      );
    });

    it('should reject donation with negative amount', async () => {
      await expectRejection(
        patronsService.createPatronDonation({ patronId: '1', amount: -100 }),
        'Invalid donation amount',
      );
    });
  });

  describe('createEventSponsorship', () => {
    it('should create sponsorship with valid data', async () => {
      const sponsorship = { patronId: '1', eventId: '1', amount: 500 };
      mockStorage.createEventSponsorship.mockResolvedValue({ success: true, data: { id: '1', ...sponsorship } });

      const result = await patronsService.createEventSponsorship(sponsorship);

      expect(result.success).toBe(true);
    });

    it('should reject sponsorship without patron', async () => {
      await expectRejection(
        patronsService.createEventSponsorship({ eventId: '1' }),
        'Patron and event are required',
      );
    });

    it('should reject sponsorship without event', async () => {
      await expectRejection(
        patronsService.createEventSponsorship({ patronId: '1' }),
        'Patron and event are required',
      );
    });
  });
});
