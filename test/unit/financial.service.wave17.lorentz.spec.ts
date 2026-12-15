import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error?: Error };

type StorageMock = {
  getDashboardOverview: ReturnType<typeof vi.fn<(arg0?: number) => Promise<FailureResult>>>;
};

describe('FinancialService wave17 lorentz - getDashboardOverview fallback branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = {
      getDashboardOverview: vi.fn(),
    };

    const storageService = createStubbedStorageService(storageMock);

    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with "Unknown error" when dashboard retrieval fails without error payload', async () => {
    storageMock.getDashboardOverview.mockResolvedValue({ success: false });

    await expectRejection(service.getDashboardOverview(2028), BadRequestException);
    await expectRejection(service.getDashboardOverview(2028), 'Unknown error');
  });
});
