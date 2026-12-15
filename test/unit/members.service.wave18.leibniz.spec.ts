import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave18 Leibniz - MembersService.getMemberByEmail null-data branch', () => {
  let service: MembersService;
  let getMemberByEmailMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMemberByEmailMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        getMemberByEmail: getMemberByEmailMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws NotFoundException when storage succeeds but returns null data', async () => {
    getMemberByEmailMock.mockResolvedValue({
      success: true,
      data: null,
    });

    await expectRejection(service.getMemberByEmail('missing@example.com'), NotFoundException);
    expect(getMemberByEmailMock).toHaveBeenCalledWith('missing@example.com');
  });
});
