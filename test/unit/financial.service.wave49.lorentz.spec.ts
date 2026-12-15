import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type ExpenseStatsData = {
  totalExpensesInCents: number;
};

type SuccessResult = { success: true; data: ExpenseStatsData };

type StorageMock = {
  getExpenseStats: ReturnType<typeof vi.fn<(arg0?: string, arg1?: number) => Promise<SuccessResult>>>;
};

describe('FinancialService wave49 lorentz - getExpenseStats success undefined-args branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getExpenseStats: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('forwards undefined args and returns success payload', async () => {
    const payload: SuccessResult = {
      success: true,
      data: { totalExpensesInCents: 123456 },
    };
    storageMock.getExpenseStats.mockResolvedValue(payload);

    const result = await service.getExpenseStats(undefined, undefined);

    expect(storageMock.getExpenseStats).toHaveBeenCalledWith(undefined, undefined);
    const actualResult: unknown = result;
    expect(actualResult).toEqual(payload);
  });
});
