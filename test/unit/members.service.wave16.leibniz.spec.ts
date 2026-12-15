import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave16 Leibniz - MembersService.updateTag generic error branch', () => {
  let service: MembersService;
  let updateTagMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    updateTagMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        updateTag: updateTagMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when updateTag fails with non-NotFound error', async () => {
    updateTagMock.mockResolvedValue({
      success: false,
      error: new Error('write conflict'),
    });

    await expectRejection(service.updateTag('tag-123', { name: 'VIP Gold' }), BadRequestException);
    expect(updateTagMock).toHaveBeenCalledWith('tag-123', { name: 'VIP Gold' });
  });
});
