import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface OwnershipRow {
  memberEmail: string;
  action: string;
}

describe('Wave32 Leibniz - MembersService.getMemberOwnershipHistory success forwarding', () => {
  let service: MembersService;
  let historyMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    historyMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getMemberOwnershipHistory: historyMock });
    service = new MembersService(mockedStorage);
  });

  it('returns success payload with ownership history data', async () => {
    const rows: OwnershipRow[] = [{ memberEmail: 'member@example.com', action: 'assigned' }];
    historyMock.mockResolvedValue({ success: true, data: rows });

    const result = await service.getMemberOwnershipHistory('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: rows });
    expect(historyMock).toHaveBeenCalledWith('member@example.com');
  });
});
