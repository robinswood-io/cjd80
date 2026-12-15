import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  getRevenueStats: ReturnType<typeof vi.fn<(arg0?: number) => Promise<FailureResult>>>;
};

describe('FinancialService wave28 lorentz - getRevenueStats explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getRevenueStats: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with storage error message', async () => {
    storageMock.getRevenueStats.mockResolvedValue({ success: false, error: new Error('Stats revenus indisponibles') });

    await expectRejection(service.getRevenueStats(2024), BadRequestException);
    await expectRejection(service.getRevenueStats(2024), 'Stats revenus indisponibles');
  });
});
