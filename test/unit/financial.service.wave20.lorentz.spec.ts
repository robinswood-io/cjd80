import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialController } from '../../server/src/financial/financial.controller';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type BudgetStatsResponse = {
  success: true;
  data: {
    totalBudget: number;
  };
};

type ServiceMock = {
  getBudgetStats: ReturnType<
    typeof vi.fn<(arg0?: string, arg1?: number) => Promise<BudgetStatsResponse>>
  >;
};

describe('FinancialController wave20 lorentz - getBudgetStats year undefined branch', () => {
  let controller: FinancialController;
  let serviceMock: ServiceMock;

  beforeEach(() => {
    serviceMock = {
      getBudgetStats: vi.fn(),
    };

    const service = new FinancialService(createStubbedStorageService({}));
    for (const [key, fn] of Object.entries(serviceMock)) {
      Reflect.set(service, key, fn);
    }
    controller = new FinancialController(service);
  });

  it('forwards undefined year when year query is absent', async () => {
    serviceMock.getBudgetStats.mockResolvedValue({
      success: true,
      data: { totalBudget: 0 },
    });

    const result = await controller.getBudgetStats('annual', undefined);

    expect(serviceMock.getBudgetStats).toHaveBeenCalledWith('annual', undefined);
    const actualResult: unknown = result;
    expect(actualResult).toEqual({ success: true, data: { totalBudget: 0 } });
  });
});
