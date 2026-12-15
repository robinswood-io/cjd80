import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  DuplicateError,
  assignMemberSchema,
  insertMemberSchema,
  insertMemberSubscriptionSchema,
  proposeMemberSchema,
  updateMemberSchema,
} from '../../../../shared/schema';
import { logger } from '../../../lib/logger';
import { emailNotificationService } from '../../../email-notification-service';
import {
  type MembersDeps,
  asPlainRecord,
  emitAutomationEventBestEffort,
  emitOutboundEventBestEffort,
  handleMembersZodError,
  storageErr,
} from './members-shared';

export async function proposeMemberImpl(deps: MembersDeps, data: unknown) {
  try {
    const validatedData = proposeMemberSchema.parse(data);
    const result = await deps.storageService.instance.proposeMember({
      email: validatedData.email,
      firstName: validatedData.firstName,
      lastName: validatedData.lastName,
      company: validatedData.company,
      phone: validatedData.phone,
      role: validatedData.role,
      notes: validatedData.notes,
      proposedBy: validatedData.proposedBy,
    });
    if (!result.success) {
      const error = storageErr(result);
      if (error instanceof DuplicateError) throw new ConflictException(error.message);
      throw new BadRequestException(error.message);
    }
    if (result.data) {
      await deps.storageService.instance
        .createTrackingMetric({
          entityType: 'member',
          entityId: result.data.id,
          entityEmail: result.data.email,
          metricType: 'status_change',
          metricValue: 0,
          description: `Membre proposé par ${validatedData.proposedBy}`,
          recordedBy: validatedData.proposedBy,
        })
        .catch((err: unknown) => {
          logger.error('Failed to create tracking metric for member proposal', { error: err });
        });
    }
    await emailNotificationService.notifyNewMemberProposal({
      firstName: validatedData.firstName,
      lastName: validatedData.lastName,
      email: validatedData.email,
      ...(validatedData.company !== undefined ? { company: validatedData.company } : {}),
      ...(validatedData.phone !== undefined ? { phone: validatedData.phone } : {}),
      ...(validatedData.role !== undefined ? { role: validatedData.role } : {}),
      ...(validatedData.notes !== undefined ? { notes: validatedData.notes } : {}),
      proposedBy: validatedData.proposedBy,
    });
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function createMemberImpl(deps: MembersDeps, data: unknown, creatorEmail: string) {
  try {
    const validatedData = insertMemberSchema.parse(data);
    const assignedTo = validatedData.assignedTo ?? creatorEmail;
    const result = await deps.storageService.instance.createOrUpdateMember({
      email: validatedData.email,
      firstName: validatedData.firstName,
      lastName: validatedData.lastName,
      company: validatedData.company,
      department: validatedData.department,
      city: validatedData.city,
      postalCode: validatedData.postalCode,
      firstContactDate: validatedData.firstContactDate,
      meetingDate: validatedData.meetingDate,
      sector: validatedData.sector,
      phone: validatedData.phone,
      role: validatedData.role,
      notes: validatedData.notes,
      status: validatedData.status,
      prospectionStatus: validatedData.prospectionStatus,
      proposedBy: validatedData.proposedBy,
      soncasProfile: validatedData.soncasProfile,
      createdBy: creatorEmail,
      assignedTo,
    });
    if (!result.success) {
      const error = storageErr(result);
      if (error instanceof DuplicateError) throw new ConflictException(error.message);
      throw new BadRequestException(error.message);
    }
    if (result.data) {
      await deps.storageService.instance.createOwnershipHistoryEntry({
        memberEmail: result.data.email,
        action: 'created',
        adminEmail: creatorEmail,
        toEmail: assignedTo,
      }).catch((err: unknown) => logger.error('Failed to create ownership history entry', { error: err }));
      const automationPayload = {
        id: result.data.email,
        email: result.data.email,
        status: result.data.status,
        prospectionStatus: result.data.prospectionStatus,
        createdBy: creatorEmail,
        assignedTo,
      };
      emitOutboundEventBestEffort(deps, 'member.created', automationPayload);
      emitAutomationEventBestEffort(deps, 'member.created', automationPayload);
    }
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function assignMemberImpl(deps: MembersDeps, memberEmail: string, data: unknown, currentUserEmail: string) {
  try {
    const validatedData = assignMemberSchema.parse(data);
    const result = await deps.storageService.instance.assignMember(
      memberEmail,
      validatedData.assignedTo,
      currentUserEmail,
      validatedData.note,
    );
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function getMemberOwnershipHistoryImpl(deps: MembersDeps, memberEmail: string) {
  const result = await deps.storageService.instance.getMemberOwnershipHistory(memberEmail);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function getMembersImpl(
  deps: MembersDeps,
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
  const result = await deps.storageService.instance.getMembers({
    page,
    limit,
    ...(status && status !== 'all' ? { status } : {}),
    ...(search && search.trim() ? { search } : {}),
    ...(score ? { score } : {}),
    ...(activity ? { activity } : {}),
    ...(prospectionStatus && prospectionStatus !== 'all' ? { prospectionStatus } : {}),
    ...(city && city.trim() ? { city } : {}),
    ...(department && department !== 'all' ? { department } : {}),
    ...(assignedTo && assignedTo !== 'all' ? { assignedTo } : {}),
    ...(onlyProspects ? { onlyProspects: true } : {}),
    ...(excludeProspects ? { excludeProspects: true } : {}),
    ...(options?.cursor ? { cursor: options.cursor } : {}),
    ...(options?.projection ? { projection: options.projection } : {}),
  });
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, ...result.data };
}

export async function getMemberStatsImpl(deps: MembersDeps) {
  const result = await deps.storageService.instance.getMemberStats();
  if (!result.success) throw new BadRequestException({ code: 'MEMBER_STATS_UNAVAILABLE' });
  return { success: true, data: result.data };
}

export async function exportMembersImpl(deps: MembersDeps, filters: Record<string, unknown>, actorEmail: string) {
  const limit = Math.min(Math.max(Number(filters['limit']) || 200, 1), 1000);
  const cursor = typeof filters['cursor'] === 'string' ? filters['cursor'] : undefined;
  const status = typeof filters['status'] === 'string' ? filters['status'] : undefined;
  const search = typeof filters['search'] === 'string' ? filters['search'] : undefined;
  const result = await deps.storageService.instance.getMembers({
    limit,
    projection: 'export',
    ...(cursor !== undefined ? { cursor } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(search !== undefined ? { search } : {}),
  });
  if (!result.success) throw new BadRequestException({ code: 'MEMBER_EXPORT_FAILED' });
  await deps.auditService?.record({
    actorEmail,
    action: 'members.export',
    entityType: 'member',
    metadata: { count: result.data.data.length, limitedTo: limit, hasNextPage: Boolean(result.data.nextCursor) },
  });
  return { success: true, ...result.data };
}

export async function requestErasureImpl(
  deps: MembersDeps,
  email: string,
  actorEmail: string,
  input: { confirm?: boolean | undefined; requestReference?: string | undefined },
) {
  if (!input.requestReference?.trim()) throw new BadRequestException('Une référence de demande précise est requise.');
  if (!input.confirm) {
    return {
      success: true,
      dryRun: true,
      message: 'Confirmez la demande après contrôle des obligations de conservation.',
      retainedFields: ['email', 'identifiants techniques', 'données financières et de cotisation liées'],
    };
  }
  const result = await deps.storageService.instance.anonymizeMember(email);
  if (!result.success) {
    const error = storageErr(result);
    if (error.name === 'NotFoundError') throw new NotFoundException('Membre introuvable');
    throw new BadRequestException({ code: 'MEMBER_ERASURE_FAILED' });
  }
  await deps.auditService?.record({
    actorEmail,
    action: 'members.erasure',
    entityType: 'member',
    entityId: email,
    metadata: { requestReference: input.requestReference, ...result.data, legalValidation: false },
  });
  return { success: true, anonymized: true, retention: result.data, legalValidation: false };
}

export async function getMemberByEmailImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.getMemberByEmail(email);
  if (!result.success) throw new NotFoundException(storageErr(result).message);
  if (!result.data) throw new NotFoundException('Membre non trouvé');
  return { success: true, data: result.data };
}

export async function getMemberActivitiesImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.getMemberActivities(email);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function getMemberDetailsImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.getMemberDetails(email);
  if (!result.success) throw new NotFoundException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function updateMemberImpl(deps: MembersDeps, email: string, data: unknown, userEmail: string) {
  try {
    const validatedData = updateMemberSchema.parse(data);
    const updateData = validatedData.prospectionStatus === 'Signé'
      ? { ...validatedData, status: 'active' as const, prospectionStatus: null }
      : validatedData;

    const currentMemberResult = await deps.storageService.instance.getMemberByEmail(email);
    const currentMember = currentMemberResult.success ? currentMemberResult.data : null;

    const result = await deps.storageService.instance.updateMember(email, updateData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);

    if (currentMember && result.data && updateData.status && updateData.status !== currentMember.status) {
      const oldStatus = currentMember.status;
      const newStatus = updateData.status;
      await deps.storageService.instance
        .createTrackingMetric({
          entityType: 'member',
          entityId: result.data.id,
          entityEmail: result.data.email,
          metricType: 'status_change',
          metricValue: newStatus === 'active' ? 1 : 0,
          description: `Statut changé de "${oldStatus}" à "${newStatus}"`,
          recordedBy: userEmail,
        })
        .catch((err: unknown) => {
          logger.error('Failed to create tracking metric for member status change', { error: err });
        });
      if (oldStatus === 'proposed' && newStatus === 'active') {
        await deps.storageService.instance
          .createTrackingMetric({
            entityType: 'member',
            entityId: result.data.id,
            entityEmail: result.data.email,
            metricType: 'conversion',
            metricValue: 1,
            description: `Conversion de membre proposé en membre actif`,
            recordedBy: userEmail,
          })
          .catch((err: unknown) => {
            logger.error('Failed to create tracking metric for member conversion', { error: err });
          });
      }
    }
    return { success: true, data: result.data };
  } catch (error) {
    return handleMembersZodError(error);
  }
}

export async function deleteMemberImpl(deps: MembersDeps, email: string) {
  const result = await deps.storageService.instance.deleteMember(email);
  if (!result.success) {
    const err = storageErr(result);
    if (err.name === 'NotFoundError') throw new NotFoundException(err.message);
    throw new BadRequestException(err.message);
  }
}

export async function getMemberSubscriptionsImpl(deps: MembersDeps, email: string) {
  const subscriptions = await deps.storageService.instance.getSubscriptionsByMember(email);
  return { success: true, data: subscriptions };
}

export async function createMemberSubscriptionImpl(deps: MembersDeps, email: string, data: unknown) {
  try {
    const validatedData = insertMemberSubscriptionSchema.parse({
      ...asPlainRecord(data),
      memberEmail: email,
    });
    const subscription = await deps.storageService.instance.createSubscription(validatedData);
    return { success: true, data: subscription };
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      throw new BadRequestException('Données invalides');
    }
    throw error;
  }
}
