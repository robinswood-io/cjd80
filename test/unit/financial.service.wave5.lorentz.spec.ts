import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getMembersBySubscriptionType: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave5 lorentz - getMembersBySubscriptionType fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getMembersBySubscriptionType: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when storage fails without error property', async () => {
    storageMock.getMembersBySubscriptionType.mockResolvedValue({ success: false });

    await expectRejection(service.getMembersBySubscriptionType('type-42'), BadRequestException);
    await expectRejection(service.getMembersBySubscriptionType('type-42'), 'Unknown error');
  });
});
