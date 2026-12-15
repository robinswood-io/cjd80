import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { FinancialService } from '../../server/src/financial/financial.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

type FailureResult = { success: false; error: Error };

type StorageMock = {
  generateForecasts: ReturnType<typeof vi.fn<(arg0: string, arg1: number) => Promise<FailureResult>>>;
};

describe('FinancialService wave25 lorentz - generateForecasts explicit-error branch', () => {
  let service: FinancialService;
  let storageMock: StorageMock;

  beforeEach(() => {
    storageMock = { generateForecasts: vi.fn() };
    const storageService = createStubbedStorageService(storageMock);
    service = new FinancialService(storageService);
  });

  it('throws BadRequestException when generation fails with explicit error', async () => {
    storageMock.generateForecasts.mockResolvedValue({ success: false, error: new Error('Échec génération') });

    await expectRejection(service.generateForecasts('yearly', 2031), BadRequestException);
    await expectRejection(service.generateForecasts('yearly', 2031), 'Échec génération');
  });
});
