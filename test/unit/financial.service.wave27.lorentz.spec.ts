import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type RevenueOptions = {
  year?: number;
  type?: string;
  categoryId?: string;
};

type StorageMock = {
  getRevenues: ReturnType<typeof vi.fn<(arg0?: RevenueOptions) => Promise<FailureResult>>>;
};

describe('FinancialService wave27 lorentz - getRevenues explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getRevenues: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with storage error message', async () => {
    storageMock.getRevenues.mockResolvedValue({ success: false, error: new Error('Filtre revenu invalide') });

    await expectRejection(service.getRevenues({ year: 2026, type: 'unknown' }), BadRequestException);
    await expectRejection(service.getRevenues({ year: 2026, type: 'unknown' }), 'Filtre revenu invalide');
  });
});
