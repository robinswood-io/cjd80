import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  getFinancialCategories: ReturnType<typeof vi.fn<(arg0?: string) => Promise<FailureResult>>>;
};

describe('FinancialService wave23 lorentz - getCategories explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getFinancialCategories: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with storage error message', async () => {
    storageMock.getFinancialCategories.mockResolvedValue({ success: false, error: new Error('Type de catégorie inconnu') });

    await expectRejection(service.getCategories('invalid-type'), BadRequestException);
    await expectRejection(service.getCategories('invalid-type'), 'Type de catégorie inconnu');
  });
});
