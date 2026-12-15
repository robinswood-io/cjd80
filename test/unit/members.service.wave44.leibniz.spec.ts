import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('Wave44 Leibniz - MembersService.deleteTag success path', () => {
  let service: MembersService;
  let deleteTagMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteTagMock = vi.fn().mockResolvedValue({ success: true });
    const mockedStorage = createStubbedStorageService({ deleteTag: deleteTagMock });
    service = new MembersService(mockedStorage);
  });

  it('resolves without error when deleteTag succeeds', async () => {
    expect(await service.deleteTag('tag-1')).toBeUndefined();
    expect(deleteTagMock).toHaveBeenCalledWith('tag-1');
  });
});
