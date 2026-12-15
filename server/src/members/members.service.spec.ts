import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DuplicateError } from '../../../shared/schema';
import {
  expectEqualUnknown,
  expectObjectContaining,
  expectRejection,
  restorePatchedMethods,
} from '../../../test/utils/bun-test-compat';
import type { MembersService } from './members.service';
import {
  createMembersServiceHarness,
  type MembersMockFn,
  type MembersStorageMocks,
} from './__tests__/members-test-helpers';

describe('MembersService (Part 1 - CRM, Members, Subscriptions)', () => {
  let service: MembersService;
  let storageMocks: MembersStorageMocks;
  let notifyNewMemberProposalMock: MembersMockFn;

  beforeEach(() => {
    const harness = createMembersServiceHarness();
    service = harness.service;
    storageMocks = harness.storageMocks;
    notifyNewMemberProposalMock = harness.notifyNewMemberProposalMock;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('proposeMember', () => {
    it('should propose a new member successfully', async () => {
      const memberData = {
        firstName: 'Jean',
        lastName: 'Dupont',
        email: 'jean.dupont@example.com',
        company: 'Entreprise SAS',
        phone: '+33612345678',
        role: 'Directeur',
        notes: 'Notes',
        proposedBy: 'proposer@example.com',
      };

      const mockMember = {
        id: 'member-123',
        ...memberData,
      };

      storageMocks.proposeMember.mockResolvedValue({
        success: true,
        data: mockMember,
      });

      storageMocks.createTrackingMetric.mockResolvedValue({});

      const result = await service.proposeMember(memberData);

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'member-123' }));
      expect(storageMocks.proposeMember).toHaveBeenCalledWith(expect.objectContaining({
        email: memberData.email,
        firstName: memberData.firstName,
      }));
    });

    it('should throw ConflictException on duplicate email', async () => {
      const memberData = {
        firstName: 'Jean',
        lastName: 'Dupont',
        email: 'jean.dupont@example.com',
        proposedBy: 'proposer@example.com',
      };

      storageMocks.proposeMember.mockResolvedValue({
        success: false,
        error: new DuplicateError('Email already exists'),
      });

      await expectRejection(service.proposeMember(memberData), ConflictException);
    });

    it('should continue even if tracking metric creation fails', async () => {
      const memberData = {
        firstName: 'Alice',
        lastName: 'Martin',
        email: 'alice.martin@example.com',
        proposedBy: 'proposer@example.com',
      };

      const mockMember = {
        id: 'member-456',
        ...memberData,
      };

      storageMocks.proposeMember.mockResolvedValue({
        success: true,
        data: mockMember,
      });

      storageMocks.createTrackingMetric.mockRejectedValue(new Error('metric failed'));

      const result = await service.proposeMember(memberData);

      expect(result.success).toBe(true);
      expect(notifyNewMemberProposalMock).toHaveBeenCalledWith(expect.objectContaining({
        email: memberData.email,
      }));
    });

    it('should throw BadRequestException on non-duplicate storage error', async () => {
      const memberData = {
        firstName: 'Jean',
        lastName: 'Dupont',
        email: 'jean.dupont@example.com',
        proposedBy: 'proposer@example.com',
      };

      storageMocks.proposeMember.mockResolvedValue({
        success: false,
        error: new Error('storage error'),
      });

      await expectRejection(service.proposeMember(memberData), BadRequestException);
    });

    it('should throw BadRequestException on invalid data', async () => {
      const invalidData = {
        email: 'invalid-email',
        firstName: '',
      };

      await expectRejection(service.proposeMember(invalidData), BadRequestException);
    });
  });

  describe('getMembers - CRUD et Pagination', () => {
    it('should retrieve members with default pagination', async () => {
      const mockMembers = [
        { id: '1', email: 'user1@example.com', firstName: 'User', lastName: 'One' },
        { id: '2', email: 'user2@example.com', firstName: 'User', lastName: 'Two' },
      ];

      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: {
          data: mockMembers,
          total: 2,
          page: 1,
          limit: 20,
          pageCount: 1,
        },
      });

      const result = await service.getMembers(1, 20);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      });
    });

    it('should retrieve members with custom pagination', async () => {
      const mockMembers = Array.from({ length: 10 }, (_, i) => ({
        id: `${i + 1}`,
        email: `user${i + 1}@example.com`,
      }));

      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: {
          data: mockMembers,
          total: 50,
          page: 2,
          limit: 10,
          pageCount: 5,
        },
      });

      const result = await service.getMembers(2, 10);

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(10);
      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 2,
        limit: 10,
      });
    });

    it('should apply status filter', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, 'active');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        status: 'active',
      });
    });

    it('should ignore "all" status filter', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, 'all');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      });
    });

    it('should throw BadRequestException on storage error', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(service.getMembers(1, 20), BadRequestException);
    });
  });

  describe('getMembers - Search et Filtres', () => {
    it('should apply search filter', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, undefined, 'dupont');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        search: 'dupont',
      });
    });

    it('should ignore empty search', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, undefined, '   ');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      });
    });

    it('should apply score filter (high)', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, undefined, undefined, 'high');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        score: 'high',
      });
    });

    it('should apply activity filter (recent)', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, undefined, undefined, undefined, 'recent');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        activity: 'recent',
      });
    });

    it('should apply multiple filters', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, 'active', 'dupont', 'high', 'recent');

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        status: 'active',
        search: 'dupont',
        score: 'high',
        activity: 'recent',
      });
    });

    it('should apply prospects pipeline filters', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(
        1,
        20,
        'all',
        undefined,
        undefined,
        undefined,
        'En discussion',
        'Lyon',
        '69',
        'owner@example.com',
        true,
        false,
      );

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        prospectionStatus: 'En discussion',
        city: 'Lyon',
        department: '69',
        assignedTo: 'owner@example.com',
        onlyProspects: true,
      });
    });

    it('should apply excludeProspects filter without optional empty filters', async () => {
      storageMocks.getMembers.mockResolvedValue({
        success: true,
        data: { data: [], total: 0, page: 1, limit: 20, pageCount: 0 },
      });

      await service.getMembers(1, 20, 'all', '', undefined, undefined, 'all', '   ', 'all', 'all', false, true);

      expect(storageMocks.getMembers).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        excludeProspects: true,
      });
    });
  });

  describe('getMemberByEmail', () => {
    it('should retrieve a member by email', async () => {
      const mockMember = {
        id: 'member-123',
        email: 'jean.dupont@example.com',
        firstName: 'Jean',
        lastName: 'Dupont',
      };

      storageMocks.getMemberByEmail.mockResolvedValue({
        success: true,
        data: mockMember,
      });

      const result = await service.getMemberByEmail('jean.dupont@example.com');

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'member-123' }));
    });

    it('should throw NotFoundException when member not found', async () => {
      storageMocks.getMemberByEmail.mockResolvedValue({
        success: true,
        data: null,
      });

      await expectRejection(service.getMemberByEmail('nonexistent@example.com'), NotFoundException);
    });

    it('should throw NotFoundException on storage error', async () => {
      storageMocks.getMemberByEmail.mockResolvedValue({
        success: false,
        error: new Error('Not found'),
      });

      await expectRejection(service.getMemberByEmail('jean.dupont@example.com'), NotFoundException);
    });
  });

  describe('createMember', () => {
    it('should default assignedTo to creator email when missing', async () => {
      const payload = {
        email: 'new.member@example.com',
        firstName: 'Nina',
        lastName: 'Durand',
      };
      const creatorEmail = 'admin@example.com';
      const createdMember = {
        id: 'member-created',
        ...payload,
        assignedTo: creatorEmail,
      };

      storageMocks.createOrUpdateMember.mockResolvedValue({
        success: true,
        data: createdMember,
      });
      storageMocks.createOwnershipHistoryEntry.mockResolvedValue({});

      const result = await service.createMember(payload, creatorEmail);

      const actual: unknown = result;
      expect(actual).toEqual({ success: true, data: createdMember });
      expect(storageMocks.createOrUpdateMember).toHaveBeenCalledWith(expect.objectContaining({
        email: payload.email,
        assignedTo: creatorEmail,
        createdBy: creatorEmail,
      }));
      expect(storageMocks.createOwnershipHistoryEntry).toHaveBeenCalledWith({
        memberEmail: payload.email,
        action: 'created',
        adminEmail: creatorEmail,
        toEmail: creatorEmail,
      });
    });

    it('should throw ConflictException on duplicate member creation', async () => {
      const payload = {
        email: 'duplicate.member@example.com',
        firstName: 'Nina',
        lastName: 'Durand',
      };

      storageMocks.createOrUpdateMember.mockResolvedValue({
        success: false,
        error: new DuplicateError('duplicate'),
      });

      await expectRejection(service.createMember(payload, 'admin@example.com'), ConflictException);
    });

    it('should throw BadRequestException on invalid payload', async () => {
      const payload = {
        email: 'invalid-email',
        firstName: 'N',
        lastName: 'D',
      };

      await expectRejection(service.createMember(payload, 'admin@example.com'), BadRequestException);
    });

    it('should throw BadRequestException on non-duplicate storage error', async () => {
      const payload = {
        email: 'broken.member@example.com',
        firstName: 'Nina',
        lastName: 'Durand',
      };

      storageMocks.createOrUpdateMember.mockResolvedValue({
        success: false,
        error: new Error('insert failed'),
      });

      await expectRejection(service.createMember(payload, 'admin@example.com'), BadRequestException);
    });

    it('should still return success when ownership history entry fails', async () => {
      const payload = {
        email: 'history.fail@example.com',
        firstName: 'Nina',
        lastName: 'Durand',
      };
      const creatorEmail = 'admin@example.com';
      const createdMember = {
        id: 'member-history-fail',
        ...payload,
      };

      storageMocks.createOrUpdateMember.mockResolvedValue({
        success: true,
        data: createdMember,
      });
      storageMocks.createOwnershipHistoryEntry.mockRejectedValue(
        new Error('history write failed'),
      );

      const result = await service.createMember(payload, creatorEmail);

      const actual: unknown = result;
      expect(actual).toEqual({ success: true, data: createdMember });
    });
  });

  describe('getMemberOwnershipHistory', () => {
    it('should return ownership history when storage succeeds', async () => {
      const historyEntries = [
        {
          id: 'history-1',
          memberEmail: 'member@example.com',
          action: 'assigned',
          fromEmail: 'old-owner@example.com',
          toEmail: 'new-owner@example.com',
        },
      ];

      storageMocks.getMemberOwnershipHistory.mockResolvedValue({
        success: true,
        data: historyEntries,
      });

      const result = await service.getMemberOwnershipHistory('member@example.com');

      const actual: unknown = result;
      expect(actual).toEqual({ success: true, data: historyEntries });
    });

    it('should throw BadRequestException when history retrieval fails', async () => {
      storageMocks.getMemberOwnershipHistory.mockResolvedValue({
        success: false,
        error: new Error('history error'),
      });

      await expectRejection(service.getMemberOwnershipHistory('member@example.com'), BadRequestException);
    });
  });

  describe('updateMember - Data Validation', () => {
    it('should update member with valid data', async () => {
      const email = 'jean.dupont@example.com';
      const updateData = {
        firstName: 'Jean-Paul',
        company: 'New Company',
      };

      const mockUpdatedMember = {
        id: 'member-123',
        email,
        ...updateData,
      };

      storageMocks.getMemberByEmail.mockResolvedValue({
        success: true,
        data: { status: 'active', id: 'member-123', email },
      });

      storageMocks.updateMember.mockResolvedValue({
        success: true,
        data: mockUpdatedMember,
      });

      const result = await service.updateMember(email, updateData, 'admin@example.com');

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'member-123' }));
    });

    it('should throw BadRequestException on validation error', async () => {
      const email = 'jean.dupont@example.com';
      const invalidData = {
        firstName: '',
        email: 'not-an-email',
      };

      await expectRejection(service.updateMember(email, invalidData, 'admin@example.com'), BadRequestException);
    });

    it('should throw BadRequestException on storage error', async () => {
      const email = 'jean.dupont@example.com';
      const updateData = { firstName: 'Jean' };

      storageMocks.getMemberByEmail.mockResolvedValue({
        success: true,
        data: { status: 'active', id: 'member-123', email },
      });

      storageMocks.updateMember.mockResolvedValue({
        success: false,
        error: new Error('Update failed'),
      });

      await expectRejection(service.updateMember(email, updateData, 'admin@example.com'), BadRequestException);
    });

    it('should handle status change from proposed to active', async () => {
      const email = 'jean.dupont@example.com';
      const updateData = { status: 'active' };
      const mockMember = {
        id: 'member-123',
        email,
        status: 'proposed',
      };

      storageMocks.getMemberByEmail.mockResolvedValue({
        success: true,
        data: mockMember,
      });

      storageMocks.updateMember.mockResolvedValue({
        success: true,
        data: { ...mockMember, status: 'active' },
      });

      storageMocks.createTrackingMetric.mockResolvedValue({});

      await service.updateMember(email, updateData, 'admin@example.com');

      expect(storageMocks.updateMember).toHaveBeenCalledWith(email, updateData);
    });

    it('should handle status change from active to inactive', async () => {
      const email = 'jean.dupont@example.com';
      const updateData = { status: 'inactive' };
      const mockMember = {
        id: 'member-123',
        email,
        status: 'active',
      };

      storageMocks.getMemberByEmail.mockResolvedValue({
        success: true,
        data: mockMember,
      });

      storageMocks.updateMember.mockResolvedValue({
        success: true,
        data: { ...mockMember, status: 'inactive' },
      });

      storageMocks.createTrackingMetric.mockResolvedValue({});

      await service.updateMember(email, updateData, 'admin@example.com');

      expect(storageMocks.updateMember).toHaveBeenCalledWith(email, updateData);
    });
  });

  describe('deleteMember', () => {
    it('should delete a member successfully', async () => {
      const email = 'jean.dupont@example.com';

      storageMocks.deleteMember.mockResolvedValue({
        success: true,
      });

      await service.deleteMember(email);

      expect(storageMocks.deleteMember).toHaveBeenCalledWith(email);
    });

    it('should throw NotFoundException when member not found', async () => {
      const email = 'nonexistent@example.com';
      const notFoundError = new Error('Member not found');
      notFoundError.name = 'NotFoundError';

      storageMocks.deleteMember.mockResolvedValue({
        success: false,
        error: notFoundError,
      });

      await expectRejection(service.deleteMember(email), NotFoundException);
    });

    it('should throw BadRequestException on other errors', async () => {
      const email = 'jean.dupont@example.com';

      storageMocks.deleteMember.mockResolvedValue({
        success: false,
        error: new Error('Database error'),
      });

      await expectRejection(service.deleteMember(email), BadRequestException);
    });
  });

  describe('getMemberSubscriptions', () => {
    it('should retrieve subscriptions for a member', async () => {
      const mockSubscriptions = [
        { id: '1', memberEmail: 'user@example.com', amountInCents: 50000 },
        { id: '2', memberEmail: 'user@example.com', amountInCents: 75000 },
      ];

      storageMocks.getSubscriptionsByMember.mockResolvedValue(mockSubscriptions);

      const result = await service.getMemberSubscriptions('user@example.com');

      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(2);
    });
  });

  describe('createMemberSubscription - Data Validation', () => {
    it('should create a subscription with valid data', async () => {
      const email = 'user@example.com';
      const subscriptionData = {
        amountInCents: 50000,
        subscriptionType: 'yearly',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      };

      const mockSubscription = {
        id: 'sub-123',
        memberEmail: email,
        ...subscriptionData,
      };

      storageMocks.createSubscription.mockResolvedValue(mockSubscription);

      const result = await service.createMemberSubscription(email, subscriptionData);

      expect(result.success).toBe(true);
      expectEqualUnknown(result.data, expectObjectContaining({ id: 'sub-123' }));
    });

    it('should throw BadRequestException on invalid data', async () => {
      const email = 'user@example.com';
      const invalidData = {
        amountInCents: 'not-a-number',
      };

      await expectRejection(service.createMemberSubscription(email, invalidData), BadRequestException);
    });

    it('should rethrow non-zod errors from subscription creation', async () => {
      const email = 'user@example.com';
      const subscriptionData = {
        amountInCents: 50000,
        subscriptionType: 'yearly',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      };

      const storageError = new Error('db timeout');
      storageMocks.createSubscription.mockRejectedValue(storageError);

      const err = await expectRejection(
        service.createMemberSubscription(email, subscriptionData),
        'db timeout',
      );
      expect(err).toBe(storageError);
    });
  });
});
