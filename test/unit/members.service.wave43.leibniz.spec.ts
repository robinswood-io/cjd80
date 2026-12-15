import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface TagRow {
  id: string;
  name: string;
}

describe('Wave43 Leibniz - MembersService.getAllTags success path', () => {
  let service: MembersService;
  let getAllTagsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getAllTagsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getAllTags: getAllTagsMock });
    service = new MembersService(mockedStorage);
  });

  it('returns all tags when storage succeeds', async () => {
    const tags: TagRow[] = [{ id: 'tag-1', name: 'VIP' }];
    getAllTagsMock.mockResolvedValue({ success: true, data: tags });

    const result = await service.getAllTags();

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: tags });
  });
});
