import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { db } from '../../../db';
import { FederationService } from '../../federation/federation.service';
import { validateFederationTargetConnectionUrl } from '../../federation/federation.utils';
import {
  FEDERATION_STATUS,
  FEDERATION_VISIBILITY,
  SYNDICATION_DIRECTION,
  TRAINING_PROGRAM_STATUS,
  TRAINING_SYNC_DIRECTION,
  TRAINING_SYNC_STATUS,
  insertTrainingSyncRunSchema,
  trainingInterests,
  trainingPrograms,
  trainingSessions,
  trainingSyncRuns,
} from '../../../../shared/schema';
import { getProgramImpl } from './trainings-catalog.helper';
import {
  type TrainingRuntimeDeps,
  asPlainRecord,
  ensureProgram,
  ensureUniqueTrainingSlug,
  federatedTrainingCatalogPayloadSchema,
  federatedTrainingInterestPayloadSchema,
  getTrainingOrganizationOrThrow,
  organizationPayload,
  readStringField,
  recordTrainingAudit,
  requireTrainingRow,
  zodToBadRequest,
} from './trainings-schemas';

export async function listSyncRunsImpl(limit = 50) {
  return db.select().from(trainingSyncRuns).orderBy(desc(trainingSyncRuns.startedAt)).limit(Math.min(Math.max(limit, 1), 200));
}

export async function recordLocalSyncRunImpl(deps: TrainingRuntimeDeps, payload: unknown, actor?: string) {
  try {
    const parsed = insertTrainingSyncRunSchema.parse({
      direction: TRAINING_SYNC_DIRECTION.DOWNSTREAM_CATALOG,
      status: TRAINING_SYNC_STATUS.SUCCESS,
      metadata: { mode: 'local_foundation', note: 'Explicit federation primitives ready; no remote relation executed from this endpoint.' },
      ...asPlainRecord(payload),
    });
    const run = requireTrainingRow(
      await db.insert(trainingSyncRuns).values({ ...parsed, finishedAt: new Date() }).returning(),
    );
    await recordTrainingAudit(deps, 'training.sync.run_recorded', actor, 'training_sync_run', run.id, {
      direction: run.direction,
      status: run.status,
    });
    return run;
  } catch (error) {
    throw zodToBadRequest(error);
  }
}

export async function prepareCatalogSyncImpl(
  federationService: FederationService,
  trainingId: string,
  body: unknown,
) {
  const input = asPlainRecord(body);
  const targetOrganizationId = readStringField(input, 'targetOrganizationId');
  const sourceOrganizationId = readStringField(input, 'sourceOrganizationId');
  if (!targetOrganizationId) throw new BadRequestException('targetOrganizationId est requis');

  const program = await ensureProgram(trainingId);
  const sourceOrgId = sourceOrganizationId ?? program.organizationId ?? program.originOrganizationId;
  if (!sourceOrgId) throw new BadRequestException('sourceOrganizationId est requis pour synchroniser une formation');
  const sourceOrganization = await getTrainingOrganizationOrThrow(sourceOrgId);
  const transport = await federationService.getOutboundFederationTransport({
    sourceOrganizationId: sourceOrgId,
    targetOrganizationId,
    direction: SYNDICATION_DIRECTION.DOWNWARD,
  });
  const details = await getProgramImpl(trainingId);
  const sourceInstanceUrl = sourceOrganization.instanceUrl || process.env['PUBLIC_APP_URL'] || process.env['APP_URL'];
  if (!sourceInstanceUrl) throw new BadRequestException('URL de l’instance source indisponible');

  const payload = {
    protocolVersion: 1,
    direction: SYNDICATION_DIRECTION.DOWNWARD,
    sourceInstanceUrl,
    sentAt: new Date().toISOString(),
    sourceOrganization: organizationPayload(sourceOrganization),
    targetOrganization: organizationPayload(transport.targetOrganization),
    training: {
      id: details.id,
      slug: details.slug,
      title: details.title,
      description: details.description,
      category: details.category,
      audience: details.audience,
      objectives: details.objectives ?? [],
      status: details.status,
      version: details.version,
      sessions: details.sessions.map(session => ({
        id: session.id,
        startsAt: session.startsAt instanceof Date ? session.startsAt.toISOString() : new Date(session.startsAt).toISOString(),
        endsAt: session.endsAt ? (session.endsAt instanceof Date ? session.endsAt.toISOString() : new Date(session.endsAt).toISOString()) : null,
        locationName: session.locationName,
        locationAddress: session.locationAddress,
        city: session.city,
        capacity: session.capacity,
        status: session.status,
      })),
    },
  };

  const targetInstanceUrl = await validateFederationTargetConnectionUrl(transport.targetInstanceUrl);
  if (!targetInstanceUrl) throw new BadRequestException('URL d’instance cible invalide');
  const endpoint = `${targetInstanceUrl}/api/federation/trainings/catalog/ingest`;
  const run = requireTrainingRow(
    await db.insert(trainingSyncRuns).values({
      direction: TRAINING_SYNC_DIRECTION.DOWNSTREAM_CATALOG,
      status: TRAINING_SYNC_STATUS.RUNNING,
      sourceOrganizationId: sourceOrgId,
      targetOrganizationId,
      relationId: transport.relation.id,
      metadata: { endpoint, trainingId },
    }).returning(),
  );
  return { endpoint, token: transport.token, payload, runId: run.id, targetOrganizationId };
}

export async function completeCatalogSyncImpl(
  deps: TrainingRuntimeDeps,
  ctx: { runId: string; endpoint: string; trainingId: string; targetOrganizationId: string },
  responseStatus: number,
  actor?: string,
) {
  const updatedRun = requireTrainingRow(
    await db.update(trainingSyncRuns).set({
      status: TRAINING_SYNC_STATUS.SUCCESS,
      pushedCount: 1,
      finishedAt: new Date(),
      metadata: { endpoint: ctx.endpoint, trainingId: ctx.trainingId, responseStatus },
    }).where(eq(trainingSyncRuns.id, ctx.runId)).returning(),
  );
  await recordTrainingAudit(deps, 'training.sync.catalog_downward', actor, 'training_sync_run', updatedRun.id, {
    trainingId: ctx.trainingId,
    targetOrganizationId: ctx.targetOrganizationId,
  });
  return updatedRun;
}

export async function failCatalogSyncImpl(
  ctx: { runId: string; endpoint: string; trainingId: string },
  error: unknown,
) {
  const message = error instanceof Error ? error.message : String(error);
  return requireTrainingRow(
    await db.update(trainingSyncRuns).set({
      status: TRAINING_SYNC_STATUS.FAILED,
      errorCount: 1,
      error: message.slice(0, 2000),
      finishedAt: new Date(),
      metadata: { endpoint: ctx.endpoint, trainingId: ctx.trainingId },
    }).where(eq(trainingSyncRuns.id, ctx.runId)).returning(),
  );
}

export async function ingestFederatedCatalogImpl(
  deps: TrainingRuntimeDeps,
  federationService: FederationService,
  data: unknown,
  token?: string,
) {
  try {
    if (!token?.trim()) throw new UnauthorizedException('Token de fédération manquant');
    const payload = federatedTrainingCatalogPayloadSchema.parse(data);
    const context = await federationService.verifyFederationIngestContext({
      token,
      sourceOrganizationSlug: payload.sourceOrganization.slug,
      targetOrganizationSlug: payload.targetOrganization.slug,
      direction: payload.direction,
      sourceInstanceUrl: payload.sourceInstanceUrl,
    });
    const [existing] = await db.select().from(trainingPrograms).where(and(
      eq(trainingPrograms.sourceInstanceUrl, context.sourceInstanceUrl),
      eq(trainingPrograms.sourceTrainingId, payload.training.id),
    )).limit(1);
    const slug = existing?.slug ?? await ensureUniqueTrainingSlug(payload.training.slug);
    const programValues = {
      organizationId: context.targetOrganization.id,
      originOrganizationId: context.sourceOrganization.id,
      sourceInstanceUrl: context.sourceInstanceUrl,
      sourceTrainingId: payload.training.id,
      slug,
      title: payload.training.title,
      description: payload.training.description ?? null,
      category: payload.training.category ?? null,
      audience: payload.training.audience ?? null,
      objectives: payload.training.objectives ?? [],
      status: payload.training.status === TRAINING_PROGRAM_STATUS.PUBLISHED ? TRAINING_PROGRAM_STATUS.PUBLISHED : TRAINING_PROGRAM_STATUS.DRAFT,
      federationVisibility: FEDERATION_VISIBILITY.SELECTED_ORGANIZATIONS,
      federationStatus: FEDERATION_STATUS.IMPORTED,
      version: payload.training.version,
      isFederatedCopy: true,
      canonicalTrainingId: payload.training.id,
      updatedAt: new Date(),
    };
    const program = requireTrainingRow(
      existing
        ? await db.update(trainingPrograms).set(programValues).where(eq(trainingPrograms.id, existing.id)).returning()
        : await db.insert(trainingPrograms).values(programValues).returning(),
    );

    for (const session of payload.training.sessions) {
      const [existingSession] = await db.select().from(trainingSessions).where(and(
        eq(trainingSessions.trainingId, program.id),
        eq(trainingSessions.sourceSessionId, session.id),
      )).limit(1);
      const sessionValues = {
        trainingId: program.id,
        sourceSessionId: session.id,
        startsAt: new Date(session.startsAt),
        endsAt: session.endsAt ? new Date(session.endsAt) : null,
        locationName: session.locationName ?? null,
        locationAddress: session.locationAddress ?? null,
        city: session.city ?? null,
        capacity: session.capacity ?? null,
        status: session.status,
        updatedAt: new Date(),
      };
      if (existingSession) {
        await db.update(trainingSessions).set(sessionValues).where(eq(trainingSessions.id, existingSession.id));
      } else {
        await db.insert(trainingSessions).values(sessionValues);
      }
    }

    const run = requireTrainingRow(
      await db.insert(trainingSyncRuns).values({
        direction: TRAINING_SYNC_DIRECTION.DOWNSTREAM_CATALOG,
        status: TRAINING_SYNC_STATUS.SUCCESS,
        sourceOrganizationId: context.sourceOrganization.id,
        targetOrganizationId: context.targetOrganization.id,
        relationId: context.relation.id,
        pulledCount: 1,
        metadata: { sourceTrainingId: payload.training.id },
        finishedAt: new Date(),
      }).returning(),
    );
    await recordTrainingAudit(deps, 'training.sync.catalog_ingested', 'federation', 'training_program', program.id, {
      runId: run.id,
      sourceTrainingId: payload.training.id,
    });
    return { success: true, data: { trainingId: program.id, created: !existing, runId: run.id } };
  } catch (error) {
    throw zodToBadRequest(error);
  }
}

export async function prepareInterestSyncImpl(
  federationService: FederationService,
  interestId: string,
  body: unknown,
) {
  const input = asPlainRecord(body);
  const targetOrganizationId = readStringField(input, 'targetOrganizationId');
  const sourceOrganizationId = readStringField(input, 'sourceOrganizationId');
  if (!targetOrganizationId) throw new BadRequestException('targetOrganizationId est requis');

  const [row] = await db.select({ interest: trainingInterests, program: trainingPrograms, session: trainingSessions })
    .from(trainingInterests)
    .innerJoin(trainingPrograms, eq(trainingPrograms.id, trainingInterests.trainingId))
    .leftJoin(trainingSessions, eq(trainingSessions.id, trainingInterests.sessionId))
    .where(eq(trainingInterests.id, interestId))
    .limit(1);
  if (!row) throw new NotFoundException('Manifestation d’intérêt introuvable');
  if (!row.interest.consentAccepted) throw new BadRequestException('Consentement requis pour remonter l’intérêt à la région');
  const sourceOrgId = sourceOrganizationId ?? row.interest.sourceOrganizationId ?? row.program.organizationId;
  if (!sourceOrgId) throw new BadRequestException('sourceOrganizationId est requis pour synchroniser cet intérêt');
  const sourceOrganization = await getTrainingOrganizationOrThrow(sourceOrgId);
  const transport = await federationService.getOutboundFederationTransport({
    sourceOrganizationId: sourceOrgId,
    targetOrganizationId,
    direction: SYNDICATION_DIRECTION.UPWARD,
  });
  const sourceInstanceUrl = sourceOrganization.instanceUrl || process.env['PUBLIC_APP_URL'] || process.env['APP_URL'];
  if (!sourceInstanceUrl) throw new BadRequestException('URL de l’instance source indisponible');
  const canonicalTrainingId = row.program.sourceTrainingId ?? row.program.id;
  const payload = {
    protocolVersion: 1,
    direction: SYNDICATION_DIRECTION.UPWARD,
    sourceInstanceUrl,
    sentAt: new Date().toISOString(),
    sourceOrganization: organizationPayload(sourceOrganization),
    targetOrganization: organizationPayload(transport.targetOrganization),
    canonicalTrainingId,
    canonicalTrainingSourceInstanceUrl: row.program.sourceInstanceUrl,
    interest: {
      id: row.interest.id,
      sessionSourceId: row.session?.sourceSessionId ?? row.session?.id ?? null,
      respondentName: row.interest.respondentName,
      respondentEmail: row.interest.respondentEmail,
      company: row.interest.company,
      phone: row.interest.phone,
      memberEmail: row.interest.memberEmail,
      consentAccepted: row.interest.consentAccepted,
      message: row.interest.message,
      status: row.interest.status,
      createdAt: (row.interest.createdAt instanceof Date ? row.interest.createdAt : new Date(row.interest.createdAt)).toISOString(),
    },
  };
  const targetInstanceUrl = await validateFederationTargetConnectionUrl(transport.targetInstanceUrl);
  if (!targetInstanceUrl) throw new BadRequestException('URL d’instance cible invalide');
  const endpoint = `${targetInstanceUrl}/api/federation/trainings/interests/ingest`;
  const run = requireTrainingRow(
    await db.insert(trainingSyncRuns).values({
      direction: TRAINING_SYNC_DIRECTION.UPSTREAM_INTERESTS,
      status: TRAINING_SYNC_STATUS.RUNNING,
      sourceOrganizationId: sourceOrgId,
      targetOrganizationId,
      relationId: transport.relation.id,
      metadata: { endpoint, interestId, canonicalTrainingId },
    }).returning(),
  );
  return { endpoint, token: transport.token, payload, runId: run.id, canonicalTrainingId, targetOrganizationId };
}

export async function completeInterestSyncImpl(
  deps: TrainingRuntimeDeps,
  ctx: { runId: string; endpoint: string; interestId: string; canonicalTrainingId: string; targetOrganizationId: string },
  responseStatus: number,
  actor?: string,
) {
  await db.update(trainingInterests).set({ syncedToRegionAt: new Date(), updatedAt: new Date() }).where(eq(trainingInterests.id, ctx.interestId));
  const updatedRun = requireTrainingRow(
    await db.update(trainingSyncRuns).set({
      status: TRAINING_SYNC_STATUS.SUCCESS,
      pushedCount: 1,
      finishedAt: new Date(),
      metadata: { endpoint: ctx.endpoint, interestId: ctx.interestId, canonicalTrainingId: ctx.canonicalTrainingId, responseStatus },
    }).where(eq(trainingSyncRuns.id, ctx.runId)).returning(),
  );
  await recordTrainingAudit(deps, 'training.sync.interest_upward', actor, 'training_sync_run', updatedRun.id, {
    interestId: ctx.interestId,
    targetOrganizationId: ctx.targetOrganizationId,
  });
  return updatedRun;
}

export async function failInterestSyncImpl(
  ctx: { runId: string; endpoint: string; interestId: string; canonicalTrainingId: string },
  error: unknown,
) {
  const message = error instanceof Error ? error.message : String(error);
  return requireTrainingRow(
    await db.update(trainingSyncRuns).set({
      status: TRAINING_SYNC_STATUS.FAILED,
      errorCount: 1,
      error: message.slice(0, 2000),
      finishedAt: new Date(),
      metadata: { endpoint: ctx.endpoint, interestId: ctx.interestId, canonicalTrainingId: ctx.canonicalTrainingId },
    }).where(eq(trainingSyncRuns.id, ctx.runId)).returning(),
  );
}

export async function ingestFederatedInterestImpl(
  deps: TrainingRuntimeDeps,
  federationService: FederationService,
  data: unknown,
  token?: string,
) {
  try {
    if (!token?.trim()) throw new UnauthorizedException('Token de fédération manquant');
    const payload = federatedTrainingInterestPayloadSchema.parse(data);
    const context = await federationService.verifyFederationIngestContext({
      token,
      sourceOrganizationSlug: payload.sourceOrganization.slug,
      targetOrganizationSlug: payload.targetOrganization.slug,
      direction: payload.direction,
      sourceInstanceUrl: payload.sourceInstanceUrl,
    });
    const [training] = await db.select().from(trainingPrograms).where(or(
      eq(trainingPrograms.id, payload.canonicalTrainingId),
      and(
        eq(trainingPrograms.sourceTrainingId, payload.canonicalTrainingId),
        payload.canonicalTrainingSourceInstanceUrl
          ? eq(trainingPrograms.sourceInstanceUrl, payload.canonicalTrainingSourceInstanceUrl)
          : isNull(trainingPrograms.sourceInstanceUrl),
      ),
    )).limit(1);
    if (!training) throw new NotFoundException('Formation canonique introuvable pour cette remontée');

    let session: typeof trainingSessions.$inferSelect | undefined;
    if (payload.interest.sessionSourceId) {
      const sessionCond = or(
        eq(trainingSessions.sourceSessionId, payload.interest.sessionSourceId),
        eq(trainingSessions.id, payload.interest.sessionSourceId),
      );
      const foundSessions = sessionCond
        ? await db.select().from(trainingSessions).where(and(eq(trainingSessions.trainingId, training.id), sessionCond)).limit(1)
        : [];
      session = foundSessions[0];
    }

    const [existing] = await db.select().from(trainingInterests).where(and(
      eq(trainingInterests.sourceInstanceUrl, context.sourceInstanceUrl),
      eq(trainingInterests.sourceInterestId, payload.interest.id),
    )).limit(1);
    const values = {
      trainingId: training.id,
      sessionId: session?.id ?? null,
      respondentName: payload.interest.respondentName,
      respondentEmail: payload.interest.respondentEmail,
      company: payload.interest.company ?? null,
      phone: payload.interest.phone ?? null,
      memberEmail: payload.interest.memberEmail ?? null,
      sourceOrganizationId: context.sourceOrganization.id,
      sourceInstanceUrl: context.sourceInstanceUrl,
      sourceInterestId: payload.interest.id,
      consentAccepted: true,
      message: payload.interest.message ?? null,
      status: payload.interest.status,
      updatedAt: new Date(),
    };
    const interest = requireTrainingRow(
      existing
        ? await db.update(trainingInterests).set(values).where(eq(trainingInterests.id, existing.id)).returning()
        : await db.insert(trainingInterests).values(values).returning(),
    );
    const run = requireTrainingRow(
      await db.insert(trainingSyncRuns).values({
        direction: TRAINING_SYNC_DIRECTION.UPSTREAM_INTERESTS,
        status: TRAINING_SYNC_STATUS.SUCCESS,
        sourceOrganizationId: context.sourceOrganization.id,
        targetOrganizationId: context.targetOrganization.id,
        relationId: context.relation.id,
        pulledCount: 1,
        metadata: { sourceInterestId: payload.interest.id, canonicalTrainingId: payload.canonicalTrainingId },
        finishedAt: new Date(),
      }).returning(),
    );
    await recordTrainingAudit(deps, 'training.sync.interest_ingested', 'federation', 'training_interest', interest.id, {
      runId: run.id,
      sourceInterestId: payload.interest.id,
    });
    return { success: true, data: { interestId: interest.id, created: !existing, runId: run.id } };
  } catch (error) {
    throw zodToBadRequest(error);
  }
}
