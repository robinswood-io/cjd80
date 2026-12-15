import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getRevenueById: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave9 lorentz - getRevenueById fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getRevenueById: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with "Unknown error" when revenue lookup fails without error payload', async () => {
    storageMock.getRevenueById.mockResolvedValue({ success: false });

    await expectRejection(service.getRevenueById('revenue-404'), NotFoundException);
    await expectRejection(service.getRevenueById('revenue-404'), 'Unknown error');
  });
});
