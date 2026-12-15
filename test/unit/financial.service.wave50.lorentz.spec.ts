import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type BudgetStatsData = {
  totalBudgetInCents: number;
};

type SuccessResult = { success: true; data: BudgetStatsData };

type StorageMock = {
  getBudgetStats: ReturnType<typeof vi.fn<(arg0?: string, arg1?: number) => Promise<SuccessResult>>>;
};

describe('FinancialService wave50 lorentz - getBudgetStats success undefined-args branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getBudgetStats: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('forwards undefined args and returns success payload', async () => {
    const payload: SuccessResult = {
      success: true,
      data: { totalBudgetInCents: 987654 },
    };
    storageMock.getBudgetStats.mockResolvedValue(payload);

    const result = await service.getBudgetStats(undefined, undefined);

    expect(storageMock.getBudgetStats).toHaveBeenCalledWith(undefined, undefined);
    const actualResult: unknown = result;
    expect(actualResult).toEqual(payload);
  });
});
