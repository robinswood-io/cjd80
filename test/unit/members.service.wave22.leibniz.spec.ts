import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave22 Leibniz - MembersService.getMembers unknown error fallback', () => {
  let service: MembersService;
  let getMembersMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMembersMock = vi.fn().mockResolvedValue({ success: false });

    const mockedStorage = createStubbedStorageService({
        getMembers: getMembersMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException with unknown error fallback when error is missing', async () => {
    await expectRejection(service.getMembers(), BadRequestException);
  });
});
