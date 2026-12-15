import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { StorageService } from '../common/storage/storage.service';
import { IntegrationsService } from '../integrations/integrations.service';
import { AutomationsService } from '../automations/automations.service';
import { AuditService } from '../audit/audit.service';
import type { MembersDeps } from './helpers/members-shared';
import {
  assignMemberImpl,
  createMemberImpl,
  createMemberSubscriptionImpl,
  deleteMemberImpl,
  exportMembersImpl,
  getMemberActivitiesImpl,
  getMemberByEmailImpl,
  getMemberDetailsImpl,
  getMemberOwnershipHistoryImpl,
  getMemberStatsImpl,
  getMemberSubscriptionsImpl,
  getMembersImpl,
  proposeMemberImpl,
  requestErasureImpl,
  updateMemberImpl,
} from './helpers/members-crm.helper';
import {
  assignTagToMemberImpl,
  createMemberContactImpl,
  createMemberRelationImpl,
  createMemberTaskImpl,
  createTagImpl,
  deleteMemberContactImpl,
  deleteRelationImpl,
  deleteTagImpl,
  deleteTaskImpl,
  getAllRelationsImpl,
  getAllTagsImpl,
  getAllTasksImpl,
  getMemberContactsImpl,
  getMemberRelationsImpl,
  getMemberTagsImpl,
  getMemberTasksImpl,
  removeTagFromMemberImpl,
  updateMemberContactImpl,
  updateTagImpl,
  updateTaskImpl,
} from './helpers/members-tags-tasks.helper';
import {
  addMemberToGroupImpl,
  bulkAssignSubscriptionImpl,
  bulkAssignTagImpl,
  bulkDeleteImpl,
  bulkUpdateStatusImpl,
  createMemberGroupImpl,
  deleteMemberGroupImpl,
  duplicateMemberGroupImpl,
  getMemberGroupImpl,
  getMemberGroupSummaryImpl,
  getMemberGroupsImpl,
  removeMemberFromGroupImpl,
  updateMemberGroupImpl,
  updateMemberGroupMembershipImpl,
} from './helpers/members-bulk-groups.helper';

/**
 * Service Members - Gestion des membres/CRM
 */
@Injectable()
export class MembersService {
  private readonly deps: MembersDeps;

  constructor(
    private readonly storageService: StorageService,
    private readonly integrationsService?: IntegrationsService,
    private readonly automationsService?: AutomationsService,
    @Optional() private readonly auditService?: AuditService,
  ) {
    this.deps = {
      storageService: this.storageService,
      integrationsService: this.integrationsService,
      automationsService: this.automationsService,
      auditService: this.auditService,
    };
  }

  proposeMember(data: unknown) {
    return proposeMemberImpl(this.deps, data);
  }

  createMember(data: unknown, creatorEmail: string) {
    return createMemberImpl(this.deps, data, creatorEmail);
  }

  assignMember(memberEmail: string, data: unknown, currentUserEmail: string) {
    return assignMemberImpl(this.deps, memberEmail, data, currentUserEmail);
  }

  getMemberOwnershipHistory(memberEmail: string) {
    return getMemberOwnershipHistoryImpl(this.deps, memberEmail);
  }

  getMembers(
    page: number = 1,
    limit: number = 20,
    status?: string,
    search?: string,
    score?: 'high' | 'medium' | 'low',
    activity?: 'recent' | 'inactive',
    prospectionStatus?: string,
    city?: string,
    department?: string,
    assignedTo?: string,
    onlyProspects?: boolean,
    excludeProspects?: boolean,
    options?: { cursor?: string | undefined; projection?: 'list' | 'directory' | 'kanban' | 'export' | undefined },
  ) {
    return getMembersImpl(
      this.deps,
      page,
      limit,
      status,
      search,
      score,
      activity,
      prospectionStatus,
      city,
      department,
      assignedTo,
      onlyProspects,
      excludeProspects,
      options,
    );
  }

  async searchDirectory(search: string, cursor?: string, limit = 20) {
    if (search.trim().length < 2) throw new BadRequestException('Saisissez au moins deux caractères.');
    return this.getMembers(
      1,
      Math.min(limit, 20),
      undefined,
      search,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { cursor, projection: 'directory' },
    );
  }

  getMemberStats() { return getMemberStatsImpl(this.deps); }
  exportMembers(filters: Record<string, unknown>, actorEmail: string) { return exportMembersImpl(this.deps, filters, actorEmail); }
  requestErasure(email: string, actorEmail: string, input: { confirm?: boolean | undefined; requestReference?: string | undefined }) {
    return requestErasureImpl(this.deps, email, actorEmail, input);
  }
  getMemberByEmail(email: string) { return getMemberByEmailImpl(this.deps, email); }
  getMemberActivities(email: string) { return getMemberActivitiesImpl(this.deps, email); }
  getMemberDetails(email: string) { return getMemberDetailsImpl(this.deps, email); }
  updateMember(email: string, data: unknown, userEmail: string) { return updateMemberImpl(this.deps, email, data, userEmail); }
  deleteMember(email: string) { return deleteMemberImpl(this.deps, email); }
  getMemberSubscriptions(email: string) { return getMemberSubscriptionsImpl(this.deps, email); }
  createMemberSubscription(email: string, data: unknown) { return createMemberSubscriptionImpl(this.deps, email, data); }

  getAllTags() { return getAllTagsImpl(this.deps); }
  createTag(data: unknown) { return createTagImpl(this.deps, data); }
  updateTag(id: string, data: unknown) { return updateTagImpl(this.deps, id, data); }
  deleteTag(id: string) { return deleteTagImpl(this.deps, id); }
  getMemberTags(email: string) { return getMemberTagsImpl(this.deps, email); }
  assignTagToMember(email: string, data: unknown, userEmail?: string) { return assignTagToMemberImpl(this.deps, email, data, userEmail); }
  removeTagFromMember(email: string, tagId: string) { return removeTagFromMemberImpl(this.deps, email, tagId); }

  getMemberTasks(email: string) { return getMemberTasksImpl(this.deps, email); }
  createMemberTask(email: string, data: unknown, userEmail?: string) { return createMemberTaskImpl(this.deps, email, data, userEmail); }
  updateTask(id: string, data: unknown, userEmail?: string) { return updateTaskImpl(this.deps, id, data, userEmail); }
  deleteTask(id: string) { return deleteTaskImpl(this.deps, id); }

  getMemberRelations(email: string) { return getMemberRelationsImpl(this.deps, email); }
  createMemberRelation(email: string, data: unknown, userEmail?: string) { return createMemberRelationImpl(this.deps, email, data, userEmail); }
  deleteRelation(id: string) { return deleteRelationImpl(this.deps, id); }
  getAllRelations() { return getAllRelationsImpl(this.deps); }
  getAllTasks(filters?: { status?: string | undefined; assignedTo?: string | undefined }) { return getAllTasksImpl(this.deps, filters); }

  getMemberContacts(memberEmail: string) { return getMemberContactsImpl(this.deps, memberEmail); }
  createMemberContact(memberEmail: string, data: unknown, userEmail: string) { return createMemberContactImpl(this.deps, memberEmail, data, userEmail); }
  updateMemberContact(id: string, data: unknown) { return updateMemberContactImpl(this.deps, id, data); }
  deleteMemberContact(id: string) { return deleteMemberContactImpl(this.deps, id); }

  bulkUpdateStatus(emails: string[], status: string) { return bulkUpdateStatusImpl(emails, status); }
  bulkAssignTag(emails: string[], tagId: string) { return bulkAssignTagImpl(emails, tagId); }
  bulkDelete(emails: string[]) { return bulkDeleteImpl(emails); }
  bulkAssignSubscription(
    emails: string[],
    subscriptionTypeId: string,
    startDate: string,
    paymentMethod: string | undefined,
    assignedBy: string,
  ) {
    return bulkAssignSubscriptionImpl(emails, subscriptionTypeId, startDate, paymentMethod, assignedBy);
  }

  getMemberGroups(options?: Parameters<typeof getMemberGroupsImpl>[0]) { return getMemberGroupsImpl(options); }
  getMemberGroup(groupId: string) { return getMemberGroupImpl(groupId); }
  createMemberGroup(data: unknown, createdBy?: string) { return createMemberGroupImpl(data, createdBy); }
  updateMemberGroup(groupId: string, data: unknown) { return updateMemberGroupImpl(groupId, data); }
  deleteMemberGroup(groupId: string) { return deleteMemberGroupImpl(groupId); }
  addMemberToGroup(groupId: string, data: unknown, assignedBy?: string) { return addMemberToGroupImpl(groupId, data, assignedBy); }
  updateMemberGroupMembership(groupId: string, membershipId: string, data: unknown) {
    return updateMemberGroupMembershipImpl(groupId, membershipId, data);
  }
  removeMemberFromGroup(groupId: string, membershipId: string) { return removeMemberFromGroupImpl(groupId, membershipId); }
  duplicateMemberGroup(groupId: string, data: unknown, createdBy?: string) { return duplicateMemberGroupImpl(groupId, data, createdBy); }
  getMemberGroupSummary(year?: number) { return getMemberGroupSummaryImpl(year); }
}
