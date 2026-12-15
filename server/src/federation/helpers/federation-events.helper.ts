import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../../../db';
import { hasErrorCode } from '../../common/utils/error-utils';
import {
  EVENT_STATUS,
  FEDERATION_STATUS,
  FEDERATION_SYNC_STATUS,
  FEDERATION_VISIBILITY,
  SYNDICATION_DIRECTION,
  SYNDICATION_STATUS,
  eventSyndications,
  events,
  insertEventSyndicationSchema,
  organizationRelations,
  organizations,
  updateEventSyndicationSchema,
} from '../../../../shared/schema';
import {
  getCurrentFederationInstanceUrl,
  isAutoShareEventsToParentEnabledForRelation,
  isRemoteFederationInstance,
  normalizeFederationInstanceUrl,
  validateFederationTargetConnectionUrl,
} from '../federation.utils';
import {
  asPlainRecord,
  type AuditFn,
  assertRelationAllowed,
  type FederatedEventPayload,
  getCurrentSectionParentRelation,
  getEventOrThrow,
  getOrganizationOrThrow,
  getRelationForSyndication,
  handleFederationZodError,
  normalizeSyndicationDates,
  parseJsonRecord,
  readBooleanField,
  readStringArrayField,
  readStringField,
  requireRow,
  resolveOutboundFederationToken,
} from './federation-schemas';

const BUTTON_MODES: ReadonlyArray<NonNullable<FederatedEventPayload['event']['buttonMode']>> = [
  'subscribe', 'unsubscribe', 'both', 'custom',
];

const DIRECTIONS: ReadonlyArray<FederatedEventPayload['direction']> = [
  SYNDICATION_DIRECTION.UPWARD, SYNDICATION_DIRECTION.DOWNWARD, SYNDICATION_DIRECTION.LATERAL,
];

const SYNDICATION_STATUSES: ReadonlyArray<FederatedEventPayload['status']> = [
  SYNDICATION_STATUS.DRAFT, SYNDICATION_STATUS.PROPOSED, SYNDICATION_STATUS.ACCEPTED,
  SYNDICATION_STATUS.REJECTED, SYNDICATION_STATUS.REVOKED, SYNDICATION_STATUS.AUTO_ACCEPTED,
];

function parseDirection(val: string): FederatedEventPayload['direction'] {
  return DIRECTIONS.find((d) => d === val) ?? SYNDICATION_DIRECTION.DOWNWARD;
}

function parseSyndicationStatus(val: string): FederatedEventPayload['status'] {
  return SYNDICATION_STATUSES.find((s) => s === val) ?? SYNDICATION_STATUS.PROPOSED;
}

function parseButtonMode(val: string | null | undefined): FederatedEventPayload['event']['buttonMode'] {
  return BUTTON_MODES.find((m) => m === val) ?? 'subscribe';
}

export async function getSyndicationsImpl(options?: {
  status?: string | undefined;
  direction?: string | undefined;
  sourceOrganizationId?: string | undefined;
  targetOrganizationId?: string | undefined;
  syncStatus?: string | undefined;
  includeInAgenda?: string | undefined;
  limit?: number | undefined;
}) {
  const conditions: SQL[] = [];
  if (options?.status && options.status !== 'all') conditions.push(eq(eventSyndications.status, options.status));
  if (options?.direction && options.direction !== 'all') conditions.push(eq(eventSyndications.direction, options.direction));
  if (options?.sourceOrganizationId && options.sourceOrganizationId !== 'all') conditions.push(eq(eventSyndications.sourceOrganizationId, options.sourceOrganizationId));
  if (options?.targetOrganizationId && options.targetOrganizationId !== 'all') conditions.push(eq(eventSyndications.targetOrganizationId, options.targetOrganizationId));
  if (options?.syncStatus && options.syncStatus !== 'all') conditions.push(eq(eventSyndications.syncStatus, options.syncStatus));
  if (options?.includeInAgenda === 'true') conditions.push(eq(eventSyndications.includeInAgenda, true));
  if (options?.includeInAgenda === 'false') conditions.push(eq(eventSyndications.includeInAgenda, false));

  const data = await db.select({
    id: eventSyndications.id,
    eventId: eventSyndications.eventId,
    sourceOrganizationId: eventSyndications.sourceOrganizationId,
    targetOrganizationId: eventSyndications.targetOrganizationId,
    direction: eventSyndications.direction,
    status: eventSyndications.status,
    includeInAgenda: eventSyndications.includeInAgenda,
    localTitleOverride: eventSyndications.localTitleOverride,
    localDescriptionOverride: eventSyndications.localDescriptionOverride,
    localDateOverride: eventSyndications.localDateOverride,
    localRegistrationUrlOverride: eventSyndications.localRegistrationUrlOverride,
    lastSyncedAt: eventSyndications.lastSyncedAt,
    targetInstanceUrl: eventSyndications.targetInstanceUrl,
    remoteEventId: eventSyndications.remoteEventId,
    remoteSyndicationId: eventSyndications.remoteSyndicationId,
    syncStatus: eventSyndications.syncStatus,
    syncError: eventSyndications.syncError,
    lastSyncAttemptAt: eventSyndications.lastSyncAttemptAt,
    syncAttempts: eventSyndications.syncAttempts,
    createdBy: eventSyndications.createdBy,
    reviewedBy: eventSyndications.reviewedBy,
    reviewedAt: eventSyndications.reviewedAt,
    createdAt: eventSyndications.createdAt,
    updatedAt: eventSyndications.updatedAt,
    eventTitle: events.title,
    eventDate: events.date,
    eventLocation: events.location,
    sourceName: sql<string>`source_org.name`,
    sourceType: sql<string>`source_org.type`,
    targetName: sql<string>`target_org.name`,
    targetType: sql<string>`target_org.type`,
  })
    .from(eventSyndications)
    .leftJoin(events, eq(eventSyndications.eventId, events.id))
    .leftJoin(sql`organizations AS source_org`, sql`${eventSyndications.sourceOrganizationId} = source_org.id`)
    .leftJoin(sql`organizations AS target_org`, sql`${eventSyndications.targetOrganizationId} = target_org.id`)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(eventSyndications.createdAt))
    .limit(options?.limit ?? 100);

  return { success: true, data };
}

export async function autoShareEventToParentImpl(
  eventId: string,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  const event = await getEventOrThrow(eventId);
  if (event.isFederatedCopy || event.sourceInstanceUrl || event.sourceEventId) {
    return { success: true, data: { skipped: true, reason: 'federated_copy' } };
  }
  const currentRelation = await getCurrentSectionParentRelation();
  if (!currentRelation) {
    return { success: true, data: { skipped: true, reason: 'no_current_section_parent_relation' } };
  }
  const { relation, parentOrganization, childOrganization } = currentRelation;
  if (!isAutoShareEventsToParentEnabledForRelation(relation)) {
    return { success: true, data: { skipped: true, reason: 'auto_share_disabled' } };
  }
  if (event.organizationId && event.organizationId !== childOrganization.id) {
    return { success: true, data: { skipped: true, reason: 'event_not_owned_by_current_section' } };
  }

  const [existing] = await db.select().from(eventSyndications).where(and(
    eq(eventSyndications.eventId, event.id),
    eq(eventSyndications.sourceOrganizationId, childOrganization.id),
    eq(eventSyndications.targetOrganizationId, parentOrganization.id),
  )).limit(1);

  if (!existing && event.status !== EVENT_STATUS.PUBLISHED) {
    return { success: true, data: { skipped: true, reason: 'event_not_published' } };
  }
  if (existing?.status === SYNDICATION_STATUS.REJECTED || existing?.status === SYNDICATION_STATUS.REVOKED) {
    return { success: true, data: { skipped: true, reason: 'syndication_rejected_or_revoked', syndication: existing } };
  }

  const sourceFederationStatus = existing && (
    existing.status === SYNDICATION_STATUS.ACCEPTED
    || existing.status === SYNDICATION_STATUS.AUTO_ACCEPTED
    || existing.includeInAgenda
  ) ? FEDERATION_STATUS.ACCEPTED_BY_REGION : FEDERATION_STATUS.PROPOSED_TO_REGION;

  const syndication = await db.transaction(async (tx) => {
    const now = new Date();
    await tx.update(events).set({
      organizationId: event.organizationId ?? childOrganization.id,
      federationVisibility: FEDERATION_VISIBILITY.PARENT_REGION,
      federationStatus: sourceFederationStatus,
      updatedAt: now,
    }).where(eq(events.id, event.id));

    if (existing) {
      return requireRow(
        await tx.update(eventSyndications).set({
          status: existing.status,
          includeInAgenda: existing.includeInAgenda,
          syncStatus: FEDERATION_SYNC_STATUS.PENDING,
          syncError: null,
          targetInstanceUrl: normalizeFederationInstanceUrl(parentOrganization.instanceUrl) ?? null,
          updatedAt: now,
        }).where(eq(eventSyndications.id, existing.id)).returning(),
      );
    }

    return requireRow(
      await tx.insert(eventSyndications).values({
        eventId: event.id,
        sourceOrganizationId: childOrganization.id,
        targetOrganizationId: parentOrganization.id,
        direction: SYNDICATION_DIRECTION.UPWARD,
        status: SYNDICATION_STATUS.PROPOSED,
        includeInAgenda: false,
        createdBy: userEmail ?? 'auto-share',
        targetInstanceUrl: normalizeFederationInstanceUrl(parentOrganization.instanceUrl) ?? null,
        syncStatus: FEDERATION_SYNC_STATUS.PENDING,
      }).returning(),
    );
  });

  audit({
    actorEmail: userEmail ?? null,
    action: 'federation.events.auto_share_to_parent',
    entityType: 'event_syndication',
    entityId: syndication.id,
    organizationId: childOrganization.id,
    relationId: relation.id,
    metadata: { eventId: event.id, targetOrganizationId: parentOrganization.id, existing: Boolean(existing) },
  });
  const sync = await syncBestEffort(syndication.id);
  return { success: true, data: { syndication, sync: sync.data } };
}

export async function proposeEventUpwardImpl(
  eventId: string,
  data: unknown,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  try {
    const event = await getEventOrThrow(eventId);
    const body = asPlainRecord(data);
    const sourceOrganizationId = readStringField(body, 'sourceOrganizationId') ?? event.organizationId;
    const targetOrganizationId = readStringField(body, 'targetOrganizationId');
    if (!sourceOrganizationId || !targetOrganizationId) {
      throw new BadRequestException('sourceOrganizationId et targetOrganizationId sont requis');
    }
    await assertRelationAllowed(targetOrganizationId, sourceOrganizationId);

    const validated = insertEventSyndicationSchema.parse({
      eventId,
      sourceOrganizationId,
      targetOrganizationId,
      direction: SYNDICATION_DIRECTION.UPWARD,
      status: SYNDICATION_STATUS.PROPOSED,
      includeInAgenda: false,
      createdBy: userEmail,
    });

    const created = await db.transaction(async (tx) => {
      const row = requireRow(await tx.insert(eventSyndications).values(normalizeSyndicationDates(validated)).returning());
      await tx.update(events).set({
        federationVisibility: FEDERATION_VISIBILITY.PARENT_REGION,
        federationStatus: FEDERATION_STATUS.PROPOSED_TO_REGION,
        updatedAt: new Date(),
      }).where(eq(events.id, eventId));
      return row;
    });
    audit({
      actorEmail: userEmail ?? null,
      action: 'federation.events.propose_upward',
      entityType: 'event_syndication',
      entityId: created.id,
      organizationId: sourceOrganizationId,
      metadata: { eventId, targetOrganizationId },
    });
    const sync = await syncBestEffort(created.id);
    return { success: true, data: created, sync: sync.data };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Cet événement a déjà été proposé à cette organisation');
    return handleFederationZodError(error);
  }
}

export async function publishEventDownwardImpl(
  eventId: string,
  data: unknown,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  try {
    const event = await getEventOrThrow(eventId);
    const body = asPlainRecord(data);
    const sourceOrganizationId = readStringField(body, 'sourceOrganizationId') ?? event.organizationId;
    const targetOrganizationIds = readStringArrayField(body, 'targetOrganizationIds') ?? [];
    const autoAccept = readBooleanField(body, 'autoAccept') ?? false;
    if (!sourceOrganizationId || targetOrganizationIds.length === 0) {
      throw new BadRequestException('sourceOrganizationId et targetOrganizationIds sont requis');
    }
    for (const targetId of targetOrganizationIds) {
      await assertRelationAllowed(sourceOrganizationId, targetId);
    }

    const rows = targetOrganizationIds.map((targetOrganizationId) => normalizeSyndicationDates(insertEventSyndicationSchema.parse({
      eventId,
      sourceOrganizationId,
      targetOrganizationId,
      direction: SYNDICATION_DIRECTION.DOWNWARD,
      status: autoAccept ? SYNDICATION_STATUS.AUTO_ACCEPTED : SYNDICATION_STATUS.PROPOSED,
      includeInAgenda: autoAccept,
      createdBy: userEmail,
    })));

    const created = await db.transaction(async (tx) => {
      const inserted = await tx.insert(eventSyndications).values(rows).returning();
      await tx.update(events).set({
        federationVisibility: targetOrganizationIds.length > 1 ? FEDERATION_VISIBILITY.CHILD_SECTIONS : FEDERATION_VISIBILITY.SELECTED_ORGANIZATIONS,
        federationStatus: FEDERATION_STATUS.PUBLISHED_TO_SECTIONS,
        updatedAt: new Date(),
      }).where(eq(events.id, eventId));
      return inserted;
    });

    audit({
      actorEmail: userEmail ?? null,
      action: 'federation.events.publish_downward',
      entityType: 'event',
      entityId: eventId,
      organizationId: sourceOrganizationId,
      metadata: { targetOrganizationIds, createdSyndicationIds: created.map((row) => row.id), autoAccept },
    });
    const syncResults = await Promise.all(created.map((row) => syncBestEffort(row.id)));
    return { success: true, data: created, sync: syncResults.map((result) => result.data) };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Cet événement est déjà publié vers au moins une organisation ciblée');
    return handleFederationZodError(error);
  }
}

export function buildFederatedEventPayloadImpl(args: {
  syndication: typeof eventSyndications.$inferSelect;
  event: typeof events.$inferSelect;
  sourceOrganization: typeof organizations.$inferSelect;
  targetOrganization: typeof organizations.$inferSelect;
}): FederatedEventPayload {
  const sourceInstanceUrl = normalizeFederationInstanceUrl(args.sourceOrganization.instanceUrl) || getCurrentFederationInstanceUrl();
  if (!sourceInstanceUrl) {
    throw new BadRequestException('Impossible de déterminer l’URL de l’instance source');
  }
  return {
    protocolVersion: 1,
    direction: parseDirection(args.syndication.direction),
    status: parseSyndicationStatus(args.syndication.status),
    includeInAgenda: args.syndication.includeInAgenda,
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
    event: {
      id: args.event.id,
      title: args.event.title,
      description: args.event.description,
      date: args.event.date.toISOString(),
      location: args.event.location,
      maxParticipants: args.event.maxParticipants,
      helloAssoLink: args.event.helloAssoLink,
      enableExternalRedirect: args.event.enableExternalRedirect,
      externalRedirectUrl: args.event.externalRedirectUrl,
      showInscriptionsCount: args.event.showInscriptionsCount,
      showAvailableSeats: args.event.showAvailableSeats,
      allowUnsubscribe: args.event.allowUnsubscribe,
      redUnsubscribeButton: args.event.redUnsubscribeButton,
      buttonMode: parseButtonMode(args.event.buttonMode),
      customButtonText: args.event.customButtonText,
      status: args.event.status,
      updatedAt: args.event.updatedAt?.toISOString(),
    },
  };
}

export async function markSyncFailedImpl(
  syndicationId: string,
  relationId: string | null,
  error: string,
  targetInstanceUrl?: string | null,
) {
  const now = new Date();
  await db.update(eventSyndications).set({
    syncStatus: FEDERATION_SYNC_STATUS.FAILED,
    syncError: error.slice(0, 2000),
    targetInstanceUrl: targetInstanceUrl ?? undefined,
    lastSyncAttemptAt: now,
    syncAttempts: sql`${eventSyndications.syncAttempts} + 1`,
    updatedAt: now,
  }).where(eq(eventSyndications.id, syndicationId));

  if (relationId) {
    await db.update(organizationRelations).set({
      syncStatus: FEDERATION_SYNC_STATUS.FAILED,
      updatedAt: now,
    }).where(eq(organizationRelations.id, relationId));
  }
}

export async function prepareEventSyncImpl(id: string, audit: AuditFn) {
  const [syndication] = await db.select().from(eventSyndications).where(eq(eventSyndications.id, id)).limit(1);
  if (!syndication) throw new NotFoundException('Syndication introuvable');

  const [event, sourceOrganization, targetOrganization] = await Promise.all([
    getEventOrThrow(syndication.eventId),
    getOrganizationOrThrow(syndication.sourceOrganizationId),
    getOrganizationOrThrow(syndication.targetOrganizationId),
  ]);

  let relation: typeof organizationRelations.$inferSelect;
  try {
    relation = await getRelationForSyndication(syndication.sourceOrganizationId, syndication.targetOrganizationId, syndication.direction);
  } catch (error) {
    await markSyncFailedImpl(syndication.id, null, error instanceof Error ? error.message : 'Relation de fédération introuvable');
    throw error;
  }

  const targetInstanceUrl = await validateFederationTargetConnectionUrl(syndication.targetInstanceUrl || targetOrganization.instanceUrl);
  const sourceInstanceUrl = normalizeFederationInstanceUrl(sourceOrganization.instanceUrl) || getCurrentFederationInstanceUrl();

  if (!targetInstanceUrl || !isRemoteFederationInstance(targetInstanceUrl, sourceInstanceUrl, getCurrentFederationInstanceUrl())) {
    const updated = requireRow(
      await db.update(eventSyndications).set({
        syncStatus: FEDERATION_SYNC_STATUS.LOCAL,
        syncError: null,
        targetInstanceUrl: targetInstanceUrl ?? null,
        updatedAt: new Date(),
      }).where(eq(eventSyndications.id, syndication.id)).returning(),
    );
    return { kind: 'early' as const, result: { success: true, data: { skipped: true, reason: 'local_or_missing_target_instance', syndication: updated } } };
  }
  if (!relation.syncEnabled) {
    await markSyncFailedImpl(syndication.id, relation.id, 'La synchronisation est désactivée sur cette relation', targetInstanceUrl);
    return { kind: 'early' as const, result: { success: false, data: { skipped: true, reason: 'relation_sync_disabled' } } };
  }
  const outboundToken = await resolveOutboundFederationToken(relation, audit);
  if (!outboundToken) {
    await markSyncFailedImpl(syndication.id, relation.id, 'Jeton de fédération sortant manquant ou indéchiffrable sur la relation', targetInstanceUrl);
    return { kind: 'early' as const, result: { success: false, data: { skipped: true, reason: 'missing_outbound_federation_token' } } };
  }
  const payload = buildFederatedEventPayloadImpl({ syndication, event, sourceOrganization, targetOrganization });
  const endpoint = `${targetInstanceUrl}/api/federation/events/ingest`;
  const now = new Date();
  await db.update(eventSyndications).set({
    syncStatus: FEDERATION_SYNC_STATUS.PENDING,
    syncError: null,
    targetInstanceUrl,
    lastSyncAttemptAt: now,
    updatedAt: now,
  }).where(eq(eventSyndications.id, syndication.id));

  return { kind: 'ready' as const, syndicationId: syndication.id, relationId: relation.id, targetInstanceUrl, outboundToken, endpoint, payload };
}

export async function completeEventSyncImpl(
  ctx: { syndicationId: string; relationId: string; targetInstanceUrl: string; endpoint: string },
  responseText: string,
  audit: AuditFn,
) {
  const responseBody = parseJsonRecord(responseText);
  const dataObj = asPlainRecord(responseBody['data']);
  const remoteEventId = readStringField(dataObj, 'eventId') ?? readStringField(responseBody, 'eventId') ?? null;
  const remoteSyndicationId = readStringField(dataObj, 'syndicationId') ?? readStringField(responseBody, 'syndicationId') ?? null;
  const now = new Date();
  const updated = requireRow(
    await db.update(eventSyndications).set({
      syncStatus: FEDERATION_SYNC_STATUS.SYNCED,
      syncError: null,
      targetInstanceUrl: ctx.targetInstanceUrl,
      remoteEventId,
      remoteSyndicationId,
      lastSyncedAt: now,
      lastSyncAttemptAt: now,
      syncAttempts: sql`${eventSyndications.syncAttempts} + 1`,
      updatedAt: now,
    }).where(eq(eventSyndications.id, ctx.syndicationId)).returning(),
  );
  await db.update(organizationRelations).set({
    syncStatus: FEDERATION_SYNC_STATUS.SYNCED,
    lastSyncAt: now,
    updatedAt: now,
  }).where(eq(organizationRelations.id, ctx.relationId));
  audit({
    actorEmail: null,
    action: 'federation.events.sync',
    entityType: 'event_syndication',
    entityId: updated.id,
    organizationId: updated.targetOrganizationId,
    relationId: ctx.relationId,
    metadata: { endpoint: ctx.endpoint, remoteEventId: updated.remoteEventId, status: updated.status },
  });
  return { success: true, data: { endpoint: ctx.endpoint, response: responseBody, syndication: updated } };
}

export async function updateSyndicationImpl(
  id: string,
  data: unknown,
  audit: AuditFn,
  syncBestEffort: (id: string) => Promise<{ success: boolean; data: unknown }>,
  userEmail?: string,
) {
  try {
    const validated = updateEventSyndicationSchema.parse({ ...asPlainRecord(data), reviewedBy: userEmail });
    const status = validated.status;
    const includeInAgenda = validated.includeInAgenda ?? (status === SYNDICATION_STATUS.ACCEPTED || status === SYNDICATION_STATUS.AUTO_ACCEPTED ? true : undefined);
    const now = new Date();
    const updated = requireRow(
      await db.update(eventSyndications)
        .set({
          ...normalizeSyndicationDates(validated),
          ...(includeInAgenda !== undefined ? { includeInAgenda } : {}),
          ...(status ? { reviewedAt: now } : {}),
          updatedAt: now,
          lastSyncedAt: now,
        })
        .where(eq(eventSyndications.id, id))
        .returning(),
      'Syndication introuvable',
    );
    if (status === SYNDICATION_STATUS.ACCEPTED || status === SYNDICATION_STATUS.AUTO_ACCEPTED) {
      await db.update(events).set({
        federationStatus: updated.direction === SYNDICATION_DIRECTION.UPWARD
          ? FEDERATION_STATUS.ACCEPTED_BY_REGION
          : FEDERATION_STATUS.PUBLISHED_TO_SECTIONS,
        updatedAt: now,
      }).where(eq(events.id, updated.eventId));
    }
    audit({
      actorEmail: userEmail ?? null,
      action: 'federation.events.syndication.update',
      entityType: 'event_syndication',
      entityId: updated.id,
      organizationId: updated.targetOrganizationId,
      metadata: { status: updated.status, includeInAgenda: updated.includeInAgenda, eventId: updated.eventId },
    });
    const sync = await syncBestEffort(updated.id);
    return { success: true, data: updated, sync: sync.data };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

export async function getFederatedAgendaImpl(organizationId?: string) {
  const conditions: SQL[] = [eq(eventSyndications.includeInAgenda, true)];
  if (organizationId) {
    const organizationCondition = or(
      eq(eventSyndications.targetOrganizationId, organizationId),
      eq(eventSyndications.sourceOrganizationId, organizationId),
    );
    if (organizationCondition) conditions.push(organizationCondition);
  }
  const data = await db.select({
    syndicationId: eventSyndications.id,
    direction: eventSyndications.direction,
    status: eventSyndications.status,
    sourceOrganizationId: eventSyndications.sourceOrganizationId,
    targetOrganizationId: eventSyndications.targetOrganizationId,
    eventId: events.id,
    title: sql<string>`COALESCE(${eventSyndications.localTitleOverride}, ${events.title})`,
    description: sql<string | null>`COALESCE(${eventSyndications.localDescriptionOverride}, ${events.description})`,
    date: sql<Date>`COALESCE(${eventSyndications.localDateOverride}, ${events.date})`,
    location: events.location,
    sourceName: sql<string>`source_org.name`,
    targetName: sql<string>`target_org.name`,
  })
    .from(eventSyndications)
    .innerJoin(events, eq(eventSyndications.eventId, events.id))
    .leftJoin(sql`organizations AS source_org`, sql`${eventSyndications.sourceOrganizationId} = source_org.id`)
    .leftJoin(sql`organizations AS target_org`, sql`${eventSyndications.targetOrganizationId} = target_org.id`)
    .where(and(...conditions))
    .orderBy(sql`COALESCE(${eventSyndications.localDateOverride}, ${events.date})`);

  return { success: true, data };
}
