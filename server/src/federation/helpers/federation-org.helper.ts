import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../../db';
import { hasErrorCode } from '../../common/utils/error-utils';
import { logger } from '../../../lib/logger';
import {
  FEDERATION_SYNC_STATUS,
  insertOrganizationNetworkSchema,
  insertOrganizationRelationSchema,
  insertOrganizationSchema,
  organizationNetworks,
  organizationRelations,
  organizations,
  updateOrganizationNetworkSchema,
  updateOrganizationRelationSchema,
  updateOrganizationSchema,
} from '../../../../shared/schema';
import {
  AUTO_SHARE_EVENTS_TO_PARENT_PERMISSION,
  federationRelationPermissions,
  getCurrentFederationInstanceUrl,
  isAutoShareEventsToParentEnabledForRelation,
  normalizeFederationInstanceUrl,
  safeCompareFederationRelationSecret,
  validateFederationTargetConnectionUrl,
  withoutFederationRelationSecret,
} from '../federation.utils';
import {
  asPlainRecord,
  type AuditFn,
  federatedRelationHandshakeSchema,
  type FederatedRelationHandshakePayload,
  federationSettingsSchema,
  findOrganizationBySlugOrThrow,
  getCurrentSectionParentRelation,
  getOrganizationOrThrow,
  getRemoteInstanceUrlForRelation,
  handleFederationZodError,
  isPlainRecord,
  normalizeRelationDates,
  parseJsonRecord,
  readStringField,
  relationTokenPatch,
  requireRow,
  resolveOutboundFederationToken,
} from './federation-schemas';

export async function getNetworksImpl() {
  const data = await db.select().from(organizationNetworks).orderBy(asc(organizationNetworks.name));
  return { success: true, data };
}

export async function createNetworkImpl(data: unknown) {
  try {
    const validated = insertOrganizationNetworkSchema.parse(data);
    const created = requireRow(await db.insert(organizationNetworks).values(validated).returning());
    return { success: true, data: created };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Un réseau avec ce slug existe déjà');
    return handleFederationZodError(error);
  }
}

export async function updateNetworkImpl(id: string, data: unknown) {
  try {
    const validated = updateOrganizationNetworkSchema.parse(data);
    const updated = requireRow(
      await db.update(organizationNetworks)
        .set({ ...validated, updatedAt: new Date() })
        .where(eq(organizationNetworks.id, id))
        .returning(),
      'Réseau introuvable',
    );
    return { success: true, data: updated };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

export async function getOrganizationsImpl() {
  const data = await db.select({
    id: organizations.id,
    networkId: organizations.networkId,
    parentOrganizationId: organizations.parentOrganizationId,
    slug: organizations.slug,
    name: organizations.name,
    type: organizations.type,
    domain: organizations.domain,
    instanceUrl: organizations.instanceUrl,
    brandingConfigId: organizations.brandingConfigId,
    isActive: organizations.isActive,
    createdAt: organizations.createdAt,
    updatedAt: organizations.updatedAt,
    networkName: organizationNetworks.name,
    parentName: sql<string | null>`parent_org.name`,
  })
    .from(organizations)
    .leftJoin(organizationNetworks, eq(organizations.networkId, organizationNetworks.id))
    .leftJoin(sql`organizations AS parent_org`, sql`${organizations.parentOrganizationId} = parent_org.id`)
    .orderBy(asc(organizations.type), asc(organizations.name));

  return { success: true, data };
}

export async function createOrganizationImpl(data: unknown) {
  try {
    const validated = insertOrganizationSchema.parse(data);
    const created = requireRow(await db.insert(organizations).values(validated).returning());
    return { success: true, data: created };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Une organisation avec ce slug existe déjà');
    return handleFederationZodError(error);
  }
}

export async function updateOrganizationImpl(id: string, data: unknown) {
  try {
    const validated = updateOrganizationSchema.parse(data);
    const updated = requireRow(
      await db.update(organizations)
        .set({ ...validated, updatedAt: new Date() })
        .where(eq(organizations.id, id))
        .returning(),
      'Organisation introuvable',
    );
    return { success: true, data: updated };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

export async function getRelationsImpl() {
  const data = await db.select({
    id: organizationRelations.id,
    fromOrganizationId: organizationRelations.fromOrganizationId,
    toOrganizationId: organizationRelations.toOrganizationId,
    relationType: organizationRelations.relationType,
    status: organizationRelations.status,
    permissions: organizationRelations.permissions,
    syncEnabled: organizationRelations.syncEnabled,
    lastSyncAt: organizationRelations.lastSyncAt,
    syncStatus: organizationRelations.syncStatus,
    hasFederationToken: sql<boolean>`(${organizationRelations.federationToken} IS NOT NULL OR ${organizationRelations.federationTokenHash} IS NOT NULL)`,
    hasOutboundFederationToken: sql<boolean>`(${organizationRelations.federationToken} IS NOT NULL OR ${organizationRelations.federationTokenEncrypted} IS NOT NULL)`,
    federationTokenFingerprint: organizationRelations.federationTokenFingerprint,
    federationTokenRotatedAt: organizationRelations.federationTokenRotatedAt,
    federationTokenEncryptedAt: organizationRelations.federationTokenEncryptedAt,
    createdAt: organizationRelations.createdAt,
    updatedAt: organizationRelations.updatedAt,
    fromName: sql<string>`from_org.name`,
    toName: sql<string>`to_org.name`,
    fromType: sql<string>`from_org.type`,
    toType: sql<string>`to_org.type`,
  })
    .from(organizationRelations)
    .leftJoin(sql`organizations AS from_org`, sql`${organizationRelations.fromOrganizationId} = from_org.id`)
    .leftJoin(sql`organizations AS to_org`, sql`${organizationRelations.toOrganizationId} = to_org.id`)
    .orderBy(desc(organizationRelations.createdAt));
  return { success: true, data };
}

export async function getFederationSettingsImpl() {
  const currentRelation = await getCurrentSectionParentRelation();
  if (!currentRelation) {
    return {
      success: true,
      data: {
        canConfigureAutoShare: false,
        autoShareEventsToParent: false,
        reason: 'no_current_section_parent_relation',
      },
    };
  }
  const { relation, parentOrganization, childOrganization } = currentRelation;
  return {
    success: true,
    data: {
      canConfigureAutoShare: true,
      autoShareEventsToParent: isAutoShareEventsToParentEnabledForRelation(relation),
      relation: {
        ...withoutFederationRelationSecret(relation),
        parentName: parentOrganization.name,
        childName: childOrganization.name,
        parentSlug: parentOrganization.slug,
        childSlug: childOrganization.slug,
      },
    },
  };
}

export async function updateFederationSettingsImpl(data: unknown, audit: AuditFn, userEmail?: string) {
  try {
    const validated = federationSettingsSchema.parse(data);
    const currentRelation = await getCurrentSectionParentRelation();
    if (!currentRelation) {
      throw new BadRequestException('Aucun lien mère-fille actif ne correspond à cette instance section');
    }
    const permissions = {
      ...federationRelationPermissions(currentRelation.relation),
      [AUTO_SHARE_EVENTS_TO_PARENT_PERMISSION]: validated.autoShareEventsToParent,
    };
    const updated = requireRow(
      await db.update(organizationRelations).set({
        permissions,
        updatedAt: new Date(),
      }).where(eq(organizationRelations.id, currentRelation.relation.id)).returning(),
    );
    audit({
      actorEmail: userEmail ?? null,
      action: 'federation.settings.update',
      entityType: 'organization_relation',
      entityId: updated.id,
      relationId: updated.id,
      metadata: { autoShareEventsToParent: validated.autoShareEventsToParent },
    });
    return {
      success: true,
      data: {
        canConfigureAutoShare: true,
        autoShareEventsToParent: isAutoShareEventsToParentEnabledForRelation(updated),
        relation: withoutFederationRelationSecret(updated),
      },
    };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

export async function createRelationImpl(data: unknown, audit: AuditFn, userEmail?: string) {
  try {
    const validated = normalizeRelationDates(insertOrganizationRelationSchema.parse(data));
    if (validated.fromOrganizationId === validated.toOrganizationId) {
      throw new BadRequestException('Une organisation ne peut pas être liée à elle-même');
    }
    await Promise.all([
      getOrganizationOrThrow(validated.fromOrganizationId),
      getOrganizationOrThrow(validated.toOrganizationId),
    ]);
    const rawPermissions = isPlainRecord(validated.permissions) ? validated.permissions : {};
    const permissions = {
      ...rawPermissions,
      [AUTO_SHARE_EVENTS_TO_PARENT_PERMISSION]: rawPermissions[AUTO_SHARE_EVENTS_TO_PARENT_PERMISSION] ?? true,
    };
    const { federationToken, ...relationData } = validated;
    const created = requireRow(
      await db.insert(organizationRelations).values({
        ...relationData,
        ...relationTokenPatch(federationToken),
        permissions,
      }).returning(),
    );
    audit({
      actorEmail: userEmail ?? null,
      action: 'federation.relation.create',
      entityType: 'organization_relation',
      entityId: created.id,
      relationId: created.id,
      metadata: {
        fromOrganizationId: created.fromOrganizationId,
        toOrganizationId: created.toOrganizationId,
        relationType: created.relationType,
        syncEnabled: created.syncEnabled,
        tokenRotated: Boolean(federationToken),
        tokenFingerprint: created.federationTokenFingerprint,
      },
    });
    return { success: true, data: withoutFederationRelationSecret(created) };
  } catch (error) {
    if (hasErrorCode(error, '23505')) throw new ConflictException('Cette relation existe déjà');
    return handleFederationZodError(error);
  }
}

export async function updateRelationImpl(id: string, data: unknown, audit: AuditFn, userEmail?: string) {
  try {
    const validated = normalizeRelationDates(updateOrganizationRelationSchema.parse(data));
    const { federationToken, ...relationPatch } = validated;
    const updated = requireRow(
      await db.update(organizationRelations)
        .set({
          ...relationPatch,
          ...relationTokenPatch(federationToken),
          updatedAt: new Date(),
        })
        .where(eq(organizationRelations.id, id))
        .returning(),
      'Relation introuvable',
    );
    audit({
      actorEmail: userEmail ?? null,
      action: federationToken !== undefined ? 'federation.relation.update_token' : 'federation.relation.update',
      entityType: 'organization_relation',
      entityId: updated.id,
      relationId: updated.id,
      metadata: {
        changedFields: Object.keys(relationPatch).filter((key) => key !== 'federationToken'),
        tokenRotated: federationToken !== undefined,
        tokenFingerprint: updated.federationTokenFingerprint,
      },
    });
    return { success: true, data: withoutFederationRelationSecret(updated) };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

export async function rotateRelationTokenImpl(id: string, data: unknown, audit: AuditFn, userEmail?: string) {
  const [current] = await db.select().from(organizationRelations).where(eq(organizationRelations.id, id)).limit(1);
  if (!current) throw new NotFoundException('Relation introuvable');

  const body = asPlainRecord(data);
  const token = readStringField(body, 'federationToken')?.trim();
  if (!token || token.length < 16 || token.length > 512) {
    throw new BadRequestException('Un nouveau jeton de 16 à 512 caractères est requis. Il sera chiffré et ne sera pas ré-affiché.');
  }

  const patch = relationTokenPatch(token);
  const updated = requireRow(
    await db.update(organizationRelations)
      .set({
        ...patch,
        syncStatus: FEDERATION_SYNC_STATUS.IDLE,
        updatedAt: new Date(),
      })
      .where(eq(organizationRelations.id, id))
      .returning(),
  );

  audit({
    actorEmail: userEmail ?? null,
    action: 'federation.token.replace',
    entityType: 'organization_relation',
    entityId: updated.id,
    relationId: updated.id,
    metadata: {
      tokenFingerprint: updated.federationTokenFingerprint,
      tokenLength: token.length,
      encrypted: Boolean(updated.federationTokenEncrypted),
      fromOrganizationId: updated.fromOrganizationId,
      toOrganizationId: updated.toOrganizationId,
      relationType: updated.relationType,
    },
  });

  return {
    success: true,
    data: {
      relation: withoutFederationRelationSecret(updated),
      tokenLength: token.length,
      tokenFingerprint: updated.federationTokenFingerprint,
      tokenDisplayed: false,
      warning: 'Jeton remplacé et stocké chiffré. Le secret brut n’est jamais renvoyé ; vérifiez uniquement longueur/fingerprint.',
    },
  };
}

export async function markRelationSyncFailedImpl(relationId: string, error: string) {
  logger.warn('[Federation] Handshake relation échoué', { relationId, error });
  await db.update(organizationRelations).set({
    syncStatus: FEDERATION_SYNC_STATUS.FAILED,
    updatedAt: new Date(),
  }).where(eq(organizationRelations.id, relationId));
}

export async function prepareRelationHandshakeImpl(relationId: string, audit: AuditFn) {
  const [relation] = await db.select().from(organizationRelations).where(eq(organizationRelations.id, relationId)).limit(1);
  if (!relation) throw new NotFoundException('Relation de fédération introuvable');

  const [fromOrganization, toOrganization] = await Promise.all([
    getOrganizationOrThrow(relation.fromOrganizationId),
    getOrganizationOrThrow(relation.toOrganizationId),
  ]);
  if (relation.status !== 'active') {
    return { kind: 'early' as const, result: { success: true, data: { skipped: true, reason: 'relation_inactive', relationId } } };
  }
  if (!relation.syncEnabled) {
    return { kind: 'early' as const, result: { success: true, data: { skipped: true, reason: 'relation_sync_disabled', relationId } } };
  }
  const outboundToken = await resolveOutboundFederationToken(relation, audit);
  if (!outboundToken) {
    await markRelationSyncFailedImpl(relation.id, 'Jeton de fédération sortant manquant ou indéchiffrable sur la relation');
    return { kind: 'early' as const, result: { success: false, data: { skipped: true, reason: 'missing_outbound_federation_token', relationId } } };
  }
  const remoteInstanceUrl = await validateFederationTargetConnectionUrl(getRemoteInstanceUrlForRelation(fromOrganization, toOrganization));
  if (!remoteInstanceUrl) {
    const updated = requireRow(
      await db.update(organizationRelations).set({
        syncStatus: FEDERATION_SYNC_STATUS.LOCAL,
        updatedAt: new Date(),
      }).where(eq(organizationRelations.id, relation.id)).returning(),
    );
    return {
      kind: 'early' as const,
      result: { success: true, data: { skipped: true, reason: 'local_or_missing_remote_instance', relation: withoutFederationRelationSecret(updated) } },
    };
  }
  const payload: FederatedRelationHandshakePayload = {
    protocolVersion: 1,
    senderInstanceUrl: getCurrentFederationInstanceUrl(),
    sentAt: new Date().toISOString(),
    relation: {
      fromOrganizationSlug: fromOrganization.slug,
      toOrganizationSlug: toOrganization.slug,
      relationType: relation.relationType,
    },
  };
  await db.update(organizationRelations).set({
    syncStatus: FEDERATION_SYNC_STATUS.PENDING,
    updatedAt: new Date(),
  }).where(eq(organizationRelations.id, relation.id));

  return {
    kind: 'ready' as const,
    relationId: relation.id,
    outboundToken,
    endpoint: `${remoteInstanceUrl}/api/federation/relations/handshake`,
    payload,
  };
}

export async function completeRelationHandshakeImpl(relationId: string, endpoint: string, responseText: string) {
  const responseBody = parseJsonRecord(responseText);
  const now = new Date();
  const updated = requireRow(
    await db.update(organizationRelations).set({
      syncStatus: FEDERATION_SYNC_STATUS.SYNCED,
      lastSyncAt: now,
      updatedAt: now,
    }).where(eq(organizationRelations.id, relationId)).returning(),
  );
  return { success: true, data: { endpoint, response: responseBody, relation: withoutFederationRelationSecret(updated) } };
}

export async function handshakeFederationRelationImpl(data: unknown, token?: string) {
  try {
    const providedToken = token?.trim();
    if (!providedToken) throw new UnauthorizedException('Token de fédération manquant');
    const payload = federatedRelationHandshakeSchema.parse(data);

    const [fromOrganization, toOrganization] = await Promise.all([
      findOrganizationBySlugOrThrow(payload.relation.fromOrganizationSlug, 'source'),
      findOrganizationBySlugOrThrow(payload.relation.toOrganizationSlug, 'target'),
    ]);
    if (payload.senderInstanceUrl) {
      const sender = normalizeFederationInstanceUrl(payload.senderInstanceUrl);
      const allowedSenders = [
        normalizeFederationInstanceUrl(fromOrganization.instanceUrl),
        normalizeFederationInstanceUrl(toOrganization.instanceUrl),
      ];
      if (sender && !allowedSenders.includes(sender)) {
        throw new BadRequestException(`Instance émettrice non liée à cette relation : ${payload.senderInstanceUrl}`);
      }
    }
    const conditions = [
      eq(organizationRelations.fromOrganizationId, fromOrganization.id),
      eq(organizationRelations.toOrganizationId, toOrganization.id),
      eq(organizationRelations.status, 'active'),
    ];
    if (payload.relation.relationType) {
      conditions.push(eq(organizationRelations.relationType, payload.relation.relationType));
    }
    const [relation] = await db.select().from(organizationRelations).where(and(...conditions)).limit(1);
    if (!relation) throw new BadRequestException('Relation de fédération active introuvable pour ce handshake');
    if (!relation.syncEnabled) throw new ForbiddenException('Synchronisation désactivée sur cette relation');
    if (!safeCompareFederationRelationSecret(relation, providedToken)) {
      throw new UnauthorizedException('Token de fédération invalide');
    }
    const now = new Date();
    const updated = requireRow(
      await db.update(organizationRelations).set({
        syncStatus: FEDERATION_SYNC_STATUS.SYNCED,
        lastSyncAt: now,
        updatedAt: now,
      }).where(eq(organizationRelations.id, relation.id)).returning(),
    );
    return {
      success: true,
      data: {
        relation: withoutFederationRelationSecret(updated),
        receivedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return handleFederationZodError(error);
  }
}
