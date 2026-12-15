import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface ActivityRow {
  id: string;
  type: string;
}

describe('Wave41 Leibniz - MembersService.getMemberActivities success path', () => {
  let service: MembersService;
  let activitiesMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    activitiesMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getMemberActivities: activitiesMock });
    service = new MembersService(mockedStorage);
  });

  it('returns activities payload from storage', async () => {
    const activities: ActivityRow[] = [{ id: 'act-1', type: 'email' }];
    activitiesMock.mockResolvedValue({ success: true, data: activities });

    const result = await service.getMemberActivities('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: activities });
    expect(activitiesMock).toHaveBeenCalledWith('member@example.com');
  });
});
