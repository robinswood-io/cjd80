import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  getSubscriptionTypeById: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave41 lorentz - getSubscriptionTypeById explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getSubscriptionTypeById: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with storage error message', async () => {
    storageMock.getSubscriptionTypeById.mockResolvedValue({ success: false, error: new Error('Type abonnement introuvable') });

    await expectRejection(service.getSubscriptionTypeById('type-404'), NotFoundException);
    await expectRejection(service.getSubscriptionTypeById('type-404'), 'Type abonnement introuvable');
  });
});
