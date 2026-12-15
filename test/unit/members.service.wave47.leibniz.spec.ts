import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface TaskRow {
  id: string;
}

describe('Wave47 Leibniz - MembersService.getAllTasks forwards filters object', () => {
  let service: MembersService;
  let allTasksMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    allTasksMock = vi.fn();
    const mockedStorage = createStubbedStorageService({ getAllTasks: allTasksMock });
    service = new MembersService(mockedStorage);
  });

  it('forwards status/assignedTo filters and wraps success response', async () => {
    const rows: TaskRow[] = [{ id: 'task-1' }];
    allTasksMock.mockResolvedValue({ success: true, data: rows });

    const filters = { status: 'pending', assignedTo: 'owner@example.com' };
    const result = await service.getAllTasks(filters);

    expect(allTasksMock).toHaveBeenCalledWith(filters);
    const actualResult: unknown = result;
    expect(actualResult).toEqual({ success: true, data: rows });
  });
});
