import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface MemberDetails {
  id: string;
  email: string;
}

describe('Wave42 Leibniz - MembersService.getMemberDetails success path', () => {
  let service: MembersService;
  let detailsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    detailsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getMemberDetails: detailsMock });
    service = new MembersService(mockedStorage);
  });

  it('returns member details when storage succeeds', async () => {
    const details: MemberDetails = { id: 'member-1', email: 'member@example.com' };
    detailsMock.mockResolvedValue({ success: true, data: details });

    const result = await service.getMemberDetails('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: details });
  });
});
