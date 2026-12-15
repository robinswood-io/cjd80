import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface SubscriptionRecord {
  id: string;
  memberEmail: string;
}

describe('Wave33 Leibniz - MembersService.getMemberSubscriptions passthrough', () => {
  let service: MembersService;
  let getSubscriptionsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getSubscriptionsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getSubscriptionsByMember: getSubscriptionsMock });
    service = new MembersService(mockedStorage);
  });

  it('wraps storage array into success response', async () => {
    const subscriptions: SubscriptionRecord[] = [{ id: 'sub-1', memberEmail: 'member@example.com' }];
    getSubscriptionsMock.mockResolvedValue(subscriptions);

    const result = await service.getMemberSubscriptions('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: subscriptions });
    expect(getSubscriptionsMock).toHaveBeenCalledWith('member@example.com');
  });
});
