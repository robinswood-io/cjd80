import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '../../../db';
import { hasErrorCode } from '../../common/utils/error-utils';
import {
  FEDERATION_STATUS,
  FEDERATION_SYNC_STATUS,
  FEDERATION_VISIBILITY,
  SURVEY_FORM_STATUS,
  SYNDICATION_DIRECTION,
  SYNDICATION_STATUS,
  insertSurveyFormSyndicationSchema,
  organizationRelations,
  organizations,
  surveyFormResponseSummaries,
  surveyFormSyndications,
  surveyForms,
  surveyQuestions,
  updateSurveyFormSyndicationSchema,
} from '../../../../shared/schema';
import {
  getCurrentFederationInstanceUrl,
  isRemoteFederationInstance,
  normalizeFederationInstanceUrl,
  validateFederationTargetConnectionUrl,
} from '../federation.utils';
import {
  QUESTION_TYPES,
  asPlainRecord,
  type AuditFn,
  assertRelationAllowed,
  buildLocalFormResponseSummary,
  type FederatedFormPayload,
  getFormOrThrow,
  getFormQuestions,
  getOrganizationOrThrow,
  getRelationForSyndication,
  handleFederationZodError,
  isPlainRecord,
  isUnknownArray,
  normalizeFormSyndicationDates,
  parseJsonRecord,
  readBooleanField,
  readStringArrayField,
  readStringField,
  requireRow,
  resolveOutboundFederationToken,
} from './federation-schemas';

const FORM_DIRECTIONS: ReadonlyArray<FederatedFormPayload['direction']> = [
  SYNDICATION_DIRECTION.UPWARD, SYNDICATION_DIRECTION.DOWNWARD, SYNDICATION_DIRECTION.LATERAL,
];
const FORM_SYN_STATUSES: ReadonlyArray<FederatedFormPayload['status']> = [
  SYNDICATION_STATUS.DRAFT, SYNDICATION_STATUS.PROPOSED, SYNDICATION_STATUS.ACCEPTED,
  SYNDICATION_STATUS.REJECTED, SYNDICATION_STATUS.REVOKED, SYNDICATION_STATUS.AUTO_ACCEPTED,
];
const FORM_STATUSES: ReadonlyArray<FederatedFormPayload['form']['status']> = [
  SURVEY_FORM_STATUS.DRAFT, SURVEY_FORM_STATUS.PUBLISHED, SURVEY_FORM_STATUS.CLOSED,
];

function parseFormDirection(val: string): FederatedFormPayload['direction'] {
  return FORM_DIRECTIONS.find((d) => d === val) ?? SYNDICATION_DIRECTION.DOWNWARD;
}
function parseFormSynStatus(val: string): FederatedFormPayload['status'] {
  return FORM_SYN_STATUSES.find((s) => s === val) ?? SYNDICATION_STATUS.PROPOSED;
}
function parseFormStatus(val: string): FederatedFormPayload['form']['status'] {
  return FORM_STATUSES.find((s) => s === val) ?? SURVEY_FORM_STATUS.DRAFT;
}
function parseQuestionType(val: string): FederatedFormPayload['form']['questions'][number]['type'] {
  return QUESTION_TYPES.find((t) => t === val) ?? 'text';
}
function parseQuestionOptions(raw: unknown): Array<{ label: string; value: string }> {
  if (!isUnknownArray(raw)) return [];
  const options: Array<{ label: string; value: string }> = [];
  for (const item of raw) {
    const rec = asPlainRecord(item);
    const labelRaw = readStringField(rec, 'label');
    const valueRaw = readStringField(rec, 'value');
    const label = labelRaw ?? valueRaw ?? '';
    const value = valueRaw ?? labelRaw ?? '';
    if (label && value) options.push({ label, value });
  }
  return options;
}

export async function getFormSyndicationsImpl(options?: {
  status?: string | undefined;
  direction?: string | undefined;
  sourceOrganizationId?: string | undefined;
  targetOrganizationId?: string | undefined;
  syncStatus?: string | undefined;
  limit?: number | undefined;
}) {
  const conditions: SQL[] = [];
  if (options?.status && options.status !== 'all') conditions.push(eq(surveyFormSyndications.status, options.status));
  if (options?.direction && options.direction !== 'all') conditions.push(eq(surveyFormSyndications.direction, options.direction));
  if (options?.sourceOrganizationId && options.sourceOrganizationId !== 'all') conditions.push(eq(surveyFormSyndications.sourceOrganizationId, options.sourceOrganizationId));
  if (options?.targetOrganizationId && options.targetOrganizationId !== 'all') conditions.push(eq(surveyFormSyndications.targetOrganizationId, options.targetOrganizationId));
  if (options?.syncStatus && options.syncStatus !== 'all') conditions.push(eq(surveyFormSyndications.syncStatus, options.syncStatus));

  const data = await db.select({
    id: surveyFormSyndications.id,
    formId: surveyFormSyndications.formId,
    sourceOrganizationId: surveyFormSyndications.sourceOrganizationId,
    targetOrganizationId: surveyFormSyndications.targetOrganizationId,
    direction: surveyFormSyndications.direction,
    status: surveyFormSyndications.status,
    includeResponses: surveyFormSyndications.includeResponses,
    collectResponsesLocally: surveyFormSyndications.collectResponsesLocally,
    localTitleOverride: surveyFormSyndications.localTitleOverride,
    localDescriptionOverride: surveyFormSyndications.localDescriptionOverride,
    lastSyncedAt: surveyFormSyndications.lastSyncedAt,
    targetInstanceUrl: surveyFormSyndications.targetInstanceUrl,
    remoteFormId: surveyFormSyndications.remoteFormId,
    remoteSyndicationId: surveyFormSyndications.remoteSyndicationId,
    syncStatus: surveyFormSyndications.syncStatus,
    syncError: surveyFormSyndications.syncError,
    lastSyncAttemptAt: surveyFormSyndications.lastSyncAttemptAt,
    syncAttempts: surveyFormSyndications.syncAttempts,
    createdBy: surveyFormSyndications.createdBy,
    reviewedBy: surveyFormSyndications.reviewedBy,
    reviewedAt: surveyFormSyndications.reviewedAt,
    createdAt: surveyFormSyndications.createdAt,
    updatedAt: surveyFormSyndications.updatedAt,
    formTitle: surveyForms.title,
    formSlug: surveyForms.slug,
    formStatus: surveyForms.status,
    formVersion: surveyForms.version,
    sourceName: sql<string>`source_org.name`,
    sourceType: sql<string>`source_org.type`,
    targetName: sql<string>`target_org.name`,
    targetType: sql<string>`target_org.type`,
    responseCount: sql<number>`COALESCE(summary.response_count, 0)::int`,
    lastResponseAt: sql<Date | null>`summary.last_response_at`,
  })
    .from(surveyFormSyndications)
    .leftJoin(surveyForms, eq(surveyFormSyndications.formId, surveyForms.id))
    .leftJoin(sql`organizations AS source_org`, sql`${surveyFormSyndications.sourceOrganizationId} = source_org.id`)
    .leftJoin(sql`organizations AS target_org`, sql`${surveyFormSyndications.targetOrganizationId} = target_org.id`)
    .leftJoin(sql`survey_form_response_summaries AS summary`, sql`${surveyFormSyndications.id} = summary.syndication_id`)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(surveyFormSyndications.createdAt))
    .limit(options?.limit ?? 100);

  return { success: true, data };
}

export async function proposeFormUpwardImpl(
  formId: string,
  data: unknown,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  try {
    const form = await getFormOrThrow(formId);
    const body = asPlainRecord(data);
    const sourceOrganizationId = readStringField(body, 'sourceOrganizationId') || form.organizationId;
    const targetOrganizationId = readStringField(body, 'targetOrganizationId');
    const includeResponses = readBooleanField(body, 'includeResponses') ?? false;
    if (!sourceOrganizationId || !targetOrganizationId) {
      throw new BadRequestException('sourceOrganizationId et targetOrganizationId sont requis');
    }
    await assertRelationAllowed(targetOrganizationId, sourceOrganizationId);

    const validated = insertSurveyFormSyndicationSchema.parse({
      formId,
      sourceOrganizationId,
      targetOrganizationId,
      direction: SYNDICATION_DIRECTION.UPWARD,
      status: SYNDICATION_STATUS.PROPOSED,
      includeResponses,
      collectResponsesLocally: true,
      createdBy: userEmail,
    });

    const created = await db.transaction(async (tx) => {
      const row = requireRow(await tx.insert(surveyFormSyndications).values(normalizeFormSyndicationDates(validated)).returning());
      await tx.update(surveyForms).set({
        federationVisibility: FEDERATION_VISIBILITY.PARENT_REGION,
        federationStatus: FEDERATION_STATUS.PROPOSED_TO_REGION,
        originOrganizationId: sourceOrganizationId,
        updatedAt: new Date(),
      }).where(eq(surveyForms.id, formId));
      return row;
    });

    audit({
      actorEmail: userEmail ?? null,
      action: 'forms.federation.propose_upward',
      entityType: 'survey_form_syndication',
      entityId: created.id,
      organizationId: sourceOrganizationId,
      metadata: { formId, targetOrganizationId, includeResponses: created.includeResponses },
    });
    const sync = await syncBestEffort(created.id);
    return { success: true, data: created, sync: sync.data };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Ce formulaire a déjà été proposé à cette organisation');
    return handleFederationZodError(error);
  }
}

export async function publishFormDownwardImpl(
  formId: string,
  data: unknown,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  try {
    const form = await getFormOrThrow(formId);
    const body = asPlainRecord(data);
    const sourceOrganizationId = readStringField(body, 'sourceOrganizationId') || form.organizationId;
    const targetOrganizationIds = readStringArrayField(body, 'targetOrganizationIds') ?? [];
    const autoAccept = readBooleanField(body, 'autoAccept') ?? false;
    const includeResponses = readBooleanField(body, 'includeResponses') ?? false;
    if (!sourceOrganizationId || targetOrganizationIds.length === 0) {
      throw new BadRequestException('sourceOrganizationId et targetOrganizationIds sont requis');
    }
    for (const targetId of targetOrganizationIds) {
      await assertRelationAllowed(sourceOrganizationId, targetId);
    }

    const rows = targetOrganizationIds.map((targetOrganizationId) => normalizeFormSyndicationDates(insertSurveyFormSyndicationSchema.parse({
      formId,
      sourceOrganizationId,
      targetOrganizationId,
      direction: SYNDICATION_DIRECTION.DOWNWARD,
      status: autoAccept ? SYNDICATION_STATUS.AUTO_ACCEPTED : SYNDICATION_STATUS.PROPOSED,
      includeResponses,
      collectResponsesLocally: true,
      createdBy: userEmail,
    })));

    const created = await db.transaction(async (tx) => {
      const inserted = await tx.insert(surveyFormSyndications).values(rows).returning();
      await tx.update(surveyForms).set({
        federationVisibility: FEDERATION_VISIBILITY.CHILD_SECTIONS,
        federationStatus: FEDERATION_STATUS.PUBLISHED_TO_SECTIONS,
        originOrganizationId: sourceOrganizationId,
        updatedAt: new Date(),
      }).where(eq(surveyForms.id, formId));
      return inserted;
    });

    audit({
      actorEmail: userEmail ?? null,
      action: 'forms.federation.publish_downward',
      entityType: 'survey_form',
      entityId: formId,
      organizationId: sourceOrganizationId,
      metadata: { targetOrganizationIds, createdSyndicationIds: created.map((row) => row.id), includeResponses },
    });
    const syncResults = await Promise.all(created.map((row) => syncBestEffort(row.id)));
    return { success: true, data: created, sync: syncResults.map((result) => result.data) };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Ce formulaire est déjà publié vers au moins une organisation ciblée');
    return handleFederationZodError(error);
  }
}

export async function updateFormSyndicationImpl(
  id: string,
  data: unknown,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  try {
    const validated = updateSurveyFormSyndicationSchema.parse({ ...asPlainRecord(data), reviewedBy: userEmail });
    const status = validated.status;
    const now = new Date();
    const updated = requireRow(
      await db.update(surveyFormSyndications)
        .set({
          ...normalizeFormSyndicationDates(validated),
          ...(status ? { reviewedAt: now } : {}),
          updatedAt: now,
          lastSyncedAt: now,
        })
        .where(eq(surveyFormSyndications.id, id))
        .returning(),
      'Syndication formulaire introuvable',
    );
    if (status === SYNDICATION_STATUS.ACCEPTED || status === SYNDICATION_STATUS.AUTO_ACCEPTED) {
      await db.update(surveyForms).set({
        federationStatus: updated.direction === SYNDICATION_DIRECTION.UPWARD
          ? FEDERATION_STATUS.ACCEPTED_BY_REGION
          : FEDERATION_STATUS.PUBLISHED_TO_SECTIONS,
        updatedAt: now,
      }).where(eq(surveyForms.id, updated.formId));
    }
    audit({
      actorEmail: userEmail ?? null,
      action: 'forms.federation.syndication.update',
      entityType: 'survey_form_syndication',
      entityId: updated.id,
      organizationId: updated.targetOrganizationId,
      metadata: { status: updated.status, includeResponses: updated.includeResponses, collectResponsesLocally: updated.collectResponsesLocally },
    });
    const sync = await syncBestEffort(updated.id);
    return { success: true, data: updated, sync: sync.data };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

export function buildFederatedFormPayloadImpl(args: {
  syndication: typeof surveyFormSyndications.$inferSelect;
  form: typeof surveyForms.$inferSelect;
  questions: Array<typeof surveyQuestions.$inferSelect>;
  sourceOrganization: typeof organizations.$inferSelect;
  targetOrganization: typeof organizations.$inferSelect;
  responseSummary?: FederatedFormPayload['responseSummary'];
}): FederatedFormPayload {
  const sourceInstanceUrl = normalizeFederationInstanceUrl(args.sourceOrganization.instanceUrl) || getCurrentFederationInstanceUrl();
  if (!sourceInstanceUrl) throw new BadRequestException('Impossible de déterminer l’URL de l’instance source');

  return {
    protocolVersion: 1,
    direction: parseFormDirection(args.syndication.direction),
    status: parseFormSynStatus(args.syndication.status),
    includeResponses: args.syndication.includeResponses,
    collectResponsesLocally: args.syndication.collectResponsesLocally,
    responseSummary: args.syndication.includeResponses ? (args.responseSummary ?? null) : null,
    sourceInstanceUrl,
    sourceSyndicationId: args.syndication.id,
    sentAt: new Date().toISOString(),
    sourceOrganization: {
      slug: args.sourceOrganization.slug,
      name: args.sourceOrganization.name,
      type: args.sourceOrganization.type,
      domain: args.sourceOrganization.domain,
      instanceUrl: args.sourceOrganization.instanceUrl,
    },
    targetOrganization: {
      slug: args.targetOrganization.slug,
      name: args.targetOrganization.name,
      type: args.targetOrganization.type,
      domain: args.targetOrganization.domain,
      instanceUrl: args.targetOrganization.instanceUrl,
    },
    form: {
      id: args.form.id,
      slug: args.form.slug,
      title: args.form.title,
      description: args.form.description,
      status: parseFormStatus(args.form.status),
      version: args.form.version,
      collectRespondentInfo: args.form.collectRespondentInfo,
      allowMultipleSubmissions: args.form.allowMultipleSubmissions,
      successMessage: args.form.successMessage,
      requireConsent: args.form.requireConsent,
      consentText: args.form.consentText,
      retentionDays: args.form.retentionDays,
      expiresAt: args.form.expiresAt?.toISOString() ?? null,
      questions: args.questions.map((question) => ({
        id: question.id,
        label: question.label,
        description: question.description,
        type: parseQuestionType(question.type),
        required: question.required,
        options: parseQuestionOptions(question.options),
        validation: isPlainRecord(question.validation) ? question.validation : {},
        orderIndex: question.orderIndex,
      })),
    },
  };
}

export async function markFormSyncFailedImpl(
  syndicationId: string,
  relationId: string | null,
  error: string,
  targetInstanceUrl?: string | null,
) {
  const now = new Date();
  await db.update(surveyFormSyndications).set({
    syncStatus: FEDERATION_SYNC_STATUS.FAILED,
    syncError: error.slice(0, 2000),
    targetInstanceUrl: targetInstanceUrl ?? undefined,
    lastSyncAttemptAt: now,
    syncAttempts: sql`${surveyFormSyndications.syncAttempts} + 1`,
    updatedAt: now,
  }).where(eq(surveyFormSyndications.id, syndicationId));

  if (relationId) {
    await db.update(organizationRelations).set({
      syncStatus: FEDERATION_SYNC_STATUS.FAILED,
      updatedAt: now,
    }).where(eq(organizationRelations.id, relationId));
  }
}

export async function prepareFormSyncImpl(id: string, audit: AuditFn) {
  const [syndication] = await db.select().from(surveyFormSyndications).where(eq(surveyFormSyndications.id, id)).limit(1);
  if (!syndication) throw new NotFoundException('Syndication formulaire introuvable');

  const [form, questions, sourceOrganization, targetOrganization] = await Promise.all([
    getFormOrThrow(syndication.formId),
    getFormQuestions(syndication.formId),
    getOrganizationOrThrow(syndication.sourceOrganizationId),
    getOrganizationOrThrow(syndication.targetOrganizationId),
  ]);

  let relation: typeof organizationRelations.$inferSelect;
  try {
    relation = await getRelationForSyndication(syndication.sourceOrganizationId, syndication.targetOrganizationId, syndication.direction);
  } catch (error) {
    await markFormSyncFailedImpl(syndication.id, null, error instanceof Error ? error.message : 'Relation de fédération introuvable');
    throw error;
  }

  const targetInstanceUrl = await validateFederationTargetConnectionUrl(syndication.targetInstanceUrl || targetOrganization.instanceUrl);
  const sourceInstanceUrl = normalizeFederationInstanceUrl(sourceOrganization.instanceUrl) || getCurrentFederationInstanceUrl();

  if (!targetInstanceUrl || !isRemoteFederationInstance(targetInstanceUrl, sourceInstanceUrl, getCurrentFederationInstanceUrl())) {
    const updated = requireRow(
      await db.update(surveyFormSyndications).set({
        syncStatus: FEDERATION_SYNC_STATUS.LOCAL,
        syncError: null,
        targetInstanceUrl: targetInstanceUrl ?? null,
        updatedAt: new Date(),
      }).where(eq(surveyFormSyndications.id, syndication.id)).returning(),
    );
    return { kind: 'early' as const, result: { success: true, data: { skipped: true, reason: 'local_or_missing_target_instance', syndication: updated } } };
  }
  if (!relation.syncEnabled) {
    await markFormSyncFailedImpl(syndication.id, relation.id, 'La synchronisation est désactivée sur cette relation', targetInstanceUrl);
    return { kind: 'early' as const, result: { success: false, data: { skipped: true, reason: 'relation_sync_disabled' } } };
  }
  const outboundToken = await resolveOutboundFederationToken(relation, audit);
  if (!outboundToken) {
    await markFormSyncFailedImpl(syndication.id, relation.id, 'Jeton de fédération sortant manquant ou indéchiffrable sur la relation', targetInstanceUrl);
    return { kind: 'early' as const, result: { success: false, data: { skipped: true, reason: 'missing_outbound_federation_token' } } };
  }
  const payload = buildFederatedFormPayloadImpl({
    syndication,
    form,
    questions,
    sourceOrganization,
    targetOrganization,
    responseSummary: syndication.includeResponses ? await buildLocalFormResponseSummary(form.id) : null,
  });
  const endpoint = `${targetInstanceUrl}/api/federation/forms/ingest`;
  const now = new Date();
  await db.update(surveyFormSyndications).set({
    syncStatus: FEDERATION_SYNC_STATUS.PENDING,
    syncError: null,
    targetInstanceUrl,
    lastSyncAttemptAt: now,
    updatedAt: now,
  }).where(eq(surveyFormSyndications.id, syndication.id));

  return { kind: 'ready' as const, syndicationId: syndication.id, relationId: relation.id, targetInstanceUrl, outboundToken, endpoint, payload };
}

export async function completeFormSyncImpl(
  ctx: { syndicationId: string; relationId: string; targetInstanceUrl: string; endpoint: string },
  responseText: string,
  audit: AuditFn,
) {
  const responseBody = parseJsonRecord(responseText);
  const dataObj = asPlainRecord(responseBody['data']);
  const remoteFormId = readStringField(dataObj, 'formId') ?? readStringField(responseBody, 'formId') ?? null;
  const remoteSyndicationId = readStringField(dataObj, 'syndicationId') ?? readStringField(responseBody, 'syndicationId') ?? null;
  const now = new Date();
  const updated = requireRow(
    await db.update(surveyFormSyndications).set({
      syncStatus: FEDERATION_SYNC_STATUS.SYNCED,
      syncError: null,
      targetInstanceUrl: ctx.targetInstanceUrl,
      remoteFormId,
      remoteSyndicationId,
      lastSyncedAt: now,
      lastSyncAttemptAt: now,
      syncAttempts: sql`${surveyFormSyndications.syncAttempts} + 1`,
      updatedAt: now,
    }).where(eq(surveyFormSyndications.id, ctx.syndicationId)).returning(),
  );
  await db.update(organizationRelations).set({
    syncStatus: FEDERATION_SYNC_STATUS.SYNCED,
    lastSyncAt: now,
    updatedAt: now,
  }).where(eq(organizationRelations.id, ctx.relationId));
  audit({
    actorEmail: null,
    action: 'forms.federation.sync',
    entityType: 'survey_form_syndication',
    entityId: updated.id,
    organizationId: updated.targetOrganizationId,
    relationId: ctx.relationId,
    metadata: { endpoint: ctx.endpoint, remoteFormId: updated.remoteFormId, includeResponses: updated.includeResponses },
  });
  return { success: true, data: { endpoint: ctx.endpoint, response: responseBody, syndication: updated } };
}

export async function getFederatedFormResponseSummaryImpl(formId: string) {
  await getFormOrThrow(formId);
  const localSummary = await buildLocalFormResponseSummary(formId);
  const remoteSummaries = await db.select({
    id: surveyFormResponseSummaries.id,
    syndicationId: surveyFormResponseSummaries.syndicationId,
    formId: surveyFormResponseSummaries.formId,
    remoteFormId: surveyFormResponseSummaries.remoteFormId,
    sourceOrganizationId: surveyFormResponseSummaries.sourceOrganizationId,
    targetOrganizationId: surveyFormResponseSummaries.targetOrganizationId,
    sourceInstanceUrl: surveyFormResponseSummaries.sourceInstanceUrl,
    responseCount: surveyFormResponseSummaries.responseCount,
    lastResponseAt: surveyFormResponseSummaries.lastResponseAt,
    responsesByDay: surveyFormResponseSummaries.responsesByDay,
    questionSummaries: surveyFormResponseSummaries.questionSummaries,
    metadata: surveyFormResponseSummaries.metadata,
    updatedAt: surveyFormResponseSummaries.updatedAt,
    sourceName: sql<string>`source_org.name`,
    targetName: sql<string>`target_org.name`,
  })
    .from(surveyFormResponseSummaries)
    .leftJoin(sql`organizations AS source_org`, sql`${surveyFormResponseSummaries.sourceOrganizationId} = source_org.id`)
    .leftJoin(sql`organizations AS target_org`, sql`${surveyFormResponseSummaries.targetOrganizationId} = target_org.id`)
    .where(eq(surveyFormResponseSummaries.formId, formId))
    .orderBy(desc(surveyFormResponseSummaries.updatedAt));

  return { success: true, data: { formId, localSummary, remoteSummaries } };
}
