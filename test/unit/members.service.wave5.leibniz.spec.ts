import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave5 Leibniz - MembersService.deleteMember NotFound branch', () => {
  let service: MembersService;
  let deleteMemberMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteMemberMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        deleteMember: deleteMemberMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws NotFoundException when storage returns NotFoundError', async () => {
    const notFoundError = new Error('Member not found');
    notFoundError.name = 'NotFoundError';

    deleteMemberMock.mockResolvedValue({
      success: false,
      error: notFoundError,
    });

    await expectRejection(service.deleteMember('ghost@example.com'), NotFoundException);
    expect(deleteMemberMock).toHaveBeenCalledWith('ghost@example.com');
  });
});
