import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave50 Leibniz - MembersService.deleteMemberContact unknown error fallback', () => {
  let service: MembersService;
  let deleteContactMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteContactMock = vi.fn().mockResolvedValue({ success: false });
    const mockedStorage = createStubbedStorageService({ deleteMemberContact: deleteContactMock });
    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when deletion fails without explicit error object', async () => {
    await expectRejection(service.deleteMemberContact('contact-1'), BadRequestException);
  });
});
