import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  revokeSubscription: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave8 lorentz - revokeSubscription fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      revokeSubscription: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when revoke fails without error payload', async () => {
    storageMock.revokeSubscription.mockResolvedValue({ success: false });

    await expectRejection(service.revokeSubscription('subscription-1'), BadRequestException);
    await expectRejection(service.revokeSubscription('subscription-1'), 'Unknown error');
  });
});
