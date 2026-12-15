import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave4 Leibniz - MembersService.updateTag error mapping branch', () => {
  let service: MembersService;
  let updateTagMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    updateTagMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        updateTag: updateTagMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('maps non-NotFound storage errors to BadRequestException', async () => {
    updateTagMock.mockResolvedValue({
      success: false,
      error: new Error('database write failed'),
    });

    await expectRejection(service.updateTag('tag-001', { name: 'Nouveau nom' }), BadRequestException);
    expect(updateTagMock).toHaveBeenCalledWith('tag-001', { name: 'Nouveau nom' });
  });
});
