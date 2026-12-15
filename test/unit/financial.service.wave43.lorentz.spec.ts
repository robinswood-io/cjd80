import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  deleteRevenue: ReturnType<typeof vi.fn<(arg0: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave43 lorentz - deleteRevenue explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { deleteRevenue: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws NotFoundException with storage error message', async () => {
    storageMock.deleteRevenue.mockResolvedValue({ success: false, error: new Error('Suppression revenu impossible') });

    await expectRejection(service.deleteRevenue('rev-404'), NotFoundException);
    await expectRejection(service.deleteRevenue('rev-404'), 'Suppression revenu impossible');
  });
});
