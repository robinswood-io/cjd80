import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

type SubscriptionTypeData = {
  id: string;
  name: string;
  isActive: boolean;
};

type SuccessResult = { success: true; data: SubscriptionTypeData[] };

type StorageMock = {
  getSubscriptionTypes: ReturnType<typeof vi.fn<(arg0: boolean) => Promise<SuccessResult>>>;
};

describe('FinancialService wave46 lorentz - getSubscriptionTypes includeInactive=true success branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getSubscriptionTypes: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('forwards includeInactive=true and returns success payload', async () => {
    const payload: SuccessResult = {
      success: true,
      data: [
        { id: 't-active', name: 'Actif', isActive: true },
        { id: 't-inactive', name: 'Inactif', isActive: false },
      ],
    };
    storageMock.getSubscriptionTypes.mockResolvedValue(payload);

    const result = await service.getSubscriptionTypes(true);

    expect(storageMock.getSubscriptionTypes).toHaveBeenCalledWith(true);
    const actualResult: unknown = result;
    expect(actualResult).toEqual(payload);
  });
});
