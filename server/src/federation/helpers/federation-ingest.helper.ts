import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { db } from '../../../db';
import {
  EVENT_STATUS,
  FEDERATION_STATUS,
  FEDERATION_SYNC_STATUS,
  FEDERATION_VISIBILITY,
  SURVEY_FORM_STATUS,
  SYNDICATION_STATUS,
  eventSyndications,
  events,
  organizationRelations,
  surveyFormResponseSummaries,
  surveyFormSyndications,
  surveyForms,
  surveyQuestions,
} from '../../../../shared/schema';
import {
  getCurrentFederationInstanceUrl,
  normalizeFederationInstanceUrl,
  safeCompareFederationRelationSecret,
} from '../federation.utils';
import {
  ALLOWED_EVENT_STATUSES,
  type AuditFn,
  type FederatedEventPayload,
  type FederatedFormPayload,
  ensureUniqueFederatedFormSlug,
  federatedEventPayloadSchema,
  federatedFormPayloadSchema,
  findOrganizationBySlugOrThrow,
  getRelationForSyndication,
  handleFederationZodError,
  requireRow,
} from './federation-schemas';

export function statusForReceivedEvent(payload: FederatedEventPayload): typeof EVENT_STATUS[keyof typeof EVENT_STATUS] {
  if (payload.status === SYNDICATION_STATUS.REVOKED) return EVENT_STATUS.CANCELLED;
  if (payload.status === SYNDICATION_STATUS.REJECTED) return EVENT_STATUS.DRAFT;
  if (payload.includeInAgenda || payload.status === SYNDICATION_STATUS.ACCEPTED || payload.status === SYNDICATION_STATUS.AUTO_ACCEPTED) {
    const matched = ALLOWED_EVENT_STATUSES.find((status) => status === payload.event.status);
    return matched ?? EVENT_STATUS.PUBLISHED;
  }
  return EVENT_STATUS.DRAFT;
}

export async function ingestFederatedEventImpl(data: unknown, token?: string) {
  try {
    const providedToken = token?.trim();
    if (!providedToken) throw new UnauthorizedException('Token de fédération manquant');
    const payload = federatedEventPayloadSchema.parse(data);

    const [sourceOrganization, targetOrganization] = await Promise.all([
      findOrganizationBySlugOrThrow(payload.sourceOrganization.slug, 'source'),
      findOrganizationBySlugOrThrow(payload.targetOrganization.slug, 'target'),
    ]);
    const relation = await getRelationForSyndication(sourceOrganization.id, targetOrganization.id, payload.direction);
    if (!relation.syncEnabled) throw new ForbiddenException('Synchronisation désactivée sur cette relation');
    if (!safeCompareFederationRelationSecret(relation, providedToken)) {
      throw new UnauthorizedException('Token de fédération invalide');
    }
    const sourceInstanceUrl = normalizeFederationInstanceUrl(payload.sourceInstanceUrl);
    if (!sourceInstanceUrl) throw new BadRequestException('sourceInstanceUrl invalide');

    const now = new Date();
    const eventValues = {
      title: payload.event.title,
      description: payload.event.description ?? null,
      date: new Date(payload.event.date),
      location: payload.event.location ?? null,
      maxParticipants: payload.event.maxParticipants ?? null,
      helloAssoLink: payload.event.helloAssoLink ?? null,
      enableExternalRedirect: payload.event.enableExternalRedirect ?? false,
      externalRedirectUrl: payload.event.externalRedirectUrl ?? null,
      showInscriptionsCount: payload.event.showInscriptionsCount ?? true,
      showAvailableSeats: payload.event.showAvailableSeats ?? true,
      allowUnsubscribe: payload.event.allowUnsubscribe ?? false,
      redUnsubscribeButton: payload.event.redUnsubscribeButton ?? false,
      buttonMode: payload.event.buttonMode ?? 'subscribe',
      customButtonText: payload.event.customButtonText ?? null,
      organizationId: targetOrganization.id,
      originOrganizationId: sourceOrganization.id,
      sourceEventId: payload.event.id,
      sourceInstanceUrl,
      federationVisibility: FEDERATION_VISIBILITY.SELECTED_ORGANIZATIONS,
      federationStatus: FEDERATION_STATUS.IMPORTED,
      isFederatedCopy: true,
      status: statusForReceivedEvent(payload),
      updatedAt: now,
    };
    const [existingEvent] = await db.select().from(events).where(and(
      eq(events.sourceInstanceUrl, sourceInstanceUrl),
      eq(events.sourceEventId, payload.event.id),
    )).limit(1);

    const localEvent = requireRow(
      existingEvent
        ? await db.update(events).set(eventValues).where(eq(events.id, existingEvent.id)).returning()
        : await db.insert(events).values({ ...eventValues, createdAt: now }).returning(),
    );

    const [existingSyndication] = await db.select().from(eventSyndications).where(and(
      eq(eventSyndications.eventId, localEvent.id),
      eq(eventSyndications.sourceOrganizationId, sourceOrganization.id),
      eq(eventSyndications.targetOrganizationId, targetOrganization.id),
    )).limit(1);

    const syndicationValues = {
      eventId: localEvent.id,
      sourceOrganizationId: sourceOrganization.id,
      targetOrganizationId: targetOrganization.id,
      direction: payload.direction,
      status: payload.status,
      includeInAgenda: payload.includeInAgenda,
      targetInstanceUrl: normalizeFederationInstanceUrl(payload.targetOrganization.instanceUrl) ?? getCurrentFederationInstanceUrl(),
      remoteEventId: payload.event.id,
      remoteSyndicationId: payload.sourceSyndicationId ?? null,
      syncStatus: FEDERATION_SYNC_STATUS.RECEIVED,
      syncError: null,
      lastSyncedAt: now,
      updatedAt: now,
    };

    const localSyndication = requireRow(
      existingSyndication
        ? await db.update(eventSyndications).set(syndicationValues).where(eq(eventSyndications.id, existingSyndication.id)).returning()
        : await db.insert(eventSyndications).values({ ...syndicationValues, createdAt: now }).returning(),
    );
    await db.update(organizationRelations).set({
      syncStatus: FEDERATION_SYNC_STATUS.RECEIVED,
      lastSyncAt: now,
      updatedAt: now,
    }).where(eq(organizationRelations.id, relation.id));

    return {
      success: true,
      data: {
        eventId: localEvent.id,
        syndicationId: localSyndication.id,
        status: localSyndication.status,
        createdEvent: !existingEvent,
      },
    };
  } catch (error) {
    return handleFederationZodError(error);
  }
}

function statusForReceivedForm(payload: FederatedFormPayload) {
  if (payload.status === SYNDICATION_STATUS.REVOKED) return SURVEY_FORM_STATUS.CLOSED;
  if (
    (payload.status === SYNDICATION_STATUS.ACCEPTED || payload.status === SYNDICATION_STATUS.AUTO_ACCEPTED)
    && payload.form.status === SURVEY_FORM_STATUS.PUBLISHED
  ) {
    return SURVEY_FORM_STATUS.PUBLISHED;
  }
  return SURVEY_FORM_STATUS.DRAFT;
}

export async function ingestFederatedFormImpl(data: unknown, audit: AuditFn, token?: string) {
  try {
    const providedToken = token?.trim();
    if (!providedToken) throw new UnauthorizedException('Token de fédération manquant');
    const payload = federatedFormPayloadSchema.parse(data);

    const [sourceOrganization, targetOrganization] = await Promise.all([
      findOrganizationBySlugOrThrow(payload.sourceOrganization.slug, 'source'),
      findOrganizationBySlugOrThrow(payload.targetOrganization.slug, 'target'),
    ]);
    const relation = await getRelationForSyndication(sourceOrganization.id, targetOrganization.id, payload.direction);
    if (!relation.syncEnabled) throw new ForbiddenException('Synchronisation désactivée sur cette relation');
    if (!safeCompareFederationRelationSecret(relation, providedToken)) {
      throw new UnauthorizedException('Token de fédération invalide');
    }
    const sourceInstanceUrl = normalizeFederationInstanceUrl(payload.sourceInstanceUrl);
    if (!sourceInstanceUrl) throw new BadRequestException('sourceInstanceUrl invalide');

    const [existingForm] = await db.select().from(surveyForms).where(and(
      eq(surveyForms.sourceInstanceUrl, sourceInstanceUrl),
      eq(surveyForms.sourceFormId, payload.form.id),
    )).limit(1);

    const localSlug = existingForm?.slug ?? await ensureUniqueFederatedFormSlug(payload.form.slug);
    const receivedStatus = statusForReceivedForm(payload);
    const now = new Date();
    const formValues = {
      slug: localSlug,
      title: payload.form.title,
      description: payload.form.description ?? null,
      status: receivedStatus,
      version: payload.form.version,
      organizationId: targetOrganization.id,
      originOrganizationId: sourceOrganization.id,
      sourceFormId: payload.form.id,
      sourceInstanceUrl,
      federationVisibility: FEDERATION_VISIBILITY.SELECTED_ORGANIZATIONS,
      federationStatus: FEDERATION_STATUS.IMPORTED,
      isFederatedCopy: true,
      canonicalFormId: null,
      collectRespondentInfo: payload.form.collectRespondentInfo,
      allowMultipleSubmissions: payload.form.allowMultipleSubmissions,
      successMessage: payload.form.successMessage ?? null,
      requireConsent: payload.form.requireConsent,
      consentText: payload.form.consentText ?? null,
      retentionDays: payload.form.retentionDays ?? null,
      expiresAt: payload.form.expiresAt ? new Date(payload.form.expiresAt) : null,
      publishedAt: receivedStatus === SURVEY_FORM_STATUS.PUBLISHED ? now : null,
      closedAt: receivedStatus === SURVEY_FORM_STATUS.CLOSED ? now : null,
      updatedAt: now,
    };

    const [localForm, localSyndication] = await db.transaction(async (tx) => {
      const form = requireRow(
        existingForm
          ? await tx.update(surveyForms).set(formValues).where(eq(surveyForms.id, existingForm.id)).returning()
          : await tx.insert(surveyForms).values({ ...formValues, createdAt: now }).returning(),
      );
      await tx.delete(surveyQuestions).where(eq(surveyQuestions.formId, form.id));
      if (payload.form.questions.length > 0) {
        await tx.insert(surveyQuestions).values(payload.form.questions.map((question, index) => ({
          id: question.id,
          formId: form.id,
          label: question.label,
          description: question.description ?? null,
          type: question.type,
          required: question.required,
          options: question.options,
          validation: question.validation,
          orderIndex: question.orderIndex ?? index,
        })));
      }
      const [existingSyndication] = await tx.select().from(surveyFormSyndications).where(and(
        eq(surveyFormSyndications.formId, form.id),
        eq(surveyFormSyndications.sourceOrganizationId, sourceOrganization.id),
        eq(surveyFormSyndications.targetOrganizationId, targetOrganization.id),
      )).limit(1);

      const syndicationValues = {
        formId: form.id,
        sourceOrganizationId: sourceOrganization.id,
        targetOrganizationId: targetOrganization.id,
        direction: payload.direction,
        status: payload.status,
        includeResponses: payload.includeResponses,
        collectResponsesLocally: payload.collectResponsesLocally,
        targetInstanceUrl: normalizeFederationInstanceUrl(payload.targetOrganization.instanceUrl) ?? getCurrentFederationInstanceUrl(),
        remoteFormId: payload.form.id,
        remoteSyndicationId: payload.sourceSyndicationId ?? null,
        syncStatus: FEDERATION_SYNC_STATUS.RECEIVED,
        syncError: null,
        lastSyncedAt: now,
        updatedAt: now,
      };
      const syndication = requireRow(
        existingSyndication
          ? await tx.update(surveyFormSyndications).set(syndicationValues).where(eq(surveyFormSyndications.id, existingSyndication.id)).returning()
          : await tx.insert(surveyFormSyndications).values({ ...syndicationValues, createdAt: now }).returning(),
      );
      if (payload.includeResponses && payload.responseSummary) {
        const [existingSummary] = await tx.select().from(surveyFormResponseSummaries).where(and(
          eq(surveyFormResponseSummaries.sourceInstanceUrl, sourceInstanceUrl),
          eq(surveyFormResponseSummaries.remoteFormId, payload.form.id),
          eq(surveyFormResponseSummaries.targetOrganizationId, targetOrganization.id),
        )).limit(1);
        const summaryValues = {
          syndicationId: syndication.id,
          formId: form.id,
          remoteFormId: payload.form.id,
          sourceOrganizationId: sourceOrganization.id,
          targetOrganizationId: targetOrganization.id,
          sourceInstanceUrl,
          responseCount: payload.responseSummary.responseCount,
          lastResponseAt: payload.responseSummary.lastResponseAt ? new Date(payload.responseSummary.lastResponseAt) : null,
          responsesByDay: payload.responseSummary.responsesByDay,
          questionSummaries: payload.responseSummary.questionSummaries,
          metadata: { direction: payload.direction, status: payload.status, receivedAt: new Date().toISOString() },
          updatedAt: now,
        };
        if (existingSummary) {
          await tx.update(surveyFormResponseSummaries).set(summaryValues).where(eq(surveyFormResponseSummaries.id, existingSummary.id));
        } else {
          await tx.insert(surveyFormResponseSummaries).values({ ...summaryValues, createdAt: now });
        }
      }
      return [form, syndication] as const;
    });

    await db.update(organizationRelations).set({
      syncStatus: FEDERATION_SYNC_STATUS.RECEIVED,
      lastSyncAt: now,
      updatedAt: now,
    }).where(eq(organizationRelations.id, relation.id));

    audit({
      actorEmail: null,
      action: 'forms.federation.ingest',
      entityType: 'survey_form',
      entityId: localForm.id,
      organizationId: targetOrganization.id,
      relationId: relation.id,
      metadata: {
        sourceFormId: payload.form.id,
        sourceInstanceUrl,
        syndicationId: localSyndication.id,
        status: localSyndication.status,
        includeResponses: payload.includeResponses,
        createdForm: !existingForm,
      },
    });
    return {
      success: true,
      data: {
        formId: localForm.id,
        syndicationId: localSyndication.id,
        status: localSyndication.status,
        createdForm: !existingForm,
        receivedResponsesSummary: Boolean(payload.includeResponses && payload.responseSummary),
      },
    };
  } catch (error) {
    return handleFederationZodError(error);
  }
}
