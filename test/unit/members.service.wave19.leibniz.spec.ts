import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave19 Leibniz - MembersService.getMemberActivities error mapping', () => {
  let service: MembersService;
  let getMemberActivitiesMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMemberActivitiesMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        getMemberActivities: getMemberActivitiesMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when storage returns success=false', async () => {
    getMemberActivitiesMock.mockResolvedValue({
      success: false,
      error: new Error('activities query failed'),
    });

    await expectRejection(service.getMemberActivities('member@example.com'), BadRequestException);
    expect(getMemberActivitiesMock).toHaveBeenCalledWith('member@example.com');
  });
});
