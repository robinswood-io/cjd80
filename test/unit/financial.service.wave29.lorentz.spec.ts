import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  assignSubscriptionToMember: ReturnType<typeof vi.fn<(arg0: unknown) => Promise<FailureResult>>>;
};

describe('FinancialService wave29 lorentz - assignSubscriptionToMember explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { assignSubscriptionToMember: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException when assignment fails with explicit error', async () => {
    storageMock.assignSubscriptionToMember.mockResolvedValue({ success: false, error: new Error('Affectation impossible') });

    await expectRejection(service.assignSubscriptionToMember({ memberId: 'm1', typeId: 't1' }), BadRequestException);
    await expectRejection(service.assignSubscriptionToMember({ memberId: 'm1', typeId: 't1' }), 'Affectation impossible');
  });
});
