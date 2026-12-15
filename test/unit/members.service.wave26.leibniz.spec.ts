import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave26 Leibniz - MembersService.getMemberDetails unknown error fallback', () => {
  let service: MembersService;
  let getMemberDetailsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMemberDetailsMock = vi.fn().mockResolvedValue({ success: false });

    const mockedStorage = createStubbedStorageService({
        getMemberDetails: getMemberDetailsMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws NotFoundException when details lookup fails without explicit error', async () => {
    await expectRejection(service.getMemberDetails('member@example.com'), NotFoundException);
  });
});
