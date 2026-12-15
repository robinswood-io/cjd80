import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type StorageMock = {
  updateRevenue: ReturnType<typeof vi.fn<(arg0: string, arg1: unknown) => Promise<{ success: true; data: { id: string } }>>>;
};

describe('FinancialService wave39 lorentz - updateRevenue zod-validation branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { updateRevenue: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException and does not call storage when payload is invalid', async () => {
    await expectRejection(service.updateRevenue('rev-7', undefined), 'Validation error');
    expect(storageMock.updateRevenue).not.toHaveBeenCalled();
  });
});
