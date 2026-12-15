import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

describe('Wave38 Leibniz - MembersService.deleteTask success path', () => {
  let service: MembersService;
  let deleteTaskMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteTaskMock = vi.fn().mockResolvedValue({ success: true });
    const mockedStorage = createStubbedStorageService({ deleteTask: deleteTaskMock });
    service = new MembersService(mockedStorage);
  });

  it('completes without throwing when deleteTask succeeds', async () => {
    expect(await service.deleteTask('task-1')).toBeUndefined();
    expect(deleteTaskMock).toHaveBeenCalledWith('task-1');
  });
});
