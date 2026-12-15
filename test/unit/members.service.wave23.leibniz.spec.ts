import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave23 Leibniz - MembersService.deleteMember unknown error fallback', () => {
  let service: MembersService;
  let deleteMemberMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteMemberMock = vi.fn().mockResolvedValue({ success: false });

    const mockedStorage = createStubbedStorageService({
        deleteMember: deleteMemberMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when delete fails without explicit error', async () => {
    await expectRejection(service.deleteMember('member@example.com'), BadRequestException);
    expect(deleteMemberMock).toHaveBeenCalledWith('member@example.com');
  });
});
