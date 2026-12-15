import { describe, it, expect, beforeEach, vi } from 'bun:test';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService } from '../utils/bun-test-compat';

interface TaskRecord {
  id: string;
  status: 'todo' | 'in_progress' | 'completed';
  completedBy?: string;
}

interface StorageResultSuccess<T> {
  success: true;
  data: T;
}

describe('MembersService wave1 - updateTask branch coverage', () => {
  let service: MembersService;
  let storageInstance: {
    updateTask: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    storageInstance = {
      updateTask: vi.fn(),
    };

    service = new MembersService(createStubbedStorageService(storageInstance));
  });

  it('adds completedBy and normalizes dueDate null in one update path', async () => {
    const taskId = 'task-branch-1';
    const updatedTask: TaskRecord = {
      id: taskId,
      status: 'completed',
      completedBy: 'owner@example.com',
    };

    storageInstance.updateTask.mockResolvedValue({
      success: true,
      data: updatedTask,
    } satisfies StorageResultSuccess<TaskRecord>);

    const result = await service.updateTask(
      taskId,
      { status: 'completed', dueDate: null },
      'owner@example.com',
    );

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: updatedTask });
    expect(storageInstance.updateTask).toHaveBeenCalledWith(taskId, {
      status: 'completed',
      completedBy: 'owner@example.com',
      dueDate: undefined,
    });
  });

  it('preserves explicit completedBy while still normalizing dueDate null', async () => {
    const taskId = 'task-branch-2';
    const updatedTask: TaskRecord = {
      id: taskId,
      status: 'completed',
      completedBy: 'manager@example.com',
    };

    storageInstance.updateTask.mockResolvedValue({
      success: true,
      data: updatedTask,
    } satisfies StorageResultSuccess<TaskRecord>);

    const result = await service.updateTask(taskId, {
      status: 'completed',
      completedBy: 'manager@example.com',
      dueDate: null,
    });

    const actualResult: unknown = result;

    expect(actualResult).toEqual({ success: true, data: updatedTask });
    expect(storageInstance.updateTask).toHaveBeenCalledWith(taskId, {
      status: 'completed',
      completedBy: 'manager@example.com',
      dueDate: undefined,
    });
  });
});
