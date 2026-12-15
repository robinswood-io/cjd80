import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getFinancialComparison: ReturnType<
    typeof vi.fn<(arg0: { period: string; year: number }, arg1: { period: string; year: number }) => Promise<FailureResult>>
  >;
};

describe('FinancialService wave11 lorentz - getFinancialComparison fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getFinancialComparison: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when comparison fails without error payload', async () => {
    storageMock.getFinancialComparison.mockResolvedValue({ success: false });

    await expectRejection(service.getFinancialComparison('Q1', 2025, 'Q2', 2025), BadRequestException);
    await expectRejection(service.getFinancialComparison('Q1', 2025, 'Q2', 2025), 'Unknown error');
  });
});
