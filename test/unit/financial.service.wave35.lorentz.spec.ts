import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type ComparisonData = {
  first: { period: string; year: number };
  second: { period: string; year: number };
};

type SuccessResult = { success: true; data: ComparisonData };

type StorageMock = {
  getFinancialComparison: ReturnType<
    typeof vi.fn<(arg0: { period: string; year: number }, arg1: { period: string; year: number }) => Promise<SuccessResult>>
  >;
};

describe('FinancialService wave35 lorentz - getFinancialComparison success mapping branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getFinancialComparison: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('maps period/year pairs to object arguments and returns success payload', async () => {
    const payload: SuccessResult = {
      success: true,
      data: {
        first: { period: 'Q1', year: 2024 },
        second: { period: 'Q1', year: 2025 },
      },
    };
    storageMock.getFinancialComparison.mockResolvedValue(payload);

    const result = await service.getFinancialComparison('Q1', 2024, 'Q1', 2025);

    expect(storageMock.getFinancialComparison).toHaveBeenCalledWith(
      { period: 'Q1', year: 2024 },
      { period: 'Q1', year: 2025 },
    );
    const actualResult: unknown = result;
    expect(actualResult).toEqual(payload);
  });
});
