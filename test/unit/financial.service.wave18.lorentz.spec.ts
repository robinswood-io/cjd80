import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getFinancialKPIsExtended: ReturnType<
    typeof vi.fn<(arg0?: string, arg1?: number) => Promise<FailureResult>>
  >;
};

describe('FinancialService wave18 lorentz - getFinancialKPIsExtended fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getFinancialKPIsExtended: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when KPI retrieval fails without error payload', async () => {
    storageMock.getFinancialKPIsExtended.mockResolvedValue({ success: false });

    await expectRejection(service.getFinancialKPIsExtended('annual', 2030), BadRequestException);
    await expectRejection(service.getFinancialKPIsExtended('annual', 2030), 'Unknown error');
  });
});
