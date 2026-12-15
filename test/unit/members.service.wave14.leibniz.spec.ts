import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave14 Leibniz - MembersService.assignTagToMember storage failure branch', () => {
  let service: MembersService;
  let assignTagToMemberMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    assignTagToMemberMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        assignTagToMember: assignTagToMemberMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when storage fails after payload validation', async () => {
    assignTagToMemberMock.mockResolvedValue({
      success: false,
      error: new Error('assignment failed'),
    });

    await expectRejection(
      service.assignTagToMember(
        'member@example.com',
        { tagId: '550e8400-e29b-41d4-a716-446655440000' },
        'admin@example.com',
      ), BadRequestException);

    expect(assignTagToMemberMock).toHaveBeenCalledWith({
      memberEmail: 'member@example.com',
      tagId: '550e8400-e29b-41d4-a716-446655440000',
      assignedBy: 'admin@example.com',
    });
  });
});
