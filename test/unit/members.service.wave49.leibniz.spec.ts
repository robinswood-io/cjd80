import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave49 Leibniz - MembersService.deleteMemberContact NotFound mapping', () => {
  let service: MembersService;
  let deleteContactMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteContactMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ deleteMemberContact: deleteContactMock });
    service = new MembersService(mockedStorage);
  });

  it('throws NotFoundException when storage returns NotFoundError', async () => {
    const notFoundError = new Error('contact missing');
    notFoundError.name = 'NotFoundError';

    deleteContactMock.mockResolvedValue({ success: false, error: notFoundError });

    await expectRejection(service.deleteMemberContact('contact-404'), NotFoundException);
    expect(deleteContactMock).toHaveBeenCalledWith('contact-404');
  });
});
