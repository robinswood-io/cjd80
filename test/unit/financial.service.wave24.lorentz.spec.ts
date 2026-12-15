import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type ForecastOptions = {
  period?: string;
  year?: number;
  category?: string;
};

type StorageMock = {
  getForecasts: ReturnType<typeof vi.fn<(arg0: ForecastOptions) => Promise<FailureResult>>>;
};

describe('FinancialService wave24 lorentz - getForecasts explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { getForecasts: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException with storage error message', async () => {
    storageMock.getForecasts.mockResolvedValue({ success: false, error: new Error('Prévisions indisponibles') });

    await expectRejection(service.getForecasts({ period: 'monthly', year: 2029 }), BadRequestException);
    await expectRejection(service.getForecasts({ period: 'monthly', year: 2029 }), 'Prévisions indisponibles');
  });
});
