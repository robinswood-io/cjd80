import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  deleteExpense: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave34 lorentz - deleteExpense explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { deleteExpense: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with storage error message', async () => {
    storageMock.deleteExpense.mockResolvedValue({ success: false, error: new Error('Suppression dépense impossible') });

    await expectRejection(service.deleteExpense('exp-10'), NotFoundException);
    await expectRejection(service.deleteExpense('exp-10'), 'Suppression dépense impossible');
  });
});
