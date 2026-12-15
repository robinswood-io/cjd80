import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getBudgetStats: ReturnType<typeof vi.fn<(arg0?: string, arg1?: number) => Promise<FailureResult>>>;
};

describe('FinancialService wave3 lorentz - getBudgetStats fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getBudgetStats: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when stats retrieval fails without explicit error', async () => {
    storageMock.getBudgetStats.mockResolvedValue({ success: false });

    await expectRejection(service.getBudgetStats('Q2', 2027), BadRequestException);
    await expectRejection(service.getBudgetStats('Q2', 2027), 'Unknown error');
  });
});
