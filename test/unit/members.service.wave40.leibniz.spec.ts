import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface RelationRow {
  id: string;
}

describe('Wave40 Leibniz - MembersService.getAllRelations success path', () => {
  let service: MembersService;
  let allRelationsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    allRelationsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getAllRelations: allRelationsMock });
    service = new MembersService(mockedStorage);
  });

  it('returns all relations from storage', async () => {
    const rows: RelationRow[] = [{ id: 'rel-1' }, { id: 'rel-2' }];
    allRelationsMock.mockResolvedValue({ success: true, data: rows });

    const result = await service.getAllRelations();

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: rows });
  });
});
