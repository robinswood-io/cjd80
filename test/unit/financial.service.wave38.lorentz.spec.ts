import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type StorageMock = {
  createSubscriptionRecord: ReturnType<typeof vi.fn<(arg0: unknown) => Promise<{ success: true; data: { id: string } }>>>;
};

describe('FinancialService wave38 lorentz - createSubscription zod-validation branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { createSubscriptionRecord: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException and does not call storage when payload is invalid', async () => {
    await expectRejection(service.createSubscription(undefined), BadRequestException);
    expect(storageMock.createSubscriptionRecord).not.toHaveBeenCalled();
  });
});
