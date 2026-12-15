import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type ExpenseOptions = {
  period?: string;
  year?: number;
  category?: string;
  budgetId?: string;
  startDate?: string;
  endDate?: string;
};

type StorageMock = {
  getExpenses: ReturnType<typeof vi.fn<(arg0: ExpenseOptions) => Promise<FailureResult>>>;
};

describe('FinancialService wave22 lorentz - getExpenses explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getExpenses: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with storage error message', async () => {
    storageMock.getExpenses.mockResolvedValue({ success: false, error: new Error('Filtres invalides') });

    await expectRejection(service.getExpenses({ period: 'Q2', year: 2027 }), BadRequestException);
    await expectRejection(service.getExpenses({ period: 'Q2', year: 2027 }), 'Filtres invalides');
  });
});
