import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { and, asc, count, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '../../db';
import { logger } from '../../lib/logger';
import {
  EVENT_STATUS,
  FEDERATION_SYNC_STATUS,
  SYNDICATION_STATUS,
  eventSyndications,
  events,
  organizationNetworks,
  organizationRelations,
  organizations,
  surveyFormSyndications,
} from '../../../shared/schema';
import { AuditService } from '../audit/audit.service';
import {
  isAutoShareEventsToParentEnabledForRelation,
  normalizeFederationInstanceUrl,
  requestFederationTarget,
  safeCompareFederationRelationSecret,
  validateFederationTargetConnectionUrl,
} from './federation.utils';
import {
  type AuditFn,
  findOrganizationBySlugOrThrow,
  getCurrentSectionParentRelation,
  getRelationForSyndication,
  requireRow,
  resolveOutboundFederationToken,
} from './helpers/federation-schemas';
import {
  completeRelationHandshakeImpl,
  createNetworkImpl,
  createOrganizationImpl,
  createRelationImpl,
  getFederationSettingsImpl,
  getNetworksImpl,
  getOrganizationsImpl,
  getRelationsImpl,
  handshakeFederationRelationImpl,
  markRelationSyncFailedImpl,
  prepareRelationHandshakeImpl,
  rotateRelationTokenImpl,
  updateFederationSettingsImpl,
  updateNetworkImpl,
  updateOrganizationImpl,
  updateRelationImpl,
} from './helpers/federation-org.helper';
import {
  autoShareEventToParentImpl,
  completeEventSyncImpl,
  getFederatedAgendaImpl,
  getSyndicationsImpl,
  markSyncFailedImpl,
  prepareEventSyncImpl,
  proposeEventUpwardImpl,
  publishEventDownwardImpl,
  updateSyndicationImpl,
} from './helpers/federation-events.helper';
import {
  completeFormSyncImpl,
  getFederatedFormResponseSummaryImpl,
  getFormSyndicationsImpl,
  markFormSyncFailedImpl,
  prepareFormSyncImpl,
  proposeFormUpwardImpl,
  publishFormDownwardImpl,
  updateFormSyndicationImpl,
} from './helpers/federation-forms.helper';
import {
  ingestFederatedEventImpl,
  ingestFederatedFormImpl,
} from './helpers/federation-ingest.helper';

@Injectable()
export class FederationService {
  private federationSyncRunning = false;

  constructor(private readonly auditService?: AuditService) {}

  private readonly audit: AuditFn = (input) => {
    void this.auditService?.record(input);
  };

  async getOverview() {
    const networkCount = requireRow(await db.select({ count: count() }).from(organizationNetworks));
    const organizationCount = requireRow(await db.select({ count: count() }).from(organizations));
    const relationCount = requireRow(await db.select({ count: count() }).from(organizationRelations));
    const pendingUpward = requireRow(await db.select({ count: count() }).from(eventSyndications).where(and(
      eq(eventSyndications.direction, 'upward'),
      eq(eventSyndications.status, SYNDICATION_STATUS.PROPOSED),
    )));
    const pendingDownward = requireRow(await db.select({ count: count() }).from(eventSyndications).where(and(
      eq(eventSyndications.direction, 'downward'),
      eq(eventSyndications.status, SYNDICATION_STATUS.PROPOSED),
    )));
    const agendaItems = requireRow(await db.select({ count: count() }).from(eventSyndications).where(eq(eventSyndications.includeInAgenda, true)));
    const recentSyndications = await this.getSyndications({ limit: 8 });
    return {
      success: true,
      data: {
        counts: {
          networks: networkCount.count,
          organizations: organizationCount.count,
          relations: relationCount.count,
          pendingUpward: pendingUpward.count,
          pendingDownward: pendingDownward.count,
          agendaItems: agendaItems.count,
        },
        recentSyndications: recentSyndications.data,
      },
    };
  }

  getNetworks() { return getNetworksImpl(); }
  createNetwork(data: unknown) { return createNetworkImpl(data); }
  updateNetwork(id: string, data: unknown) { return updateNetworkImpl(id, data); }
  getOrganizations() { return getOrganizationsImpl(); }
  createOrganization(data: unknown) { return createOrganizationImpl(data); }
  updateOrganization(id: string, data: unknown) { return updateOrganizationImpl(id, data); }
  getRelations() { return getRelationsImpl(); }
  getFederationSettings() { return getFederationSettingsImpl(); }
  updateFederationSettings(data: unknown, userEmail?: string) { return updateFederationSettingsImpl(data, this.audit, userEmail); }
  createRelation(data: unknown, userEmail?: string) { return createRelationImpl(data, this.audit, userEmail); }
  updateRelation(id: string, data: unknown, userEmail?: string) { return updateRelationImpl(id, data, this.audit, userEmail); }
  rotateRelationToken(id: string, data: unknown, userEmail?: string) { return rotateRelationTokenImpl(id, data, this.audit, userEmail); }

  getSyndications(options?: Parameters<typeof getSyndicationsImpl>[0]) {
    return getSyndicationsImpl(options);
  }

  autoShareEventToParent(eventId: string, userEmail?: string) {
    return autoShareEventToParentImpl(eventId, this.audit, (id) => this.syncSyndicationBestEffort(id), userEmail);
  }

  proposeEventUpward(eventId: string, data: unknown, userEmail?: string) {
    return proposeEventUpwardImpl(eventId, data, this.audit, (id) => this.syncSyndicationBestEffort(id), userEmail);
  }

  publishEventDownward(eventId: string, data: unknown, userEmail?: string) {
    return publishEventDownwardImpl(eventId, data, this.audit, (id) => this.syncSyndicationBestEffort(id), userEmail);
  }

  async verifyFederationIngestContext(args: {
    token?: string;
    sourceOrganizationSlug: string;
    targetOrganizationSlug: string;
    direction: string;
    sourceInstanceUrl?: string | null;
  }) {
    const providedToken = args.token?.trim();
    if (!providedToken) throw new UnauthorizedException('Token de fédération manquant');

    const [sourceOrganization, targetOrganization] = await Promise.all([
      findOrganizationBySlugOrThrow(args.sourceOrganizationSlug, 'source'),
      findOrganizationBySlugOrThrow(args.targetOrganizationSlug, 'target'),
    ]);
    const relation = await getRelationForSyndication(sourceOrganization.id, targetOrganization.id, args.direction);
    if (!relation.syncEnabled) throw new ForbiddenException('Synchronisation désactivée sur cette relation');
    if (!safeCompareFederationRelationSecret(relation, providedToken)) {
      throw new UnauthorizedException('Token de fédération invalide');
    }
    const sourceInstanceUrl = normalizeFederationInstanceUrl(args.sourceInstanceUrl)
      || normalizeFederationInstanceUrl(sourceOrganization.instanceUrl);
    if (!sourceInstanceUrl) throw new BadRequestException('sourceInstanceUrl invalide');
    return { sourceOrganization, targetOrganization, relation, sourceInstanceUrl };
  }

  async getOutboundFederationTransport(args: {
    sourceOrganizationId: string;
    targetOrganizationId: string;
    direction: string;
  }) {
    const [targetOrganization] = await db.select().from(organizations).where(eq(organizations.id, args.targetOrganizationId)).limit(1);
    if (!targetOrganization) throw new NotFoundException('Organisation cible introuvable');
    const relation = await getRelationForSyndication(args.sourceOrganizationId, args.targetOrganizationId, args.direction);
    if (!relation.syncEnabled) throw new ForbiddenException('Synchronisation désactivée sur cette relation');
    const token = await resolveOutboundFederationToken(relation, this.audit);
    if (!token) throw new BadRequestException('Jeton de fédération sortant manquant ou indéchiffrable sur la relation');
    const targetInstanceUrl = await validateFederationTargetConnectionUrl(targetOrganization.instanceUrl);
    if (!targetInstanceUrl) throw new BadRequestException('URL d’instance cible invalide');
    return { relation, targetOrganization, targetInstanceUrl, token };
  }

  async syncSyndication(id: string) {
    const prepared = await prepareEventSyncImpl(id, this.audit);
    if (prepared.kind === 'early') return prepared.result;
    const { endpoint, outboundToken, payload, relationId, syndicationId, targetInstanceUrl } = prepared;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await requestFederationTarget(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Komuno-Federation-Token': outboundToken },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const responseText = await response.text();
      if (!response.ok) {
        const errorMessage = `HTTP ${response.status} ${response.statusText}: ${responseText.slice(0, 500)}`;
        await markSyncFailedImpl(syndicationId, relationId, errorMessage, targetInstanceUrl);
        return { success: false, data: { endpoint, status: response.status, error: errorMessage } };
      }
      return await completeEventSyncImpl({ syndicationId, relationId, targetInstanceUrl, endpoint }, responseText, this.audit);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue de synchronisation';
      await markSyncFailedImpl(syndicationId, relationId, errorMessage, targetInstanceUrl);
      return { success: false, data: { endpoint, error: errorMessage } };
    } finally {
      clearTimeout(timeout);
    }
  }

  private async syncSyndicationBestEffort(id: string) {
    try {
      return await this.syncSyndication(id);
    } catch (error) {
      logger.warn('[Federation] Synchronisation inter-instance échouée', {
        syndicationId: id,
        error: error instanceof Error ? error.message : error,
      });
      return { success: false, data: { error: error instanceof Error ? error.message : 'Erreur inconnue' } };
    }
  }

  getFormSyndications(options?: Parameters<typeof getFormSyndicationsImpl>[0]) {
    return getFormSyndicationsImpl(options);
  }

  proposeFormUpward(formId: string, data: unknown, userEmail?: string) {
    return proposeFormUpwardImpl(formId, data, this.audit, (id) => this.syncFormSyndicationBestEffort(id), userEmail);
  }

  publishFormDownward(formId: string, data: unknown, userEmail?: string) {
    return publishFormDownwardImpl(formId, data, this.audit, (id) => this.syncFormSyndicationBestEffort(id), userEmail);
  }

  updateFormSyndication(id: string, data: unknown, userEmail?: string) {
    return updateFormSyndicationImpl(id, data, this.audit, (idToSync) => this.syncFormSyndicationBestEffort(idToSync), userEmail);
  }

  revokeFormSyndication(id: string, userEmail?: string) {
    return this.updateFormSyndication(id, { status: SYNDICATION_STATUS.REVOKED }, userEmail);
  }

  async syncFormSyndication(id: string) {
    const prepared = await prepareFormSyncImpl(id, this.audit);
    if (prepared.kind === 'early') return prepared.result;
    const { endpoint, outboundToken, payload, relationId, syndicationId, targetInstanceUrl } = prepared;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await requestFederationTarget(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Komuno-Federation-Token': outboundToken },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const responseText = await response.text();
      if (!response.ok) {
        const errorMessage = `HTTP ${response.status} ${response.statusText}: ${responseText.slice(0, 500)}`;
        await markFormSyncFailedImpl(syndicationId, relationId, errorMessage, targetInstanceUrl);
        return { success: false, data: { endpoint, status: response.status, error: errorMessage } };
      }
      return await completeFormSyncImpl({ syndicationId, relationId, targetInstanceUrl, endpoint }, responseText, this.audit);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue de synchronisation formulaire';
      await markFormSyncFailedImpl(syndicationId, relationId, errorMessage, targetInstanceUrl);
      return { success: false, data: { endpoint, error: errorMessage } };
    } finally {
      clearTimeout(timeout);
    }
  }

  private async syncFormSyndicationBestEffort(id: string) {
    try {
      return await this.syncFormSyndication(id);
    } catch (error) {
      logger.warn('[Federation] Synchronisation formulaire inter-instance échouée', {
        syndicationId: id,
        error: error instanceof Error ? error.message : error,
      });
      return { success: false, data: { error: error instanceof Error ? error.message : 'Erreur inconnue' } };
    }
  }

  getFederatedFormResponseSummary(formId: string) {
    return getFederatedFormResponseSummaryImpl(formId);
  }

  async syncRelationHandshake(relationId: string) {
    const prepared = await prepareRelationHandshakeImpl(relationId, this.audit);
    if (prepared.kind === 'early') return prepared.result;
    const { endpoint, outboundToken, payload } = prepared;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await requestFederationTarget(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Komuno-Federation-Token': outboundToken },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const responseText = await response.text();
      if (!response.ok) {
        const errorMessage = `HTTP ${response.status} ${response.statusText}: ${responseText.slice(0, 500)}`;
        await markRelationSyncFailedImpl(relationId, errorMessage);
        return { success: false, data: { endpoint, status: response.status, error: errorMessage } };
      }
      return await completeRelationHandshakeImpl(relationId, endpoint, responseText);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue de handshake fédération';
      await markRelationSyncFailedImpl(relationId, errorMessage);
      return { success: false, data: { endpoint, error: errorMessage } };
    } finally {
      clearTimeout(timeout);
    }
  }

  private async syncRelationHandshakeBestEffort(relationId: string) {
    try {
      return await this.syncRelationHandshake(relationId);
    } catch (error) {
      logger.warn('[Federation] Handshake relation inter-instance échoué', {
        relationId,
        error: error instanceof Error ? error.message : error,
      });
      return { success: false, data: { relationId, error: error instanceof Error ? error.message : 'Erreur inconnue' } };
    }
  }

  private async syncActiveRelationHandshakes() {
    const relations = await db.select({ id: organizationRelations.id })
      .from(organizationRelations)
      .where(and(eq(organizationRelations.status, 'active'), eq(organizationRelations.syncEnabled, true)));
    const results = [];
    for (const relation of relations) {
      results.push(await this.syncRelationHandshakeBestEffort(relation.id));
    }
    return results.map((result) => result.data);
  }

  private async autoShareEligibleEventsToParent(userEmail?: string) {
    const currentRelation = await getCurrentSectionParentRelation();
    if (!currentRelation || !isAutoShareEventsToParentEnabledForRelation(currentRelation.relation)) return [];
    const localEvents = await db.select({ id: events.id })
      .from(events)
      .where(and(
        sql`${events.date} > NOW()`,
        eq(events.status, EVENT_STATUS.PUBLISHED),
        eq(events.isFederatedCopy, false),
        or(eq(events.organizationId, currentRelation.childOrganization.id), sql`${events.organizationId} IS NULL`),
      ))
      .orderBy(asc(events.date))
      .limit(100);
    const results = [];
    for (const event of localEvents) {
      results.push(await this.autoShareEventToParent(event.id, userEmail ?? 'auto-share-cron'));
    }
    return results.map((result) => result.data);
  }

  private async retryPendingSyndications() {
    const syndications = await db.select({ id: eventSyndications.id })
      .from(eventSyndications)
      .where(and(
        inArray(eventSyndications.syncStatus, [FEDERATION_SYNC_STATUS.PENDING, FEDERATION_SYNC_STATUS.FAILED]),
        sql`${eventSyndications.syncAttempts} < 10`,
      ))
      .orderBy(asc(eventSyndications.updatedAt))
      .limit(25);
    const results = [];
    for (const syndication of syndications) {
      results.push(await this.syncSyndicationBestEffort(syndication.id));
    }
    return results.map((result) => result.data);
  }

  private async retryPendingFormSyndications() {
    const syndications = await db.select({ id: surveyFormSyndications.id })
      .from(surveyFormSyndications)
      .where(and(
        inArray(surveyFormSyndications.syncStatus, [FEDERATION_SYNC_STATUS.PENDING, FEDERATION_SYNC_STATUS.FAILED]),
        sql`${surveyFormSyndications.syncAttempts} < 10`,
      ))
      .orderBy(asc(surveyFormSyndications.updatedAt))
      .limit(25);
    const results = [];
    for (const syndication of syndications) {
      results.push(await this.syncFormSyndicationBestEffort(syndication.id));
    }
    return results.map((result) => result.data);
  }

  async syncFederationNow(options?: { autoShareBackfill?: boolean | undefined; actorEmail?: string | undefined }) {
    const relations = await this.syncActiveRelationHandshakes();
    const autoShared = options?.autoShareBackfill ? await this.autoShareEligibleEventsToParent(options.actorEmail) : [];
    const syndications = await this.retryPendingSyndications();
    const formSyndications = await this.retryPendingFormSyndications();
    const data = { relations, autoShared, syndications, formSyndications, syncedAt: new Date().toISOString() };
    this.audit({
      actorEmail: options?.actorEmail ?? null,
      action: options?.autoShareBackfill ? 'federation.sync.backfill' : 'federation.sync.run',
      entityType: 'federation',
      metadata: {
        relations: relations.length,
        autoShared: autoShared.length,
        syndications: syndications.length,
        formSyndications: formSyndications.length,
        autoShareBackfill: Boolean(options?.autoShareBackfill),
      },
    });
    return { success: true, data };
  }

  @Cron('*/5 * * * *', { name: 'federation-sync', timeZone: 'Europe/Paris' })
  async runFederationSyncCron() {
    if (process.env['FEDERATION_SYNC_CRON_DISABLED'] === 'true') return;
    if (this.federationSyncRunning) return;
    this.federationSyncRunning = true;
    try {
      const result = await this.syncFederationNow();
      logger.info('[Federation] Synchronisation planifiée terminée', {
        relations: result.data.relations.length,
        autoShared: result.data.autoShared.length,
        syndications: result.data.syndications.length,
        formSyndications: result.data.formSyndications.length,
      });
    } catch (error) {
      logger.warn('[Federation] Synchronisation planifiée échouée', { error: error instanceof Error ? error.message : error });
    } finally {
      this.federationSyncRunning = false;
    }
  }

  handshakeFederationRelation(data: unknown, token?: string) {
    return handshakeFederationRelationImpl(data, token);
  }

  ingestFederatedEvent(data: unknown, token?: string) {
    return ingestFederatedEventImpl(data, token);
  }

  ingestFederatedForm(data: unknown, token?: string) {
    return ingestFederatedFormImpl(data, this.audit, token);
  }

  updateSyndication(id: string, data: unknown, userEmail?: string) {
    return updateSyndicationImpl(id, data, this.audit, (idToSync) => this.syncSyndicationBestEffort(idToSync), userEmail);
  }

  revokeSyndication(id: string, userEmail?: string) {
    return this.updateSyndication(id, { status: SYNDICATION_STATUS.REVOKED, includeInAgenda: false }, userEmail);
  }

  getFederatedAgenda(organizationId?: string) {
    return getFederatedAgendaImpl(organizationId);
  }
}
