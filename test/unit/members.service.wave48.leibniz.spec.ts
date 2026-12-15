import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface ContactRow {
  id: string;
  type: string;
}

describe('Wave48 Leibniz - MembersService.getMemberContacts success path', () => {
  let service: MembersService;
  let contactsMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    contactsMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getMemberContacts: contactsMock });
    service = new MembersService(mockedStorage);
  });

  it('returns member contacts when storage succeeds', async () => {
    const rows: ContactRow[] = [{ id: 'contact-1', type: 'email' }];
    contactsMock.mockResolvedValue({ success: true, data: rows });

    const result = await service.getMemberContacts('member@example.com');

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: rows });
  });
});
