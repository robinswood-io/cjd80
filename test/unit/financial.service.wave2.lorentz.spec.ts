import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };
type SubscriptionTypePayload = {
  name: string;
  amountInCents: number;
  durationMonths: number;
  isActive: boolean;
};

type StorageMock = {
  createSubscriptionType: ReturnType<typeof vi.fn<(arg0: unknown) => Promise<FailureResult>>>;
};

describe('FinancialService wave2 lorentz - createSubscriptionType fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      createSubscriptionType: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when storage fails without error payload', async () => {
    const payload: SubscriptionTypePayload = {
      name: 'Type annuel',
      amountInCents: 5000,
      durationMonths: 12,
      isActive: true,
    };

    storageMock.createSubscriptionType.mockResolvedValue({ success: false });

    await expectRejection(service.createSubscriptionType(payload), BadRequestException);
    await expectRejection(service.createSubscriptionType(payload), 'Unknown error');
  });
});
