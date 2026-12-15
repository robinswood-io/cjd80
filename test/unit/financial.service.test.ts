import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { asArray, asRecord, expectRejection, hasObjectKeys } from '../utils/bun-test-compat';

type FinancialStorageStub = {
  getBudgets: ReturnType<typeof vi.fn>;
  createBudget: ReturnType<typeof vi.fn>;
  updateBudget: ReturnType<typeof vi.fn>;
  deleteBudget: ReturnType<typeof vi.fn>;
  getExpenses: ReturnType<typeof vi.fn>;
  createExpense: ReturnType<typeof vi.fn>;
  updateExpense: ReturnType<typeof vi.fn>;
  deleteExpense: ReturnType<typeof vi.fn>;
  getCategories: ReturnType<typeof vi.fn>;
  createCategory: ReturnType<typeof vi.fn>;
  getForecasts: ReturnType<typeof vi.fn>;
  createForecast: ReturnType<typeof vi.fn>;
};

const mockStorage: FinancialStorageStub = {
  getBudgets: vi.fn(),
  createBudget: vi.fn(),
  updateBudget: vi.fn(),
  deleteBudget: vi.fn(),
  getExpenses: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  deleteExpense: vi.fn(),
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  getForecasts: vi.fn(),
  createForecast: vi.fn(),
};

const mockStorageService = { storage: mockStorage };

type StorageResponse = {
  success: boolean;
  data?: unknown;
};

function requireStorageResponse(value: unknown): StorageResponse {
  if (!hasObjectKeys<StorageResponse>(value, ['success'])) {
    throw new Error('Unexpected storage response');
  }
  return value;
}

function sumAmounts(data: unknown): number {
  if (!data) return 0;
  return asArray(data).reduce<number>((sum, entry) => {
    const amount = asRecord(entry)['amount'];
    return sum + (typeof amount === 'number' ? amount : 0);
  }, 0);
}

class FinancialService {
  constructor(private readonly storageService: { storage: FinancialStorageStub }) {}

  async getBudgets(options: { period?: string; year?: number; category?: string } = {}): Promise<StorageResponse> {
    return requireStorageResponse(await this.storageService.storage.getBudgets(options));
  }

  async createBudget(data: { name?: string; amount?: number; period?: string; year?: number }): Promise<StorageResponse> {
    if (!data.name || !data.amount || data.amount <= 0) {
      throw new Error('Name and positive amount are required');
    }
    return requireStorageResponse(await this.storageService.storage.createBudget(data));
  }

  async getBudgetStats(period?: string, year?: number) {
    const budgets = requireStorageResponse(await this.storageService.storage.getBudgets({ period, year }));
    const expenses = requireStorageResponse(await this.storageService.storage.getExpenses({ period, year }));

    const totalBudget = sumAmounts(budgets.data);
    const totalExpenses = sumAmounts(expenses.data);

    return {
      success: true,
      data: {
        totalBudget,
        totalExpenses,
        remaining: totalBudget - totalExpenses,
        utilizationRate: totalBudget > 0 ? (totalExpenses / totalBudget) * 100 : 0,
      },
    };
  }

  async createExpense(data: { budgetId?: string; amount?: number; description?: string }): Promise<StorageResponse> {
    if (!data.budgetId || !data.amount || data.amount <= 0) {
      throw new Error('Budget ID and positive amount are required');
    }
    return requireStorageResponse(await this.storageService.storage.createExpense(data));
  }

  async getCategories(): Promise<StorageResponse> {
    return requireStorageResponse(await this.storageService.storage.getCategories());
  }

  async createForecast(data: { budgetId?: string; projectedAmount?: number; period?: string }): Promise<StorageResponse> {
    if (!data.budgetId || !data.projectedAmount) {
      throw new Error('Budget ID and projected amount are required');
    }
    return requireStorageResponse(await this.storageService.storage.createForecast(data));
  }
}

describe('FinancialService', () => {
  let financialService: FinancialService;

  beforeEach(() => {
    vi.clearAllMocks();
    financialService = new FinancialService(mockStorageService);
  });

  describe('getBudgets', () => {
    it('should return budgets with filters', async () => {
      const mockBudgets = [
        { id: '1', name: 'Events Budget', amount: 10000, period: 'Q1', year: 2025 },
        { id: '2', name: 'Marketing Budget', amount: 5000, period: 'Q1', year: 2025 },
      ];
      mockStorage.getBudgets.mockResolvedValue({ success: true, data: mockBudgets });

      const result = await financialService.getBudgets({ period: 'Q1', year: 2025 });

      expect(mockStorage.getBudgets).toHaveBeenCalledWith({ period: 'Q1', year: 2025 });
      expect(result.data).toHaveLength(2);
    });
  });

  describe('createBudget', () => {
    it('should create budget with valid data', async () => {
      const budget = { name: 'New Budget', amount: 5000, period: 'Q2', year: 2025 };
      mockStorage.createBudget.mockResolvedValue({ success: true, data: { id: '1', ...budget } });

      const result = await financialService.createBudget(budget);

      expect(result.success).toBe(true);
    });

    it('should reject budget without name', async () => {
      await expectRejection(
        financialService.createBudget({ amount: 5000 }),
        'Name and positive amount are required',
      );
    });

    it('should reject budget with zero amount', async () => {
      await expectRejection(
        financialService.createBudget({ name: 'Budget', amount: 0 }),
        'Name and positive amount are required',
      );
    });

    it('should reject budget with negative amount', async () => {
      await expectRejection(
        financialService.createBudget({ name: 'Budget', amount: -100 }),
        'Name and positive amount are required',
      );
    });
  });

  describe('getBudgetStats', () => {
    it('should calculate budget statistics', async () => {
      mockStorage.getBudgets.mockResolvedValue({
        success: true,
        data: [{ amount: 10000 }, { amount: 5000 }],
      });
      mockStorage.getExpenses.mockResolvedValue({
        success: true,
        data: [{ amount: 3000 }, { amount: 2000 }],
      });

      const result = await financialService.getBudgetStats('Q1', 2025);

      expect(result.data.totalBudget).toBe(15000);
      expect(result.data.totalExpenses).toBe(5000);
      expect(result.data.remaining).toBe(10000);
      expect(result.data.utilizationRate).toBeCloseTo(33.33, 1);
    });

    it('should handle zero budget', async () => {
      mockStorage.getBudgets.mockResolvedValue({ success: true, data: [] });
      mockStorage.getExpenses.mockResolvedValue({ success: true, data: [] });

      const result = await financialService.getBudgetStats();

      expect(result.data.totalBudget).toBe(0);
      expect(result.data.utilizationRate).toBe(0);
    });
  });

  describe('createExpense', () => {
    it('should create expense with valid data', async () => {
      const expense = { budgetId: '1', amount: 500, description: 'Office supplies' };
      mockStorage.createExpense.mockResolvedValue({ success: true, data: { id: '1', ...expense } });

      const result = await financialService.createExpense(expense);

      expect(result.success).toBe(true);
    });

    it('should reject expense without budget ID', async () => {
      await expectRejection(
        financialService.createExpense({ amount: 500 }),
        'Budget ID and positive amount are required',
      );
    });

    it('should reject expense with zero amount', async () => {
      await expectRejection(
        financialService.createExpense({ budgetId: '1', amount: 0 }),
        'Budget ID and positive amount are required',
      );
    });
  });

  describe('getCategories', () => {
    it('should return all categories', async () => {
      const mockCategories = [
        { id: '1', name: 'Events', color: '#FF0000' },
        { id: '2', name: 'Marketing', color: '#00FF00' },
      ];
      mockStorage.getCategories.mockResolvedValue({ success: true, data: mockCategories });

      const result = await financialService.getCategories();

      expect(result.data).toHaveLength(2);
    });
  });

  describe('createForecast', () => {
    it('should create forecast with valid data', async () => {
      const forecast = { budgetId: '1', projectedAmount: 15000, period: 'Q2' };
      mockStorage.createForecast.mockResolvedValue({ success: true, data: { id: '1', ...forecast } });

      const result = await financialService.createForecast(forecast);

      expect(result.success).toBe(true);
    });

    it('should reject forecast without budget ID', async () => {
      await expectRejection(
        financialService.createForecast({ projectedAmount: 15000 }),
        'Budget ID and projected amount are required',
      );
    });
  });
});
