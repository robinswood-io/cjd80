import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('Wave45 Leibniz - MembersService.deleteRelation success path', () => {
  let service: MembersService;
  let deleteRelationMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteRelationMock = vi.fn().mockResolvedValue({ success: true });
    const mockedStorage = createStubbedStorageService({ deleteRelation: deleteRelationMock });
    service = new MembersService(mockedStorage);
  });

  it('resolves when relation deletion succeeds', async () => {
    expect(await service.deleteRelation('rel-1')).toBeUndefined();
    expect(deleteRelationMock).toHaveBeenCalledWith('rel-1');
  });
});
