import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type RenewData = {
  id: string;
  status: string;
  renewedUntil: string;
};

type SuccessResult = { success: true; data: RenewData };

type StorageMock = {
  renewSubscription: ReturnType<typeof vi.fn<(arg0: unknown) => Promise<SuccessResult>>>;
};

describe('FinancialService wave30 lorentz - renewSubscription success branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { renewSubscription: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('returns successful renewal payload and forwards input data', async () => {
    const input = { subscriptionId: 'sub-77', months: 12 };
    const payload: SuccessResult = {
      success: true,
      data: {
        id: 'sub-77',
        status: 'active',
        renewedUntil: '2032-01-01',
      },
    };

    storageMock.renewSubscription.mockResolvedValue(payload);

    const result = await service.renewSubscription(input);

    expect(storageMock.renewSubscription).toHaveBeenCalledWith(input);
    const actualResult: unknown = result;
    expect(actualResult).toEqual(payload);
  });
});
