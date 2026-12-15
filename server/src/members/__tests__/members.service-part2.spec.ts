import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  asRecord,
  expectArrayContaining,
  expectEqualUnknown,
  expectObjectContaining,
  expectRejection,
  restorePatchedMethods,
} from '../../../../test/utils/bun-test-compat';
import type { MembersService } from '../members.service';
import {
  createMembersServiceHarness,
  type MembersDbMock,
  type MembersLoggerMock,
  type MembersStorageMocks,
} from './members-test-helpers';

describe('MembersService (Part 2 - Tags, Tasks, Relations, Bulk, Edge Branches)', () => {
  let service: MembersService;
  let storageMocks: MembersStorageMocks;
  let dbMock: MembersDbMock;
  let loggerMock: MembersLoggerMock;

  beforeEach(() => {
    const harness = createMembersServiceHarness();
    service = harness.service;
    storageMocks = harness.storageMocks;
    dbMock = harness.dbMock;
    loggerMock = harness.loggerMock;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('Tags Management', () => {
    it('should retrieve all tags', async () => {
      const mockTags = [
        { id: '1', name: 'VIP', color: '#3b82f6' },
        { id: '2', name: 'Prospect', color: '#10b981' },
      ];

      storageMocks.getAllTags.mockResolvedValue({
        success: true,
        data: mockTags,
      });

      const result = await service.getAllTags();

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });

    it('should create a new tag', async () => {
      const tagData = { name: 'VIP', color: '#3b82f6' };
      const mockTag = { id: 'tag-123', ...tagData };

      storageMocks.createTag.mockResolvedValue({
        success: true,
        data: mockTag,
      });

      const result = await service.createTag(tagData);

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'tag-123' }));
    });

    it('should throw ConflictException on duplicate tag', async () => {
      const tagData = { name: 'VIP' };
      const duplicateError = new Error('Tag already exists');
      duplicateError.name = 'DuplicateError';

      storageMocks.createTag.mockResolvedValue({
        success: false,
        error: duplicateError,
      });

      await expectRejection(service.createTag(tagData), ConflictException);
    });

    it('should update a tag', async () => {
      const tagId = 'tag-123';
      const updateData = { name: 'VIP Gold' };
      const mockTag = { id: tagId, ...updateData };

      storageMocks.updateTag.mockResolvedValue({
        success: true,
        data: mockTag,
      });

      const result = await service.updateTag(tagId, updateData);

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: tagId }));
    });

    it('should throw NotFoundException when updating non-existent tag', async () => {
      const tagId = 'nonexistent-tag';
      const notFoundError = new Error('Tag not found');
      notFoundError.name = 'NotFoundError';

      storageMocks.updateTag.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      await expectRejection(service.updateTag(tagId, { name: 'New Name' }), NotFoundException);
    });

    it('should delete a tag', async () => {
      const tagId = 'tag-123';

      storageMocks.deleteTag.mockResolvedValue({
        success: true,
      });

      await service.deleteTag(tagId);

      expect(storageMocks.deleteTag).toHaveBeenCalledWith(tagId);
    });

    it('should get tags for a member', async () => {
      const email = 'user@example.com';
      const mockTags = [
        { id: '1', name: 'VIP' },
        { id: '2', name: 'Active' },
      ];

      storageMocks.getTagsByMember.mockResolvedValue({
        success: true,
        data: mockTags,
      });

      const result = await service.getMemberTags(email);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });

    it('should assign a tag to member', async () => {
      const email = 'user@example.com';
      const tagData = { tagId: '550e8400-e29b-41d4-a716-446655440000' };
      const mockAssignment = { id: 'assign-1', memberEmail: email, tagId: tagData.tagId };

      storageMocks.assignTagToMember.mockResolvedValue({
        success: true,
        data: mockAssignment,
      });

      const result = await service.assignTagToMember(email, tagData, 'admin@example.com');

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'assign-1' }));
    });

    it('should remove a tag from member', async () => {
      const email = 'user@example.com';
      const tagId = 'tag-123';

      storageMocks.removeTagFromMember.mockResolvedValue({
        success: true,
      });

      await service.removeTagFromMember(email, tagId);

      expect(storageMocks.removeTagFromMember).toHaveBeenCalledWith(email, tagId);
    });
  });

  describe('Tasks Management', () => {
    it('should get tasks for a member', async () => {
      const email = 'user@example.com';
      const mockTasks = [
        { id: '1', title: 'Call member', status: 'pending' },
        { id: '2', title: 'Send email', status: 'completed' },
      ];

      storageMocks.getTasksByMember.mockResolvedValue({
        success: true,
        data: mockTasks,
      });

      const result = await service.getMemberTasks(email);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });

    it('should create a task for member', async () => {
      const email = 'user@example.com';
      const taskData = { title: 'Call member', priority: 'high', taskType: 'call' };
      const mockTask = { id: 'task-1', memberEmail: email, ...taskData };

      storageMocks.createTask.mockResolvedValue({
        success: true,
        data: mockTask,
      });

      const result = await service.createMemberTask(email, taskData, 'admin@example.com');

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'task-1' }));
    });

    it('should throw BadRequestException when userEmail is missing for task creation', async () => {
      const email = 'user@example.com';
      const taskData = { title: 'Plan next call', priority: 'medium', taskType: 'call' };

      await expectRejection(service.createMemberTask(email, taskData), BadRequestException);
    });

    it('should update task status to completed', async () => {
      const taskId = 'task-1';
      const updateData = { status: 'completed' };
      const mockTask = { id: taskId, status: 'completed' };

      storageMocks.updateTask.mockResolvedValue({
        success: true,
        data: mockTask,
      });

      const result = await service.updateTask(taskId, updateData, 'admin@example.com');

      expect(result.success).toBe(true);
      expect(asRecord(result.data)['status']).toBe('completed');
      expect(storageMocks.updateTask).toHaveBeenCalledWith(taskId, {
        status: 'completed',
        completedBy: 'admin@example.com',
      });
    });

    it('should preserve completedBy when already provided in payload', async () => {
      const taskId = 'task-keep-completed-by';
      const updateData = { status: 'completed', completedBy: 'manager@example.com' as const };

      storageMocks.updateTask.mockResolvedValue({
        success: true,
        data: { id: taskId, ...updateData },
      });

      await service.updateTask(taskId, updateData, 'admin@example.com');

      expect(storageMocks.updateTask).toHaveBeenCalledWith(taskId, {
        status: 'completed',
        completedBy: 'manager@example.com',
      });
    });

    it('should handle dueDate null value', async () => {
      const taskId = 'task-1';
      const updateData = { dueDate: null };

      storageMocks.updateTask.mockResolvedValue({
        success: true,
        data: { id: taskId },
      });

      await service.updateTask(taskId, updateData);

      expect(storageMocks.updateTask).toHaveBeenCalledWith(taskId, {
        dueDate: undefined,
      });
    });

    it('should throw NotFoundException when updating missing task', async () => {
      const notFoundError = new Error('Task not found');
      notFoundError.name = 'NotFoundError';

      storageMocks.updateTask.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      await expectRejection(
        service.updateTask('missing-task', { title: 'A valid title' }, 'admin@example.com'),
        NotFoundException,
      );
    });

    it('should throw BadRequestException when updating task fails', async () => {
      storageMocks.updateTask.mockResolvedValue({
        success: false,
        error: new Error('task update failed'),
      });

      await expectRejection(
        service.updateTask('task-2', { title: 'A valid title' }, 'admin@example.com'),
        BadRequestException,
      );
    });

    it('should delete a task', async () => {
      const taskId = 'task-1';

      storageMocks.deleteTask.mockResolvedValue({
        success: true,
      });

      await service.deleteTask(taskId);

      expect(storageMocks.deleteTask).toHaveBeenCalledWith(taskId);
    });
  });

  describe('Relations Management', () => {
    it('should get relations for a member', async () => {
      const email = 'user@example.com';
      const mockRelations = [
        { id: '1', relatedMemberEmail: 'other@example.com', relationType: 'colleague' },
      ];

      storageMocks.getRelationsByMember.mockResolvedValue({
        success: true,
        data: mockRelations,
      });

      const result = await service.getMemberRelations(email);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
    });

    it('should create a relation between members', async () => {
      const email = 'user@example.com';
      const relationData = {
        relatedMemberEmail: 'other@example.com',
        relationType: 'sponsor',
      };
      const mockRelation = { id: 'rel-1', memberEmail: email, ...relationData };

      storageMocks.createRelation.mockResolvedValue({
        success: true,
        data: mockRelation,
      });

      const result = await service.createMemberRelation(
        email,
        relationData,
        'admin@example.com',
      );

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'rel-1' }));
    });

    it('should delete a relation', async () => {
      const relationId = 'rel-1';

      storageMocks.deleteRelation.mockResolvedValue({
        success: true,
      });

      await service.deleteRelation(relationId);

      expect(storageMocks.deleteRelation).toHaveBeenCalledWith(relationId);
    });
  });

  describe('Member Contacts (Interactions)', () => {
    it('should retrieve interaction history for a member', async () => {
      const contacts = [{ id: 'c1', type: 'email', summary: 'Relance J+3' }];
      storageMocks.getMemberContacts.mockResolvedValue({
        success: true,
        data: contacts,
      });

      const result = await service.getMemberContacts('user@example.com');

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectArrayContaining([expectObjectContaining({ id: 'c1' })]));
      expect(storageMocks.getMemberContacts).toHaveBeenCalledWith('user@example.com');
    });

    it('should throw NotFoundException when deleting a missing interaction', async () => {
      const notFoundError = new Error('Contact not found');
      notFoundError.name = 'NotFoundError';
      storageMocks.deleteMemberContact.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      await expectRejection(service.deleteMemberContact('contact-unknown'), NotFoundException);
    });

    it('should delete an interaction successfully', async () => {
      storageMocks.deleteMemberContact.mockResolvedValue({
        success: true,
      });

      await service.deleteMemberContact('contact-1');

      expect(storageMocks.deleteMemberContact).toHaveBeenCalledWith('contact-1');
    });

    it('should throw BadRequestException when deleting interaction fails with generic error', async () => {
      storageMocks.deleteMemberContact.mockResolvedValue({
        success: false,
        error: new Error('delete failed'),
      });

      await expectRejection(service.deleteMemberContact('contact-1'), BadRequestException);
    });
  });

  describe('Bulk operations - erreurs et cas limites', () => {
    it('should throw BadRequestException when bulkUpdateStatus receives empty emails', async () => {
      await expectRejection(service.bulkUpdateStatus([], 'active'), BadRequestException);
    });

    it('should throw BadRequestException when bulkUpdateStatus fails at database layer', async () => {
      const whereMock = vi.fn(async () => {
        throw new Error('db update failed');
      });
      const setMock = vi.fn(() => ({ where: whereMock }));
      dbMock.update.mockReturnValue({ set: setMock });

      await expectRejection(service.bulkUpdateStatus(['a@example.com'], 'inactive'), BadRequestException);
    });

    it('should assign tags only when missing and ignore per-member insert errors', async () => {
      const limitMock = vi.fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{}])
        .mockResolvedValueOnce([]);
      const whereMock = vi.fn(() => ({ limit: limitMock }));
      const fromMock = vi.fn(() => ({ where: whereMock }));
      dbMock.select.mockReturnValue({ from: fromMock });

      const valuesMock = vi.fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('insert failed'));
      dbMock.insert.mockReturnValue({ values: valuesMock });

      const result = await service.bulkAssignTag(
        ['first@example.com', 'second@example.com', 'third@example.com'],
        'tag-123',
      );

      expect(result).toEqual({ success: true, assigned: 1 });
      expect(valuesMock).toHaveBeenCalledTimes(2);
      expect(loggerMock.info).toHaveBeenCalledWith('Bulk tag assignment', { count: 1, tagId: 'tag-123' });
    });

    it('should throw BadRequestException when bulkDelete fails at database layer', async () => {
      const returningMock = vi.fn(async () => {
        throw new Error('delete failed');
      });
      const whereMock = vi.fn(() => ({ returning: returningMock }));
      dbMock.delete.mockReturnValue({ where: whereMock });

      await expectRejection(service.bulkDelete(['x@example.com']), BadRequestException);
    });

    it('should return deleted count in bulkDelete success path', async () => {
      const returningMock = vi.fn(async () => [{ email: 'a@example.com' }, { email: 'b@example.com' }]);
      const whereMock = vi.fn(() => ({ returning: returningMock }));
      dbMock.delete.mockReturnValue({ where: whereMock });

      const result = await service.bulkDelete(['a@example.com', 'b@example.com']);

      expect(result).toEqual({ success: true, deleted: 2 });
      expect(loggerMock.info).toHaveBeenCalledWith('Bulk member delete', { count: 2 });
    });

    it('should throw BadRequestException when bulkAssignSubscription receives empty emails', async () => {
      await expectRejection(
        service.bulkAssignSubscription([], 'sub-quarterly', '2026-01-15', 'card', 'admin@example.com'),
        BadRequestException,
      );
    });

    it('should throw BadRequestException when bulkUpdateStatus receives empty status', async () => {
      await expectRejection(service.bulkUpdateStatus(['a@example.com'], ''), BadRequestException);
    });

    it('should throw BadRequestException when bulkAssignTag receives empty tagId', async () => {
      await expectRejection(service.bulkAssignTag(['a@example.com'], ''), BadRequestException);
    });

    it('should throw BadRequestException when bulkDelete receives empty emails', async () => {
      await expectRejection(service.bulkDelete([]), BadRequestException);
    });

    it('should throw BadRequestException when subscription type is missing in bulkAssignSubscription', async () => {
      const limitMock = vi.fn().mockResolvedValue([]);
      const whereMock = vi.fn(() => ({ limit: limitMock }));
      const fromMock = vi.fn(() => ({ where: whereMock }));
      dbMock.select.mockReturnValue({ from: fromMock });

      await expectRejection(
        service.bulkAssignSubscription(
          ['missing@example.com'],
          'sub-not-found',
          '2026-01-15',
          undefined,
          'admin@example.com',
        ),
        BadRequestException,
      );
    });

    it('should assign monthly subscriptions and ignore per-member insert failures', async () => {
      const limitMock = vi
        .fn()
        .mockResolvedValue([{ amountInCents: 2500, durationType: 'monthly' }]);
      const whereMock = vi.fn(() => ({ limit: limitMock }));
      const fromMock = vi.fn(() => ({ where: whereMock }));
      dbMock.select.mockReturnValue({ from: fromMock });

      const payloads: Array<Record<string, unknown>> = [];
      const valuesMock = vi
        .fn()
        .mockImplementationOnce(async (payload: unknown) => {
          payloads.push(asRecord(payload));
          return undefined;
        })
        .mockImplementationOnce(async (payload: unknown) => {
          payloads.push(asRecord(payload));
          throw new Error('insert failed');
        });
      dbMock.insert.mockReturnValue({ values: valuesMock });

      const result = await service.bulkAssignSubscription(
        ['a@example.com', 'b@example.com'],
        'sub-monthly',
        '2026-01-15',
        undefined,
        'admin@example.com',
      );

      expect(result).toEqual({ success: true, assigned: 1 });
      expect(payloads[0]?.['endDate']).toBe('2026-02-15');
      expect(payloads[0]?.['paymentMethod']).toBeNull();
      expect(loggerMock.info).toHaveBeenCalledWith('Bulk subscription assignment', {
        count: 1,
        subscriptionTypeId: 'sub-monthly',
      });
    });

    it('should compute quarterly and yearly subscription end dates', async () => {
      const limitMock = vi
        .fn()
        .mockResolvedValueOnce([{ amountInCents: 5000, durationType: 'quarterly' }])
        .mockResolvedValueOnce([{ amountInCents: 9000, durationType: 'yearly' }]);
      const whereMock = vi.fn(() => ({ limit: limitMock }));
      const fromMock = vi.fn(() => ({ where: whereMock }));
      dbMock.select.mockReturnValue({ from: fromMock });

      const payloads: Array<Record<string, unknown>> = [];
      const valuesMock = vi.fn().mockImplementation(async (payload: unknown) => {
        payloads.push(asRecord(payload));
        return undefined;
      });
      dbMock.insert.mockReturnValue({ values: valuesMock });

      const quarterlyResult = await service.bulkAssignSubscription(
        ['q@example.com'],
        'sub-quarterly',
        '2026-01-15',
        'transfer',
        'admin@example.com',
      );

      const yearlyResult = await service.bulkAssignSubscription(
        ['y@example.com'],
        'sub-yearly',
        '2026-01-15',
        'card',
        'admin@example.com',
      );

      expect(quarterlyResult).toEqual({ success: true, assigned: 1 });
      expect(yearlyResult).toEqual({ success: true, assigned: 1 });
      expect(payloads[0]?.['endDate']).toBe('2026-04-15');
      expect(payloads[1]?.['endDate']).toBe('2027-01-15');
      expect(payloads[0]?.['paymentMethod']).toBe('transfer');
      expect(payloads[1]?.['paymentMethod']).toBe('card');
    });
  });

  describe('getAllTasks', () => {
    it('should return all tasks with forwarded filters', async () => {
      const tasks = [{ id: 'task-1', status: 'pending', assignedTo: 'owner@example.com' }];
      storageMocks.getAllTasks.mockResolvedValue({
        success: true,
        data: tasks,
      });

      const result = await service.getAllTasks({ status: 'pending', assignedTo: 'owner@example.com' });

      expect(storageMocks.getAllTasks).toHaveBeenCalledWith({
        status: 'pending',
        assignedTo: 'owner@example.com',
      });
      const actual: unknown = result;
      expect(actual).toEqual({ success: true, data: tasks });
    });

    it('should throw BadRequestException when getAllTasks fails', async () => {
      storageMocks.getAllTasks.mockResolvedValue({
        success: false,
        error: new Error('all tasks failed'),
      });

      await expectRejection(service.getAllTasks({ status: 'pending' }), BadRequestException);
    });
  });

  describe('Branches supplémentaires - erreurs et transitions', () => {
    it('should assign member successfully with validated payload', async () => {
      storageMocks.assignMember.mockResolvedValue({
        success: true,
      });

      const result = await service.assignMember(
        'member@example.com',
        { assignedTo: 'owner@example.com', note: 'handover' },
        'admin@example.com',
      );

      expect(result).toEqual({ success: true });
      expect(storageMocks.assignMember).toHaveBeenCalledWith(
        'member@example.com',
        'owner@example.com',
        'admin@example.com',
        'handover',
      );
    });

    it('should throw BadRequestException when assignMember storage fails', async () => {
      storageMocks.assignMember.mockResolvedValue({
        success: false,
        error: new Error('assign failed'),
      });

      await expectRejection(
        service.assignMember(
          'member@example.com',
          { assignedTo: 'owner@example.com', note: 'handover' },
          'admin@example.com',
        ),
        BadRequestException,
      );
    });

    it('should throw BadRequestException when assignMember payload is invalid', async () => {
      await expectRejection(
        service.assignMember(
          'member@example.com',
          { assignedTo: 'not-an-email' },
          'admin@example.com',
        ),
        BadRequestException,
      );
    });

    it('should create member contact successfully', async () => {
      storageMocks.createMemberContact.mockResolvedValue({
        success: true,
        data: { id: 'contact-1' },
      });

      const result = await service.createMemberContact(
        'member@example.com',
        {
          type: 'email',
          subject: 'Relance CRM',
          date: '2026-05-01',
          description: 'Un échange a été initié',
        },
        'admin@example.com',
      );

      const actual: unknown = result;
      expect(actual).toEqual({ success: true, data: { id: 'contact-1' } });
    });

    it('should throw BadRequestException when createMemberContact storage fails', async () => {
      storageMocks.createMemberContact.mockResolvedValue({
        success: false,
        error: new Error('contact create failed'),
      });

      await expectRejection(
        service.createMemberContact(
          'member@example.com',
          {
            type: 'call',
            subject: 'Appel de suivi',
            date: '2026-05-01',
            description: 'Compte-rendu succinct',
          },
          'admin@example.com',
        ),
        BadRequestException,
      );
    });

    it('should update member contact and handle not found branch', async () => {
      storageMocks.updateMemberContact.mockResolvedValueOnce({
        success: true,
        data: { id: 'contact-ok', subject: 'Sujet MAJ' },
      });

      const updated = await service.updateMemberContact('contact-ok', { subject: 'Sujet MAJ' });
      const actual: unknown = updated;
      expect(actual).toEqual({ success: true, data: { id: 'contact-ok', subject: 'Sujet MAJ' } });

      const notFoundError = new Error('Contact not found');
      notFoundError.name = 'NotFoundError';
      storageMocks.updateMemberContact.mockResolvedValueOnce({
        success: false,
        error: notFoundError,
      });

      await expectRejection(
        service.updateMemberContact('contact-missing', { subject: 'Sujet MAJ' }),
        NotFoundException,
      );
    });

    it('should throw BadRequestException when updateMemberContact fails with generic error', async () => {
      storageMocks.updateMemberContact.mockResolvedValue({
        success: false,
        error: new Error('update contact failed'),
      });

      await expectRejection(
        service.updateMemberContact('contact-err', { subject: 'Sujet MAJ' }),
        BadRequestException,
      );
    });

    it('should throw BadRequestException when getMemberActivities fails', async () => {
      storageMocks.getMemberActivities.mockResolvedValue({
        success: false,
        error: new Error('activities failed'),
      });

      await expectRejection(service.getMemberActivities('member@example.com'), BadRequestException);
    });

    it('should throw NotFoundException when getMemberDetails fails', async () => {
      storageMocks.getMemberDetails.mockResolvedValue({
        success: false,
        error: new Error('member details not found'),
      });

      await expectRejection(service.getMemberDetails('missing@example.com'), NotFoundException);
    });

    it('should throw BadRequestException when getAllTags fails', async () => {
      storageMocks.getAllTags.mockResolvedValue({
        success: false,
        error: new Error('tags read failed'),
      });

      await expectRejection(service.getAllTags(), BadRequestException);
    });

    it('should throw BadRequestException when deleteTag fails', async () => {
      storageMocks.deleteTag.mockResolvedValue({
        success: false,
        error: new Error('delete tag failed'),
      });

      await expectRejection(service.deleteTag('tag-404'), BadRequestException);
    });

    it('should throw BadRequestException when getMemberTags fails', async () => {
      storageMocks.getTagsByMember.mockResolvedValue({
        success: false,
        error: new Error('member tags failed'),
      });

      await expectRejection(service.getMemberTags('member@example.com'), BadRequestException);
    });

    it('should throw BadRequestException when getMemberTasks fails', async () => {
      storageMocks.getTasksByMember.mockResolvedValue({
        success: false,
        error: new Error('tasks read failed'),
      });

      await expectRejection(service.getMemberTasks('member@example.com'), BadRequestException);
    });

    it('should throw BadRequestException when deleteTask fails', async () => {
      storageMocks.deleteTask.mockResolvedValue({
        success: false,
        error: new Error('task delete failed'),
      });

      await expectRejection(service.deleteTask('task-404'), BadRequestException);
    });

    it('should throw BadRequestException when getMemberRelations fails', async () => {
      storageMocks.getRelationsByMember.mockResolvedValue({
        success: false,
        error: new Error('relations read failed'),
      });

      await expectRejection(service.getMemberRelations('member@example.com'), BadRequestException);
    });

    it('should throw BadRequestException when deleteRelation fails', async () => {
      storageMocks.deleteRelation.mockResolvedValue({
        success: false,
        error: new Error('relation delete failed'),
      });

      await expectRejection(service.deleteRelation('relation-404'), BadRequestException);
    });

    it('should throw BadRequestException when getAllRelations fails', async () => {
      storageMocks.getAllRelations.mockResolvedValue({
        success: false,
        error: new Error('all relations failed'),
      });

      await expectRejection(service.getAllRelations(), BadRequestException);
    });
  });
});
