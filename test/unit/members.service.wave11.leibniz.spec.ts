import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave11 Leibniz - MembersService.assignTagToMember validation branch', () => {
  let service: MembersService;
  let assignTagToMemberMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    assignTagToMemberMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        assignTagToMember: assignTagToMemberMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when payload is invalid and skips storage call', async () => {
    await expectRejection(
      service.assignTagToMember('member@example.com', { tagId: 'invalid-tag-id' }, 'admin@example.com'), BadRequestException);

    expect(assignTagToMemberMock).not.toHaveBeenCalled();
  });
});
