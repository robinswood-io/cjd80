import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  deleteSubscription: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave42 lorentz - deleteSubscription explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { deleteSubscription: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with storage error message', async () => {
    storageMock.deleteSubscription.mockResolvedValue({ success: false, error: new Error('Suppression abonnement impossible') });

    await expectRejection(service.deleteSubscription('sub-404'), NotFoundException);
    await expectRejection(service.deleteSubscription('sub-404'), 'Suppression abonnement impossible');
  });
});
