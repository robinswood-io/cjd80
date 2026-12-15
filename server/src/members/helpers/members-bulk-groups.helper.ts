import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, ilike, inArray, or, type SQL } from 'drizzle-orm';
import { db } from '../../../db';
import { logger } from '../../../lib/logger';
import { hasErrorCode } from '../../common/utils/error-utils';
import {
  duplicateMemberGroupSchema,
  insertMemberGroupMembershipSchema,
  insertMemberGroupSchema,
  memberGroupMemberships,
  memberGroups,
  memberSubscriptions,
  memberTagAssignments,
  members,
  subscriptionTypes,
  updateMemberGroupMembershipSchema,
  updateMemberGroupSchema,
} from '../../../../shared/schema';
import {
  asPlainRecord,
  handleMembersZodError,
  requireMemberRow,
  unknownToMessage,
} from './members-shared';

export async function bulkUpdateStatusImpl(emails: string[], status: string): Promise<{ success: true; updated: number }> {
  if (!emails || emails.length === 0) throw new BadRequestException('Aucun email fourni');
  if (!status) throw new BadRequestException('Statut manquant');
  try {
    await db.update(members).set({ status, updatedAt: new Date() }).where(inArray(members.email, emails));
    logger.info('Bulk status update', { count: emails.length, status });
    return { success: true, updated: emails.length };
  } catch (error) {
    throw new BadRequestException(`Erreur lors de la mise à jour en masse: ${unknownToMessage(error)}`);
  }
}

export async function bulkAssignTagImpl(emails: string[], tagId: string): Promise<{ success: true; assigned: number }> {
  if (!emails || emails.length === 0) throw new BadRequestException('Aucun email fourni');
  if (!tagId) throw new BadRequestException('Tag ID manquant');
  let assigned = 0;
  for (const email of emails) {
    try {
      const existing = await db.select().from(memberTagAssignments)
        .where(and(eq(memberTagAssignments.memberEmail, email), eq(memberTagAssignments.tagId, tagId)))
        .limit(1);
      if (existing.length === 0) {
        await db.insert(memberTagAssignments).values({ memberEmail: email, tagId, assignedBy: 'bulk' });
        assigned++;
      }
    } catch {
      // ignorer les erreurs individuelles
    }
  }
  logger.info('Bulk tag assignment', { count: assigned, tagId });
  return { success: true, assigned };
}

export async function bulkDeleteImpl(emails: string[]): Promise<{ success: true; deleted: number }> {
  if (!emails || emails.length === 0) throw new BadRequestException('Aucun email fourni');
  try {
    const result = await db.delete(members).where(inArray(members.email, emails)).returning({ email: members.email });
    logger.info('Bulk member delete', { count: result.length });
    return { success: true, deleted: result.length };
  } catch (error) {
    throw new BadRequestException(`Erreur lors de la suppression en masse: ${unknownToMessage(error)}`);
  }
}

export async function bulkAssignSubscriptionImpl(
  emails: string[],
  subscriptionTypeId: string,
  startDate: string,
  paymentMethod: string | undefined,
  assignedBy: string,
): Promise<{ success: true; assigned: number }> {
  if (!emails || emails.length === 0) throw new BadRequestException('Aucun email fourni');
  const [subRow] = await db.select().from(subscriptionTypes).where(eq(subscriptionTypes.id, subscriptionTypeId)).limit(1);
  if (!subRow) throw new BadRequestException('Type de cotisation introuvable');
  const { amountInCents, durationType } = subRow;

  const start = new Date(startDate);
  const end = new Date(start);
  if (durationType === 'monthly') end.setUTCMonth(end.getUTCMonth() + 1);
  else if (durationType === 'quarterly') end.setUTCMonth(end.getUTCMonth() + 3);
  else end.setUTCFullYear(end.getUTCFullYear() + 1);
  const endDate = end.toISOString().split('T')[0] ?? startDate;

  let assigned = 0;
  for (const email of emails) {
    try {
      await db.insert(memberSubscriptions).values({
        memberEmail: email,
        subscriptionTypeId,
        subscriptionType: durationType,
        amountInCents,
        startDate,
        endDate,
        status: 'active',
        paymentMethod: paymentMethod ?? null,
        assignedBy,
      });
      assigned++;
    } catch {
      // ignorer les erreurs individuelles
    }
  }
  logger.info('Bulk subscription assignment', { count: assigned, subscriptionTypeId });
  return { success: true, assigned };
}

async function getMembershipsForGroup(groupId: string) {
  return await db
    .select({
      id: memberGroupMemberships.id,
      groupId: memberGroupMemberships.groupId,
      memberEmail: memberGroupMemberships.memberEmail,
      role: memberGroupMemberships.role,
      mission: memberGroupMemberships.mission,
      startDate: memberGroupMemberships.startDate,
      endDate: memberGroupMemberships.endDate,
      notes: memberGroupMemberships.notes,
      assignedBy: memberGroupMemberships.assignedBy,
      createdAt: memberGroupMemberships.createdAt,
      updatedAt: memberGroupMemberships.updatedAt,
      firstName: members.firstName,
      lastName: members.lastName,
      company: members.company,
      status: members.status,
    })
    .from(memberGroupMemberships)
    .leftJoin(members, eq(memberGroupMemberships.memberEmail, members.email))
    .where(eq(memberGroupMemberships.groupId, groupId))
    .orderBy(asc(members.lastName), asc(members.firstName));
}

export async function getMemberGroupsImpl(options?: {
  year?: number | undefined;
  type?: string | undefined;
  memberEmail?: string | undefined;
  search?: string | undefined;
  includeInactive?: boolean | undefined;
}) {
  const conditions: SQL[] = [];
  if (!options?.includeInactive) conditions.push(eq(memberGroups.isActive, true));
  if (options?.year) conditions.push(eq(memberGroups.year, options.year));
  if (options?.type && options.type !== 'all') conditions.push(eq(memberGroups.type, options.type));
  if (options?.search?.trim()) {
    const search = `%${options.search.trim()}%`;
    const searchCondition = or(ilike(memberGroups.name, search), ilike(memberGroups.description, search));
    if (searchCondition) conditions.push(searchCondition);
  }
  if (options?.memberEmail) {
    const memberships = await db
      .select({ groupId: memberGroupMemberships.groupId })
      .from(memberGroupMemberships)
      .where(eq(memberGroupMemberships.memberEmail, options.memberEmail));
    const groupIds = memberships.map((membership) => membership.groupId);
    if (groupIds.length === 0) return { success: true, data: [] };
    conditions.push(inArray(memberGroups.id, groupIds));
  }
  const groups = await db
    .select()
    .from(memberGroups)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(memberGroups.year), asc(memberGroups.name));
  const data = await Promise.all(groups.map(async (group) => {
    const memberships = await getMembershipsForGroup(group.id);
    return { ...group, memberCount: memberships.length, memberships };
  }));
  return { success: true, data };
}

export async function getMemberGroupImpl(groupId: string) {
  const [group] = await db.select().from(memberGroups).where(eq(memberGroups.id, groupId)).limit(1);
  if (!group) throw new NotFoundException('Groupe membre non trouvé');
  const memberships = await getMembershipsForGroup(groupId);
  return { success: true, data: { ...group, memberCount: memberships.length, memberships } };
}

export async function createMemberGroupImpl(data: unknown, createdBy?: string) {
  try {
    const validatedData = insertMemberGroupSchema.parse({ ...asPlainRecord(data), createdBy });
    const created = requireMemberRow(await db.insert(memberGroups).values(validatedData).returning());
    logger.info('Groupe membre créé', { groupId: created.id, name: created.name, year: created.year });
    return await getMemberGroupImpl(created.id);
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Un groupe avec ce nom existe déjà pour cette année');
    return handleMembersZodError(error);
  }
}

export async function updateMemberGroupImpl(groupId: string, data: unknown) {
  try {
    const validatedData = updateMemberGroupSchema.parse(data);
    const [updated] = await db
      .update(memberGroups)
      .set({ ...validatedData, updatedAt: new Date() })
      .where(eq(memberGroups.id, groupId))
      .returning();
    if (!updated) throw new NotFoundException('Groupe membre non trouvé');
    return await getMemberGroupImpl(updated.id);
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Un groupe avec ce nom existe déjà pour cette année');
    return handleMembersZodError(error);
  }
}

export async function deleteMemberGroupImpl(groupId: string) {
  const [deleted] = await db.delete(memberGroups).where(eq(memberGroups.id, groupId)).returning({ id: memberGroups.id });
  if (!deleted) throw new NotFoundException('Groupe membre non trouvé');
  logger.info('Groupe membre supprimé', { groupId });
  return { success: true };
}

export async function addMemberToGroupImpl(groupId: string, data: unknown, assignedBy?: string) {
  try {
    await getMemberGroupImpl(groupId);
    const validatedData = insertMemberGroupMembershipSchema.parse({
      ...asPlainRecord(data),
      groupId,
      assignedBy,
    });
    const created = requireMemberRow(await db.insert(memberGroupMemberships).values(validatedData).returning());
    logger.info('Membre ajouté à un groupe annuel', { groupId, memberEmail: created.memberEmail });
    return { success: true, data: created };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Ce membre est déjà dans ce groupe');
    return handleMembersZodError(error);
  }
}

export async function updateMemberGroupMembershipImpl(groupId: string, membershipId: string, data: unknown) {
  try {
    const validatedData = updateMemberGroupMembershipSchema.parse(data);
    const [updated] = await db
      .update(memberGroupMemberships)
      .set({ ...validatedData, updatedAt: new Date() })
      .where(and(eq(memberGroupMemberships.id, membershipId), eq(memberGroupMemberships.groupId, groupId)))
      .returning();
    if (!updated) throw new NotFoundException('Affectation groupe/membre non trouvée');
    return { success: true, data: updated };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function removeMemberFromGroupImpl(groupId: string, membershipId: string) {
  const [deleted] = await db
    .delete(memberGroupMemberships)
    .where(and(eq(memberGroupMemberships.id, membershipId), eq(memberGroupMemberships.groupId, groupId)))
    .returning({ id: memberGroupMemberships.id });
  if (!deleted) throw new NotFoundException('Affectation groupe/membre non trouvée');
  return { success: true };
}

export async function duplicateMemberGroupImpl(groupId: string, data: unknown, createdBy?: string) {
  try {
    const { targetYear, name } = duplicateMemberGroupSchema.parse(data);
    const source = (await getMemberGroupImpl(groupId)).data;
    const created = requireMemberRow(
      await db.insert(memberGroups).values({
        name: name ?? source.name,
        type: source.type,
        year: targetYear,
        description: source.description,
        color: source.color,
        isActive: true,
        createdBy: createdBy ?? null,
      }).returning(),
    );
    const shiftDate = (value: string | null) => (value ? `${targetYear}${value.slice(4)}` : null);
    if (source.memberships.length > 0) {
      await db.insert(memberGroupMemberships).values(source.memberships.map((membership) => ({
        groupId: created.id,
        memberEmail: membership.memberEmail,
        role: membership.role,
        mission: membership.mission,
        startDate: shiftDate(membership.startDate),
        endDate: shiftDate(membership.endDate),
        notes: membership.notes,
        assignedBy: createdBy ?? null,
      })));
    }
    logger.info('Groupe membre dupliqué', { sourceGroupId: groupId, targetGroupId: created.id, targetYear });
    return await getMemberGroupImpl(created.id);
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Un groupe avec ce nom existe déjà pour cette année');
    return handleMembersZodError(error);
  }
}

export async function getMemberGroupSummaryImpl(year?: number) {
  const conditions: SQL[] = [];
  if (year) conditions.push(eq(memberGroups.year, year));
  const rows = await db
    .select({
      groupId: memberGroups.id,
      groupName: memberGroups.name,
      groupType: memberGroups.type,
      groupYear: memberGroups.year,
      groupColor: memberGroups.color,
      membershipId: memberGroupMemberships.id,
      memberEmail: memberGroupMemberships.memberEmail,
      role: memberGroupMemberships.role,
      mission: memberGroupMemberships.mission,
      firstName: members.firstName,
      lastName: members.lastName,
      company: members.company,
    })
    .from(memberGroups)
    .leftJoin(memberGroupMemberships, eq(memberGroups.id, memberGroupMemberships.groupId))
    .leftJoin(members, eq(memberGroupMemberships.memberEmail, members.email))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(memberGroups.year), asc(memberGroups.name), asc(members.lastName));

  type GroupMatrixRow = (typeof rows)[number];
  type GroupMatrixMember = {
    memberEmail: string;
    firstName: GroupMatrixRow['firstName'];
    lastName: GroupMatrixRow['lastName'];
    company: GroupMatrixRow['company'];
    groups: Array<{
      id: GroupMatrixRow['groupId'];
      name: GroupMatrixRow['groupName'];
      type: GroupMatrixRow['groupType'];
      year: GroupMatrixRow['groupYear'];
      color: GroupMatrixRow['groupColor'];
      role: GroupMatrixRow['role'];
      mission: GroupMatrixRow['mission'];
    }>;
  };
  const byMember = new Map<string, GroupMatrixMember>();
  for (const row of rows) {
    if (!row.memberEmail) continue;
    const existing = byMember.get(row.memberEmail) ?? {
      memberEmail: row.memberEmail,
      firstName: row.firstName,
      lastName: row.lastName,
      company: row.company,
      groups: [],
    };
    existing.groups.push({
      id: row.groupId,
      name: row.groupName,
      type: row.groupType,
      year: row.groupYear,
      color: row.groupColor,
      role: row.role,
      mission: row.mission,
    });
    byMember.set(row.memberEmail, existing);
  }
  return { success: true, data: { rows, members: Array.from(byMember.values()) } };
}
