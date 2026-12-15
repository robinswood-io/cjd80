import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave29 Leibniz - MembersService.deleteTag unknown error fallback', () => {
  let service: MembersService;
  let deleteTagMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteTagMock = vi.fn().mockResolvedValue({ success: false });

    const mockedStorage = createStubbedStorageService({
        deleteTag: deleteTagMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when deleteTag fails without explicit error', async () => {
    await expectRejection(service.deleteTag('tag-001'), BadRequestException);
    expect(deleteTagMock).toHaveBeenCalledWith('tag-001');
  });
});
