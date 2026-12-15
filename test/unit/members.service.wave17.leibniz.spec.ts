import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave17 Leibniz - MembersService.getMemberByEmail storage failure branch', () => {
  let service: MembersService;
  let getMemberByEmailMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMemberByEmailMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        getMemberByEmail: getMemberByEmailMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws NotFoundException when storage returns success=false', async () => {
    getMemberByEmailMock.mockResolvedValue({
      success: false,
      error: new Error('lookup failed'),
    });

    await expectRejection(service.getMemberByEmail('member@example.com'), NotFoundException);
    expect(getMemberByEmailMock).toHaveBeenCalledWith('member@example.com');
  });
});
