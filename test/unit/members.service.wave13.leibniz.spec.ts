import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { MembersService } from '../../server/src/members/members.service';
import { createStubbedStorageService, expectRejection } from '../utils/bun-test-compat';

describe('Wave13 Leibniz - MembersService.createMemberTask storage error branch', () => {
  let service: MembersService;
  let createTaskMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    createTaskMock = vi.fn();

    const mockedStorage = createStubbedStorageService({
        createTask: createTaskMock,
      });

    service = new MembersService(mockedStorage);
  });

  it('throws BadRequestException when storage.createTask returns failure', async () => {
    createTaskMock.mockResolvedValue({
      success: false,
      error: new Error('task insert failed'),
    });

    await expectRejection(
      service.createMemberTask(
        'member@example.com',
        { title: 'Call member', priority: 'high', taskType: 'call' },
        'admin@example.com',
      ), BadRequestException);

    expect(createTaskMock).toHaveBeenCalledTimes(1);
  });
});
