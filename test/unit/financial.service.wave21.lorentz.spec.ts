import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  getBudgetById: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave21 lorentz - getBudgetById explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getBudgetById: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with storage error message', async () => {
    storageMock.getBudgetById.mockResolvedValue({ success: false, error: new Error('Budget introuvable') });

    await expectRejection(service.getBudgetById('budget-404'), NotFoundException);
    await expectRejection(service.getBudgetById('budget-404'), 'Budget introuvable');
  });
});
