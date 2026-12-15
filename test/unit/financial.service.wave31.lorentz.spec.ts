import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type BudgetOptions = {
  period?: string;
  year?: number;
  category?: string;
};

type FailureResult = { success: false; error: Error };

type StorageMock = {
  getBudgets: ReturnType<typeof vi.fn<(arg0: BudgetOptions) => Promise<FailureResult>>>;
};

describe('FinancialService wave31 lorentz - getBudgets explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getBudgets: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with storage error message', async () => {
    storageMock.getBudgets.mockResolvedValue({ success: false, error: new Error('Budget query invalide') });

    await expectRejection(service.getBudgets({ period: 'Q1', year: 2026 }), BadRequestException);
    await expectRejection(service.getBudgets({ period: 'Q1', year: 2026 }), 'Budget query invalide');
  });
});
