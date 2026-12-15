import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('Wave34 Leibniz - MembersService.createMemberSubscription adds memberEmail', () => {
  let service: MembersService;
  let createSubscriptionMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    createSubscriptionMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ createSubscription: createSubscriptionMock });
    service = new MembersService(mockedStorage);
  });

  it('forwards validated subscription payload enriched with memberEmail', async () => {
    const created = { id: 'sub-2' };
    createSubscriptionMock.mockResolvedValue(created);

    const result = await service.createMemberSubscription('member@example.com', {
      amountInCents: 50000,
      subscriptionType: 'yearly',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: created });
    expect(createSubscriptionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        memberEmail: 'member@example.com',
        amountInCents: 50000,
      }),
    );
  });
});
