import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialController } from '../../server/src/financial/financial.controller';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type ExpenseStatsResponse = {
  success: true;
  data: {
    totalExpenses: number;
  };
};

type ServiceMock = {
  getExpenseStats: ReturnType<
    typeof vi.fn<(arg0?: string, arg1?: number) => Promise<ExpenseStatsResponse>>
  >;
};

describe('FinancialController wave7 lorentz - getExpenseStats year undefined branch', () => {
  let controller: FinancialController;
  let serviceMock: ServiceMock;

  beforeEach(() => {
    serviceMock = {
      getExpenseStats: vi.fn(),
    };

    const service = new FinancialService(createStubbedStorageService({}));
    for (const [key, fn] of Object.entries(serviceMock)) {
      Reflect.set(service, key, fn);
    }
    controller = new FinancialController(service);
  });

  it('forwards undefined year when year query is absent', async () => {
    serviceMock.getExpenseStats.mockResolvedValue({
      success: true,
      data: { totalExpenses: 0 },
    });

    const result = await controller.getExpenseStats('Q3', undefined);

    expect(serviceMock.getExpenseStats).toHaveBeenCalledWith('Q3', undefined);
    const actualResult: unknown = result;
    expect(actualResult).toEqual({ success: true, data: { totalExpenses: 0 } });
  });
});
