import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave31 Leibniz - MembersService.getMemberOwnershipHistory unknown error fallback', () => {
  let service: MembersService;
  let historyMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    historyMock = vi.fn().mockResolvedValue({ success: false });
    const mockedStorage = createStubbedStorageService({ getMemberOwnershipHistory: historyMock });
    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when storage fails without explicit error', async () => {
    await expectRejection(service.getMemberOwnershipHistory('member@example.com'), BadRequestException);
    expect(historyMock).toHaveBeenCalledWith('member@example.com');
  });
});
