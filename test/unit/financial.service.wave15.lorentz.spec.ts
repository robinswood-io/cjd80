import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  deleteSubscriptionType: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave15 lorentz - deleteSubscriptionType fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      deleteSubscriptionType: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when deletion fails without error payload', async () => {
    storageMock.deleteSubscriptionType.mockResolvedValue({ success: false });

    await expectRejection(service.deleteSubscriptionType('type-missing'), BadRequestException);
    await expectRejection(service.deleteSubscriptionType('type-missing'), 'Unknown error');
  });
});
