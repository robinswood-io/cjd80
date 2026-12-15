import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type StorageMock = {
  createBudget: ReturnType<typeof vi.fn<(arg0: unknown) => Promise<{ success: true; data: { id: string } }>>>;
};

describe('FinancialService wave36 lorentz - createBudget zod-validation branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { createBudget: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException and does not call storage when payload is invalid', async () => {
    await expectRejection(service.createBudget(undefined), BadRequestException);
    expect(storageMock.createBudget).not.toHaveBeenCalled();
  });
});
