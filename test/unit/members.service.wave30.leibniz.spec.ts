import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('Wave30 Leibniz - MembersService.getAllTasks forwards undefined filters', () => {
  let service: MembersService;
  let getAllTasksMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getAllTasksMock = vi.fn().mockResolvedValue({
      success: true,
      data: [],
    });

    const mockedStorage = createStubbedStorageService({
        getAllTasks: getAllTasksMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('calls storage with undefined filters and returns success payload', async () => {
    const result = await service.getAllTasks();

    expect(getAllTasksMock).toHaveBeenCalledWith(undefined);
    expect(result).toEqual({ success: true, data: [] });
  });
});
