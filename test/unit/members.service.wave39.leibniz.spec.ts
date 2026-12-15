import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface RelationRow {
  id: string;
  relationType: string;
}

describe('Wave39 Leibniz - MembersService.getMemberRelations success path', () => {
  let service: MembersService;
  let relationsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    relationsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getRelationsByMember: relationsMock });
    service = new MembersService(mockedStorage);
  });

  it('returns relations payload on success', async () => {
    const rows: RelationRow[] = [{ id: 'rel-1', relationType: 'mentor' }];
    relationsMock.mockResolvedValue({ success: true, data: rows });

    const result = await service.getMemberRelations('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: rows });
    expect(relationsMock).toHaveBeenCalledWith('member@example.com');
  });
});
