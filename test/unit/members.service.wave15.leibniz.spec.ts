import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave15 Leibniz - MembersService.removeTagFromMember failure branch', () => {
  let service: MembersService;
  let removeTagFromMemberMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    removeTagFromMemberMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        removeTagFromMember: removeTagFromMemberMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('maps storage failure to BadRequestException', async () => {
    removeTagFromMemberMock.mockResolvedValue({
      success: false,
      error: new Error('remove failed'),
    });

    await expectRejection(service.removeTagFromMember('member@example.com', 'tag-001'), BadRequestException);
    expect(removeTagFromMemberMock).toHaveBeenCalledWith('member@example.com', 'tag-001');
  });
});
