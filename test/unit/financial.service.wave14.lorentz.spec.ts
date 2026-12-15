import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type ReportType = 'monthly' | 'quarterly' | 'yearly';

type StorageMock = {
  getFinancialReport: ReturnType<
    typeof vi.fn<(arg0: ReportType, arg1: number, arg2: number) => Promise<FailureResult>>
  >;
};

describe('FinancialService wave14 lorentz - getFinancialReport fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getFinancialReport: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when report retrieval fails without error payload', async () => {
    storageMock.getFinancialReport.mockResolvedValue({ success: false });

    await expectRejection(service.getFinancialReport('monthly', 6, 2026), BadRequestException);
    await expectRejection(service.getFinancialReport('monthly', 6, 2026), 'Unknown error');
  });
});
