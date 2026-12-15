import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type StorageMock = {
  updateExpense: ReturnType<typeof vi.fn<(arg0: string, arg1: unknown) => Promise<{ success: true; data: { id: string } }>>>;
};

describe('FinancialService wave37 lorentz - updateExpense zod-validation branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { updateExpense: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException and does not call storage when payload is invalid', async () => {
    await expectRejection(service.updateExpense('exp-7', undefined), BadRequestException);
    expect(storageMock.updateExpense).not.toHaveBeenCalled();
  });
});
