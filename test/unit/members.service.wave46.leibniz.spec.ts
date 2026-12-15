import { beforeEach, describe, it, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave46 Leibniz - MembersService.getAllRelations unknown error fallback', () => {
  let service: MembersService;
  let allRelationsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    allRelationsMock = vi.fn().mockResolvedValue({ success: false });
    const mockedStorage = createStubbedStorageService({ getAllRelations: allRelationsMock });
    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when relations fetch fails without explicit error', async () => {
    await expectRejection(service.getAllRelations(), BadRequestException);
  });
});
