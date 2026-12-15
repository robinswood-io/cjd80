import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getSubscriptionById: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave13 lorentz - getSubscriptionById not-found fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getSubscriptionById: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with "Unknown error" when lookup fails without error payload', async () => {
    storageMock.getSubscriptionById.mockResolvedValue({ success: false });

    await expectRejection(service.getSubscriptionById('sub-missing'), NotFoundException);
    await expectRejection(service.getSubscriptionById('sub-missing'), 'Unknown error');
  });
});
