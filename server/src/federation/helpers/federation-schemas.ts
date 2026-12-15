import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { z, ZodError } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { db } from '../../../db';
import { logger } from '../../../lib/logger';
import {
  EVENT_STATUS,
  ORGANIZATION_RELATION_TYPE,
  ORGANIZATION_TYPE,
  SURVEY_FORM_STATUS,
  SYNDICATION_DIRECTION,
  SYNDICATION_STATUS,
  events,
  organizationRelations,
  organizations,
  surveyForms,
  surveyQuestions,
  surveyResponses,
} from '../../../../shared/schema';
import { AuditService } from '../../audit/audit.service';
import { questionCatalogWithSnapshots, summarizeSurveyQuestion } from '../../forms/forms.utils';
import {
  encryptFederationToken,
  decryptFederationToken,
  federationTokenFingerprintFromHash,
  getCurrentFederationInstanceUrl,
  hashFederationToken,
  isFederationOrganizationOnInstance,
  normalizeFederationInstanceUrl,
} from '../federation.utils';

export type AuditFn = (input: Parameters<AuditService['record']>[0]) => void;

const isHttpUrl = (url: string | null | undefined) => {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const httpUrlSchema = z.string().url().refine(isHttpUrl, 'URL HTTP(S) requise');

export const federatedOrganizationPayloadSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(200),
  type: z.string().min(2).max(40),
  domain: z.string().max(255).optional().nullable(),
  instanceUrl: httpUrlSchema.optional().nullable(),
});

export const federatedEventPayloadSchema = z.object({
  protocolVersion: z.literal(1).default(1),
  direction: z.enum([
    SYNDICATION_DIRECTION.UPWARD,
    SYNDICATION_DIRECTION.DOWNWARD,
    SYNDICATION_DIRECTION.LATERAL,
  ]),
  status: z.enum([
    SYNDICATION_STATUS.DRAFT,
    SYNDICATION_STATUS.PROPOSED,
    SYNDICATION_STATUS.ACCEPTED,
    SYNDICATION_STATUS.REJECTED,
    SYNDICATION_STATUS.REVOKED,
    SYNDICATION_STATUS.AUTO_ACCEPTED,
  ]).default(SYNDICATION_STATUS.PROPOSED),
  includeInAgenda: z.boolean().default(false),
  sourceInstanceUrl: httpUrlSchema,
  sourceSyndicationId: z.string().max(120).optional().nullable(),
  sentAt: z.string().datetime().optional(),
  sourceOrganization: federatedOrganizationPayloadSchema,
  targetOrganization: federatedOrganizationPayloadSchema,
  event: z.object({
    id: z.string().min(1).max(120),
    title: z.string().min(3).max(200),
    description: z.string().max(5000).optional().nullable(),
    date: z.string().datetime(),
    location: z.string().max(200).optional().nullable(),
    maxParticipants: z.number().int().min(1).max(1000).optional().nullable(),
    helloAssoLink: httpUrlSchema.optional().nullable(),
    enableExternalRedirect: z.boolean().optional(),
    externalRedirectUrl: httpUrlSchema.optional().nullable(),
    showInscriptionsCount: z.boolean().optional(),
    showAvailableSeats: z.boolean().optional(),
    allowUnsubscribe: z.boolean().optional(),
    redUnsubscribeButton: z.boolean().optional(),
    buttonMode: z.enum(['subscribe', 'unsubscribe', 'both', 'custom']).optional(),
    customButtonText: z.string().max(50).optional().nullable(),
    status: z.string().max(40).optional(),
    updatedAt: z.string().datetime().optional().nullable(),
  }),
});

export type FederatedEventPayload = z.infer<typeof federatedEventPayloadSchema>;

export const QUESTION_TYPES = [
  'text', 'textarea', 'email', 'phone', 'number', 'date',
  'select', 'radio', 'multiselect', 'checkbox', 'rating',
] as const;

export const federatedSurveyQuestionPayloadSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(2).max(500),
  description: z.string().max(1000).optional().nullable(),
  type: z.enum(QUESTION_TYPES),
  required: z.boolean().default(false),
  options: z.array(z.object({
    label: z.string().min(1).max(200),
    value: z.string().min(1).max(200),
  })).default([]),
  validation: z.record(z.string(), z.unknown()).default({}),
  orderIndex: z.number().int().min(0).default(0),
});

export const federatedFormPayloadSchema = z.object({
  protocolVersion: z.literal(1).default(1),
  direction: z.enum([
    SYNDICATION_DIRECTION.UPWARD,
    SYNDICATION_DIRECTION.DOWNWARD,
    SYNDICATION_DIRECTION.LATERAL,
  ]),
  status: z.enum([
    SYNDICATION_STATUS.DRAFT,
    SYNDICATION_STATUS.PROPOSED,
    SYNDICATION_STATUS.ACCEPTED,
    SYNDICATION_STATUS.REJECTED,
    SYNDICATION_STATUS.REVOKED,
    SYNDICATION_STATUS.AUTO_ACCEPTED,
  ]).default(SYNDICATION_STATUS.PROPOSED),
  includeResponses: z.boolean().default(false),
  collectResponsesLocally: z.boolean().default(true),
  sourceInstanceUrl: httpUrlSchema,
  sourceSyndicationId: z.string().max(120).optional().nullable(),
  sentAt: z.string().datetime().optional(),
  sourceOrganization: federatedOrganizationPayloadSchema,
  targetOrganization: federatedOrganizationPayloadSchema,
  responseSummary: z.object({
    responseCount: z.number().int().min(0).default(0),
    lastResponseAt: z.string().datetime().optional().nullable(),
    responsesByDay: z.array(z.record(z.string(), z.unknown())).default([]),
    questionSummaries: z.array(z.record(z.string(), z.unknown())).default([]),
  }).optional().nullable(),
  form: z.object({
    id: z.string().min(1).max(120),
    slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/),
    title: z.string().min(3).max(200),
    description: z.string().max(3000).optional().nullable(),
    status: z.enum([SURVEY_FORM_STATUS.DRAFT, SURVEY_FORM_STATUS.PUBLISHED, SURVEY_FORM_STATUS.CLOSED]).default(SURVEY_FORM_STATUS.DRAFT),
    version: z.number().int().min(1).default(1),
    collectRespondentInfo: z.boolean().default(false),
    allowMultipleSubmissions: z.boolean().default(true),
    successMessage: z.string().max(1000).optional().nullable(),
    requireConsent: z.boolean().default(false),
    consentText: z.string().max(2000).optional().nullable(),
    retentionDays: z.number().int().min(1).max(3650).optional().nullable(),
    expiresAt: z.string().datetime().optional().nullable(),
    questions: z.array(federatedSurveyQuestionPayloadSchema).default([]),
  }),
});

export type FederatedFormPayload = z.infer<typeof federatedFormPayloadSchema>;

export const federatedRelationHandshakeSchema = z.object({
  protocolVersion: z.literal(1).default(1),
  senderInstanceUrl: httpUrlSchema.optional().nullable(),
  sentAt: z.string().datetime().optional(),
  relation: z.object({
    fromOrganizationSlug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
    toOrganizationSlug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
    relationType: z.string().min(2).max(40).optional().nullable(),
  }),
});

export type FederatedRelationHandshakePayload = z.infer<typeof federatedRelationHandshakeSchema>;

export const federationSettingsSchema = z.object({
  autoShareEventsToParent: z.boolean(),
});

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asPlainRecord(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {};
}

export function readStringField(record: Record<string, unknown>, key: string): string | undefined {
  const val = record[key];
  return typeof val === 'string' ? val : undefined;
}

export function readBooleanField(record: Record<string, unknown>, key: string): boolean | undefined {
  const val = record[key];
  return typeof val === 'boolean' ? val : undefined;
}

export function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

export function readStringArrayField(record: Record<string, unknown>, key: string): string[] | undefined {
  const val = record[key];
  if (!isUnknownArray(val)) return undefined;
  return val.filter((item): item is string => typeof item === 'string');
}

export function parseJsonRecord(text: string): Record<string, unknown> {
  if (!text) return {};
  const parsed: unknown = JSON.parse(text);
  return asPlainRecord(parsed);
}

export function requireRow<T>(rows: T[], notFoundMessage?: string): T {
  const row = rows[0];
  if (!row) {
    if (notFoundMessage) throw new NotFoundException(notFoundMessage);
    throw new InternalServerErrorException('Ligne attendue introuvable après opération DB');
  }
  return row;
}

export function handleFederationZodError(error: unknown): never {
  if (error instanceof ZodError) {
    throw new BadRequestException(fromZodError(error).toString());
  }
  throw error;
}

export function relationTokenPatch(token: string | null | undefined) {
  if (token === undefined) return {};
  if (token === null || token.trim() === '') {
    return {
      federationToken: null,
      federationTokenHash: null,
      federationTokenFingerprint: null,
      federationTokenRotatedAt: new Date(),
      federationTokenEncrypted: null,
      federationTokenEncryptionKeyId: null,
      federationTokenEncryptedAt: null,
    };
  }
  const normalized = token.trim();
  const hash = hashFederationToken(normalized);
  const encrypted = encryptFederationToken(normalized);
  if (!encrypted) {
    throw new BadRequestException('Clé de chiffrement des jetons de fédération indisponible. Configurez FEDERATION_TOKEN_ENCRYPTION_KEY ou SESSION_SECRET.');
  }
  const now = new Date();
  return {
    federationToken: null,
    federationTokenHash: hash,
    federationTokenFingerprint: federationTokenFingerprintFromHash(hash),
    federationTokenRotatedAt: now,
    federationTokenEncrypted: encrypted.encrypted,
    federationTokenEncryptionKeyId: encrypted.keyId,
    federationTokenEncryptedAt: now,
  };
}

export function getRemoteInstanceUrlForRelation(
  fromOrganization: typeof organizations.$inferSelect,
  toOrganization: typeof organizations.$inferSelect,
): string | null {
  const current = getCurrentFederationInstanceUrl();
  if (!current) return null;
  const candidates = [
    normalizeFederationInstanceUrl(fromOrganization.instanceUrl),
    normalizeFederationInstanceUrl(toOrganization.instanceUrl),
  ].filter((url): url is string => Boolean(url));
  return candidates.find((url) => url !== current) ?? null;
}

export function normalizeRelationDates<T extends { lastSyncAt?: string | Date | null | undefined }>(
  data: T,
): Omit<T, 'lastSyncAt'> & { lastSyncAt?: Date | null | undefined } {
  const { lastSyncAt, ...rest } = data;
  if (lastSyncAt === undefined) return rest;
  return {
    ...rest,
    lastSyncAt: typeof lastSyncAt === 'string' ? new Date(lastSyncAt) : lastSyncAt,
  };
}

export function normalizeSyndicationDates<
  T extends { localDateOverride?: string | Date | null | undefined; lastSyncAttemptAt?: string | Date | null | undefined },
>(
  data: T,
): Omit<T, 'localDateOverride' | 'lastSyncAttemptAt'> & {
  localDateOverride?: Date | null | undefined;
  lastSyncAttemptAt?: Date | null | undefined;
} {
  const { localDateOverride, lastSyncAttemptAt, ...rest } = data;
  return {
    ...rest,
    ...(localDateOverride !== undefined
      ? { localDateOverride: typeof localDateOverride === 'string' ? new Date(localDateOverride) : localDateOverride }
      : {}),
    ...(lastSyncAttemptAt !== undefined
      ? { lastSyncAttemptAt: typeof lastSyncAttemptAt === 'string' ? new Date(lastSyncAttemptAt) : lastSyncAttemptAt }
      : {}),
  };
}

export function normalizeFormSyndicationDates<
  T extends { lastSyncAttemptAt?: string | Date | null | undefined },
>(
  data: T,
): Omit<T, 'lastSyncAttemptAt'> & { lastSyncAttemptAt?: Date | null | undefined } {
  const { lastSyncAttemptAt, ...rest } = data;
  if (lastSyncAttemptAt === undefined) return rest;
  return {
    ...rest,
    lastSyncAttemptAt: typeof lastSyncAttemptAt === 'string' ? new Date(lastSyncAttemptAt) : lastSyncAttemptAt,
  };
}

export async function getOrganizationOrThrow(id: string) {
  const [organization] = await db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
  if (!organization) throw new NotFoundException('Organisation introuvable');
  return organization;
}

export async function getEventOrThrow(id: string) {
  const [event] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!event) throw new NotFoundException('Événement introuvable');
  return event;
}

export async function getFormOrThrow(id: string) {
  const [form] = await db.select().from(surveyForms).where(eq(surveyForms.id, id)).limit(1);
  if (!form) throw new NotFoundException('Formulaire introuvable');
  return form;
}

export async function getFormQuestions(formId: string) {
  return await db.select().from(surveyQuestions)
    .where(eq(surveyQuestions.formId, formId))
    .orderBy(asc(surveyQuestions.orderIndex), asc(surveyQuestions.createdAt));
}

export async function getCurrentSectionParentRelation() {
  const activeRelations = await db.select().from(organizationRelations).where(and(
    eq(organizationRelations.relationType, ORGANIZATION_RELATION_TYPE.REGION_SECTION),
    eq(organizationRelations.status, 'active'),
  ));
  const currentUrl = getCurrentFederationInstanceUrl();
  for (const relation of activeRelations) {
    const [parentOrganization, childOrganization] = await Promise.all([
      getOrganizationOrThrow(relation.fromOrganizationId),
      getOrganizationOrThrow(relation.toOrganizationId),
    ]);
    if (
      parentOrganization.type === ORGANIZATION_TYPE.REGION
      && childOrganization.type === ORGANIZATION_TYPE.SECTION
      && isFederationOrganizationOnInstance(childOrganization, currentUrl)
    ) {
      return { relation, parentOrganization, childOrganization };
    }
  }
  return null;
}

export async function ensureUniqueFederatedFormSlug(baseSlug: string, currentFormId?: string): Promise<string> {
  const normalized = baseSlug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'formulaire-federe';
  let candidate = normalized;
  let suffix = 2;
  while (true) {
    const [existing] = await db.select({ id: surveyForms.id }).from(surveyForms).where(eq(surveyForms.slug, candidate)).limit(1);
    if (!existing || existing.id === currentFormId) return candidate;
    candidate = `${normalized}-${suffix++}`.slice(0, 120);
  }
}

export async function buildLocalFormResponseSummary(formId: string) {
  const questions = await getFormQuestions(formId);
  const responses = await db.select().from(surveyResponses)
    .where(eq(surveyResponses.formId, formId))
    .orderBy(asc(surveyResponses.submittedAt));
  const questionCatalog = questionCatalogWithSnapshots(questions, responses);
  const byDayMap = new Map<string, number>();
  for (const response of responses) {
    const day = new Date(response.submittedAt).toISOString().slice(0, 10);
    byDayMap.set(day, (byDayMap.get(day) ?? 0) + 1);
  }
  const questionSummaries = questionCatalog.map((question) => {
    const summary: Record<string, unknown> = { ...summarizeSurveyQuestion(question, responses) };
    // Ne pas fédérer les exemples de réponses libres : ils peuvent contenir de la donnée personnelle.
    if (summary['chartType'] === 'text') delete summary['samples'];
    return summary;
  });
  return {
    responseCount: responses.length,
    lastResponseAt: responses[responses.length - 1]?.submittedAt?.toISOString() ?? null,
    responsesByDay: Array.from(byDayMap.entries()).map(([date, entryCount]) => ({ date, count: entryCount })),
    questionSummaries,
  };
}

export async function resolveOutboundFederationToken(
  relation: Pick<typeof organizationRelations.$inferSelect,
    'id' | 'federationToken' | 'federationTokenHash' | 'federationTokenFingerprint' | 'federationTokenEncrypted' | 'federationTokenEncryptionKeyId'>,
  audit: AuditFn,
): Promise<string | null> {
  if (relation.federationTokenEncrypted) {
    const decrypted = decryptFederationToken(relation.federationTokenEncrypted);
    if (!decrypted) {
      logger.warn('[Federation] Jeton sortant chiffré indéchiffrable', {
        relationId: relation.id,
        keyId: relation.federationTokenEncryptionKeyId,
      });
      return null;
    }
    return decrypted;
  }
  if (!relation.federationToken) return null;
  const encrypted = encryptFederationToken(relation.federationToken);
  if (!encrypted) return relation.federationToken;

  const hash = relation.federationTokenHash ?? hashFederationToken(relation.federationToken);
  const now = new Date();
  await db.update(organizationRelations).set({
    federationToken: null,
    federationTokenHash: hash,
    federationTokenFingerprint: relation.federationTokenFingerprint ?? federationTokenFingerprintFromHash(hash),
    federationTokenEncrypted: encrypted.encrypted,
    federationTokenEncryptionKeyId: encrypted.keyId,
    federationTokenEncryptedAt: now,
    updatedAt: now,
  }).where(eq(organizationRelations.id, relation.id));

  audit({
    actorEmail: null,
    action: 'federation.token.encrypt_legacy',
    entityType: 'organization_relation',
    entityId: relation.id,
    relationId: relation.id,
    metadata: {
      tokenFingerprint: relation.federationTokenFingerprint ?? federationTokenFingerprintFromHash(hash),
      keyId: encrypted.keyId,
    },
  });
  return relation.federationToken;
}

export async function assertRelationAllowed(parentOrSourceId: string, childOrTargetId: string) {
  const [relation] = await db.select().from(organizationRelations).where(and(
    eq(organizationRelations.fromOrganizationId, parentOrSourceId),
    eq(organizationRelations.toOrganizationId, childOrTargetId),
    eq(organizationRelations.status, 'active'),
  )).limit(1);
  if (!relation) {
    throw new BadRequestException('Aucune relation active ne permet cette fédération entre ces organisations');
  }
  return relation;
}

export async function getRelationForSyndication(sourceOrganizationId: string, targetOrganizationId: string, direction: string) {
  if (direction === SYNDICATION_DIRECTION.UPWARD) {
    return await assertRelationAllowed(targetOrganizationId, sourceOrganizationId);
  }
  return await assertRelationAllowed(sourceOrganizationId, targetOrganizationId);
}

export async function findOrganizationBySlugOrThrow(slug: string, role: 'source' | 'target') {
  const [organization] = await db.select().from(organizations).where(and(
    eq(organizations.slug, slug),
    eq(organizations.isActive, true),
  )).limit(1);
  if (!organization) {
    throw new BadRequestException(`Organisation ${role} introuvable localement : ${slug}. Créez explicitement l’organisation et sa relation avant toute synchronisation.`);
  }
  return organization;
}

export const ALLOWED_EVENT_STATUSES: ReadonlyArray<typeof EVENT_STATUS[keyof typeof EVENT_STATUS]> = [
  EVENT_STATUS.DRAFT,
  EVENT_STATUS.PUBLISHED,
  EVENT_STATUS.CANCELLED,
  EVENT_STATUS.POSTPONED,
  EVENT_STATUS.COMPLETED,
];
