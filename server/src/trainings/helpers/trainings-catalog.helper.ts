import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../../db';
import {
  FEDERATION_STATUS,
  FEDERATION_VISIBILITY,
  TRAINING_INTEREST_STATUS,
  TRAINING_PROGRAM_STATUS,
  TRAINING_SESSION_STATUS,
  insertTrainingProgramSchema,
  insertTrainingSessionSchema,
  submitTrainingInterestSchema,
  trainingInterests,
  trainingPrograms,
  trainingSessions,
  updateTrainingInterestStatusSchema,
  updateTrainingProgramSchema,
  updateTrainingSessionSchema,
} from '../../../../shared/schema';
import {
  type ListInterestFilters,
  type ListTrainingFilters,
  type TrainingInterest,
  type TrainingProgramDetails,
  type TrainingRuntimeDeps,
  asPlainRecord,
  attachProgramDetails,
  csvEscape,
  emitTrainingAutomation,
  ensureProgram,
  isUniqueViolation,
  recordTrainingAudit,
  requireTrainingRow,
  slugifyTraining,
  zodToBadRequest,
} from './trainings-schemas';

export async function listProgramsImpl(filters: ListTrainingFilters = {}): Promise<TrainingProgramDetails[]> {
  const conditions = [];
  if (filters.status) {
    conditions.push(eq(trainingPrograms.status, filters.status));
  } else if (!filters.includeArchived) {
    conditions.push(sql`${trainingPrograms.status} != ${TRAINING_PROGRAM_STATUS.ARCHIVED}`);
  }
  if (filters.search) {
    const like = `%${filters.search}%`;
    const searchCond = or(
      ilike(trainingPrograms.title, like),
      ilike(trainingPrograms.category, like),
      ilike(trainingPrograms.audience, like),
    );
    if (searchCond) conditions.push(searchCond);
  }
  const programs = await db
    .select()
    .from(trainingPrograms)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(trainingPrograms.updatedAt));
  return attachProgramDetails(programs);
}

export async function listPublicProgramsImpl(): Promise<TrainingProgramDetails[]> {
  const now = new Date();
  const programs = await db
    .selectDistinct({ program: trainingPrograms })
    .from(trainingPrograms)
    .innerJoin(trainingSessions, eq(trainingSessions.trainingId, trainingPrograms.id))
    .where(and(
      eq(trainingPrograms.status, TRAINING_PROGRAM_STATUS.PUBLISHED),
      eq(trainingSessions.status, TRAINING_SESSION_STATUS.SCHEDULED),
      sql`${trainingSessions.startsAt} >= ${now}`,
    ))
    .orderBy(asc(trainingPrograms.title));
  return attachProgramDetails(programs.map(row => row.program), true);
}

export async function getProgramImpl(id: string): Promise<TrainingProgramDetails> {
  const [program] = await db.select().from(trainingPrograms).where(eq(trainingPrograms.id, id)).limit(1);
  if (!program) throw new NotFoundException('Formation introuvable');
  const [details] = await attachProgramDetails([program]);
  if (!details) throw new NotFoundException('Formation introuvable');
  return details;
}

export async function createProgramImpl(deps: TrainingRuntimeDeps, payload: unknown, actor?: string) {
  try {
    const parsed = insertTrainingProgramSchema.parse(payload);
    const slug = parsed.slug || slugifyTraining(parsed.title);
    const created = requireTrainingRow(
      await db.insert(trainingPrograms).values({
        ...parsed,
        slug,
        createdBy: actor ?? null,
        updatedBy: actor ?? null,
        originOrganizationId: parsed.originOrganizationId ?? parsed.organizationId ?? null,
        federationStatus: parsed.federationStatus ?? FEDERATION_STATUS.LOCAL_ONLY,
        federationVisibility: parsed.federationVisibility ?? FEDERATION_VISIBILITY.LOCAL,
      }).returning(),
    );
    await recordTrainingAudit(deps, 'training.created', actor, 'training_program', created.id, { title: created.title, status: created.status });
    await emitTrainingAutomation(deps, 'training.created', { id: created.id, title: created.title, status: created.status });
    return getProgramImpl(created.id);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictException('Une formation avec ce slug existe déjà');
    throw zodToBadRequest(error);
  }
}

export async function updateProgramImpl(deps: TrainingRuntimeDeps, id: string, payload: unknown, actor?: string) {
  const existing = await ensureProgram(id);
  try {
    const parsed = updateTrainingProgramSchema.parse(payload);
    const update = {
      ...parsed,
      updatedBy: actor ?? null,
      version: existing.version + 1,
      updatedAt: new Date(),
      ...(parsed.title && !parsed.slug ? { slug: existing.slug } : {}),
    };
    const updated = requireTrainingRow(
      await db.update(trainingPrograms).set(update).where(eq(trainingPrograms.id, id)).returning(),
      'Formation introuvable',
    );
    await recordTrainingAudit(deps, 'training.updated', actor, 'training_program', id, { title: updated.title, status: updated.status });
    return getProgramImpl(id);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictException('Une formation avec ce slug existe déjà');
    throw zodToBadRequest(error);
  }
}

export async function publishProgramImpl(deps: TrainingRuntimeDeps, id: string, actor?: string) {
  await ensureProgram(id);
  const updated = requireTrainingRow(
    await db.update(trainingPrograms).set({
      status: TRAINING_PROGRAM_STATUS.PUBLISHED,
      updatedBy: actor ?? null,
      updatedAt: new Date(),
      version: sql<number>`${trainingPrograms.version} + 1`,
    }).where(eq(trainingPrograms.id, id)).returning(),
    'Formation introuvable',
  );
  await recordTrainingAudit(deps, 'training.published', actor, 'training_program', id, { title: updated.title });
  return getProgramImpl(id);
}

export async function archiveProgramImpl(deps: TrainingRuntimeDeps, id: string, actor?: string) {
  await ensureProgram(id);
  const updated = requireTrainingRow(
    await db.update(trainingPrograms).set({
      status: TRAINING_PROGRAM_STATUS.ARCHIVED,
      updatedBy: actor ?? null,
      updatedAt: new Date(),
      version: sql<number>`${trainingPrograms.version} + 1`,
    }).where(eq(trainingPrograms.id, id)).returning(),
    'Formation introuvable',
  );
  await recordTrainingAudit(deps, 'training.archived', actor, 'training_program', id, { title: updated.title });
  return getProgramImpl(id);
}

export async function createSessionImpl(deps: TrainingRuntimeDeps, trainingId: string, payload: unknown, actor?: string) {
  await ensureProgram(trainingId);
  try {
    const parsed = insertTrainingSessionSchema.parse({ ...asPlainRecord(payload), trainingId });
    if (parsed.endsAt && new Date(parsed.endsAt) <= new Date(parsed.startsAt)) {
      throw new BadRequestException('La date de fin doit être après la date de début');
    }
    const created = requireTrainingRow(
      await db.insert(trainingSessions).values({
        ...parsed,
        startsAt: new Date(parsed.startsAt),
        endsAt: parsed.endsAt ? new Date(parsed.endsAt) : null,
      }).returning(),
    );
    await db.update(trainingPrograms).set({
      updatedAt: new Date(),
      version: sql<number>`${trainingPrograms.version} + 1`,
    }).where(eq(trainingPrograms.id, trainingId));
    await recordTrainingAudit(deps, 'training.session.created', actor, 'training_session', created.id, { trainingId, startsAt: created.startsAt });
    await emitTrainingAutomation(deps, 'training.session.created', {
      id: created.id,
      trainingId,
      startsAt: created.startsAt?.toISOString(),
    });
    return created;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    if (isUniqueViolation(error)) throw new ConflictException('Cette date existe déjà pour cette formation');
    throw zodToBadRequest(error);
  }
}

export async function updateSessionImpl(deps: TrainingRuntimeDeps, sessionId: string, payload: unknown, actor?: string) {
  const [existing] = await db.select().from(trainingSessions).where(eq(trainingSessions.id, sessionId)).limit(1);
  if (!existing) throw new NotFoundException('Date de formation introuvable');
  try {
    const parsed = updateTrainingSessionSchema.parse(payload);
    const startsAt = parsed.startsAt ? new Date(parsed.startsAt) : existing.startsAt;
    const endsAt = parsed.endsAt ? new Date(parsed.endsAt) : parsed.endsAt === null ? null : existing.endsAt;
    if (endsAt && endsAt <= startsAt) {
      throw new BadRequestException('La date de fin doit être après la date de début');
    }
    const updated = requireTrainingRow(
      await db.update(trainingSessions).set({
        ...parsed,
        startsAt,
        endsAt,
        updatedAt: new Date(),
      }).where(eq(trainingSessions.id, sessionId)).returning(),
      'Date de formation introuvable',
    );
    await db.update(trainingPrograms).set({
      updatedAt: new Date(),
      version: sql<number>`${trainingPrograms.version} + 1`,
    }).where(eq(trainingPrograms.id, existing.trainingId));
    await recordTrainingAudit(deps, 'training.session.updated', actor, 'training_session', sessionId, {
      trainingId: existing.trainingId,
      status: updated.status,
    });
    return updated;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw zodToBadRequest(error);
  }
}

export async function submitInterestImpl(deps: TrainingRuntimeDeps, payload: unknown) {
  try {
    const parsed = submitTrainingInterestSchema.parse(payload);
    const program = await ensureProgram(parsed.trainingId);
    if (program.status !== TRAINING_PROGRAM_STATUS.PUBLISHED) {
      throw new BadRequestException('Cette formation n’est pas ouverte aux manifestations d’intérêt');
    }

    const sessionIds = parsed.interestWithoutSession ? [null] : parsed.sessionIds;
    const created: TrainingInterest[] = [];
    const skipped: Array<{ sessionId: string | null; reason: string }> = [];

    for (const sessionId of sessionIds) {
      if (sessionId) {
        const [session] = await db.select().from(trainingSessions).where(and(
          eq(trainingSessions.id, sessionId),
          eq(trainingSessions.trainingId, parsed.trainingId),
          eq(trainingSessions.status, TRAINING_SESSION_STATUS.SCHEDULED),
        )).limit(1);
        if (!session) {
          skipped.push({ sessionId, reason: 'session_unavailable' });
          continue;
        }
      }

      const duplicateConditions = [
        eq(trainingInterests.trainingId, parsed.trainingId),
        eq(trainingInterests.respondentEmail, parsed.respondentEmail),
        parsed.sourceOrganizationId
          ? eq(trainingInterests.sourceOrganizationId, parsed.sourceOrganizationId)
          : isNull(trainingInterests.sourceOrganizationId),
        sessionId ? eq(trainingInterests.sessionId, sessionId) : isNull(trainingInterests.sessionId),
      ];
      const [duplicate] = await db.select().from(trainingInterests).where(and(...duplicateConditions)).limit(1);
      if (duplicate) {
        skipped.push({ sessionId, reason: 'duplicate' });
        continue;
      }

      try {
        const interest = requireTrainingRow(
          await db.insert(trainingInterests).values({
            trainingId: parsed.trainingId,
            sessionId,
            respondentName: parsed.respondentName,
            respondentEmail: parsed.respondentEmail,
            company: parsed.company ?? null,
            phone: parsed.phone ?? null,
            memberEmail: parsed.memberEmail ?? null,
            sourceOrganizationId: parsed.sourceOrganizationId ?? null,
            consentAccepted: parsed.consentAccepted,
            message: parsed.message ?? null,
            status: TRAINING_INTEREST_STATUS.NEW,
          }).returning(),
        );
        created.push(interest);
        await emitTrainingAutomation(deps, 'training.interest.created', {
          id: interest.id,
          trainingId: interest.trainingId,
          sessionId: interest.sessionId,
          respondentEmail: interest.respondentEmail,
          sourceOrganizationId: interest.sourceOrganizationId,
        });
      } catch (error) {
        if (isUniqueViolation(error)) skipped.push({ sessionId, reason: 'duplicate' });
        else throw error;
      }
    }

    if (created.length === 0 && skipped.every(item => item.reason === 'duplicate')) {
      return { created: [], skipped, duplicate: true };
    }
    await recordTrainingAudit(deps, 'training.interest.created', 'public', 'training_program', parsed.trainingId, {
      createdCount: created.length,
      skippedCount: skipped.length,
      sessions: sessionIds,
    });
    return { created, skipped, duplicate: false };
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw zodToBadRequest(error);
  }
}

export async function listInterestsImpl(filters: ListInterestFilters = {}) {
  const limit = Math.min(Math.max(filters.limit || 200, 1), 1000);
  const conditions = [];
  if (filters.trainingId) conditions.push(eq(trainingInterests.trainingId, filters.trainingId));
  if (filters.sessionId) conditions.push(eq(trainingInterests.sessionId, filters.sessionId));
  if (filters.status) conditions.push(eq(trainingInterests.status, filters.status));
  if (filters.sourceOrganizationId) conditions.push(eq(trainingInterests.sourceOrganizationId, filters.sourceOrganizationId));

  const rows = await db
    .select({ interest: trainingInterests, program: trainingPrograms, session: trainingSessions })
    .from(trainingInterests)
    .innerJoin(trainingPrograms, eq(trainingPrograms.id, trainingInterests.trainingId))
    .leftJoin(trainingSessions, eq(trainingSessions.id, trainingInterests.sessionId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(trainingInterests.createdAt))
    .limit(limit);
  return rows.map(row => ({ ...row.interest, training: row.program, session: row.session }));
}

export async function updateInterestStatusImpl(deps: TrainingRuntimeDeps, id: string, payload: unknown, actor?: string) {
  try {
    const parsed = updateTrainingInterestStatusSchema.parse(payload);
    const updated = requireTrainingRow(
      await db.update(trainingInterests)
        .set({ status: parsed.status, updatedAt: new Date() })
        .where(eq(trainingInterests.id, id))
        .returning(),
      'Manifestation d’intérêt introuvable',
    );
    await recordTrainingAudit(deps, 'training.interest.status_changed', actor, 'training_interest', id, { status: parsed.status });
    await emitTrainingAutomation(deps, 'training.interest.status_changed', {
      id,
      trainingId: updated.trainingId,
      status: parsed.status,
    });
    return updated;
  } catch (error) {
    if (error instanceof NotFoundException) throw error;
    throw zodToBadRequest(error);
  }
}

export async function exportInterestsCsvImpl(deps: TrainingRuntimeDeps, filters: ListInterestFilters = {}, actor?: string) {
  const rows = await listInterestsImpl({ ...filters, limit: filters.limit || 1000 });
  const header = [
    'interest_id', 'created_at', 'status', 'training_title', 'session_starts_at',
    'session_city', 'respondent_name', 'respondent_email', 'company', 'phone',
    'member_email', 'source_organization_id', 'consent_accepted', 'message',
  ];
  const lines = [header.join(';')];
  for (const row of rows) {
    lines.push([
      row.id, row.createdAt, row.status, row.training?.title,
      row.session?.startsAt, row.session?.city, row.respondentName,
      row.respondentEmail, row.company, row.phone, row.memberEmail,
      row.sourceOrganizationId, row.consentAccepted, row.message,
    ].map(csvEscape).join(';'));
  }
  await recordTrainingAudit(deps, 'training.interests.exported', actor, 'training_interest', 'export', {
    count: rows.length,
    filters,
  });
  return lines.join('\n') + '\n';
}
