import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave12 Leibniz - MembersService.getMemberContacts error mapping', () => {
  let service: MembersService;
  let getMemberContactsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMemberContactsMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        getMemberContacts: getMemberContactsMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when storage returns failure', async () => {
    getMemberContactsMock.mockResolvedValue({
      success: false,
      error: new Error('contacts lookup failed'),
    });

    await expectRejection(service.getMemberContacts('member@example.com'), BadRequestException);
    expect(getMemberContactsMock).toHaveBeenCalledWith('member@example.com');
  });
});
