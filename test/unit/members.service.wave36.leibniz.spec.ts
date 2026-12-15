import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface TagRecord {
  id: string;
  name: string;
}

describe('Wave36 Leibniz - MembersService.getMemberTags success path', () => {
  let service: MembersService;
  let tagsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    tagsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getTagsByMember: tagsMock });
    service = new MembersService(mockedStorage);
  });

  it('returns member tags from storage data', async () => {
    const tags: TagRecord[] = [{ id: 'tag-1', name: 'VIP' }];
    tagsMock.mockResolvedValue({ success: true, data: tags });

    const result = await service.getMemberTags('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: tags });
  });
});
