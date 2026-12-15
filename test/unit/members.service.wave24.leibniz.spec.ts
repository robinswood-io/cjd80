import { beforeEach, describe, it, vi } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave24 Leibniz - MembersService.getMemberByEmail storage failure fallback', () => {
  let service: MembersService;
  let getMemberByEmailMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getMemberByEmailMock = vi.fn().mockResolvedValue({ success: false });

    const mockedStorage = createStubbedStorageService({
        getMemberByEmail: getMemberByEmailMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws NotFoundException when storage returns success=false without error', async () => {
    await expectRejection(service.getMemberByEmail('ghost@example.com'), NotFoundException);
  });
});
