import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type UpdatePayload = {
  name: string;
  amountInCents: number;
  durationMonths: number;
};

type StorageMock = {
  updateSubscriptionType: ReturnType<typeof vi.fn<(arg0: string, arg1: unknown) => Promise<FailureResult>>>;
};

describe('FinancialService wave6 lorentz - updateSubscriptionType not-found fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      updateSubscriptionType: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with "Unknown error" when update fails without error payload', async () => {
    const payload: UpdatePayload = {
      name: 'Type premium',
      amountInCents: 15000,
      durationMonths: 12,
    };

    storageMock.updateSubscriptionType.mockResolvedValue({ success: false });

    await expectRejection(service.updateSubscriptionType('sub-type-9', payload), NotFoundException);
    await expectRejection(service.updateSubscriptionType('sub-type-9', payload), 'Unknown error');
  });
});
