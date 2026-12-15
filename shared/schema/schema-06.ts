// @rbw-module komuno:shared/schema/schema-06
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 6/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { z } from "zod";
import { AUTOMATION_RUN_STATUS, AUTOMATION_STEP_TYPE, AUTOMATION_WORKFLOW_STATUS, EVENT_BUDGET_LINE_STATUS, EVENT_BUDGET_LINE_TYPE, EVENT_COMMITMENT_STATUS, EVENT_OBJECTIVE_STATUS, EVENT_OBJECTIVE_TYPE, EVENT_OPERATION_RISK_LEVEL, EVENT_OPERATION_STATUS, EVENT_QUOTE_STATUS, EVENT_SUPPLIER_STATUS, EVENT_WORKSTREAM_STATUS, FEDERATION_STATUS, FEDERATION_SYNC_STATUS, FEDERATION_VISIBILITY, ORGANIZATION_RELATION_TYPE, ORGANIZATION_TYPE, SYNDICATION_DIRECTION, SYNDICATION_STATUS, TRAINING_INTEREST_STATUS, TRAINING_PROGRAM_STATUS, TRAINING_SESSION_STATUS, TRAINING_SYNC_DIRECTION, TRAINING_SYNC_STATUS } from "./schema-01";
import { isHttpUrl, optionalSanitizedText, sanitizeText } from "./schema-05";

export const isHelloAssoUrl = (url: string | null | undefined) => {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (host === 'helloasso.com' || host.endsWith('.helloasso.com'));
  } catch {
    return false;
  }
};
const organizationTypeValues = [
  ORGANIZATION_TYPE.NETWORK,
  ORGANIZATION_TYPE.REGION,
  ORGANIZATION_TYPE.SECTION,
  ORGANIZATION_TYPE.PARTNER,
  ORGANIZATION_TYPE.EXTERNAL,
] as const;
const relationTypeValues = [
  ORGANIZATION_RELATION_TYPE.REGION_SECTION,
  ORGANIZATION_RELATION_TYPE.PARTNER,
  ORGANIZATION_RELATION_TYPE.SHARED_PROJECT,
] as const;
const syndicationDirectionValues = [
  SYNDICATION_DIRECTION.UPWARD,
  SYNDICATION_DIRECTION.DOWNWARD,
  SYNDICATION_DIRECTION.LATERAL,
] as const;
const syndicationStatusValues = [
  SYNDICATION_STATUS.DRAFT,
  SYNDICATION_STATUS.PROPOSED,
  SYNDICATION_STATUS.ACCEPTED,
  SYNDICATION_STATUS.REJECTED,
  SYNDICATION_STATUS.REVOKED,
  SYNDICATION_STATUS.AUTO_ACCEPTED,
] as const;
const federationSyncStatusValues = [
  FEDERATION_SYNC_STATUS.LOCAL,
  FEDERATION_SYNC_STATUS.PENDING,
  FEDERATION_SYNC_STATUS.SYNCED,
  FEDERATION_SYNC_STATUS.FAILED,
  FEDERATION_SYNC_STATUS.RECEIVED,
  FEDERATION_SYNC_STATUS.IDLE,
] as const;
export const insertOrganizationNetworkSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/).transform(sanitizeText),
  name: z.string().min(2).max(200).transform(sanitizeText),
  description: optionalSanitizedText(1000),
  isActive: z.boolean().default(true),
});
export const updateOrganizationNetworkSchema = insertOrganizationNetworkSchema.partial();
export const insertOrganizationSchema = z.object({
  networkId: z.string().uuid().optional().nullable(),
  parentOrganizationId: z.string().uuid().optional().nullable(),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/).transform(sanitizeText),
  name: z.string().min(2).max(200).transform(sanitizeText),
  type: z.enum(organizationTypeValues).default(ORGANIZATION_TYPE.SECTION),
  domain: optionalSanitizedText(255),
  instanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  brandingConfigId: z.number().int().positive().optional().nullable(),
  isActive: z.boolean().default(true),
});
export const updateOrganizationSchema = insertOrganizationSchema.partial();
export const insertOrganizationRelationSchema = z.object({
  fromOrganizationId: z.string().uuid(),
  toOrganizationId: z.string().uuid(),
  relationType: z.enum(relationTypeValues).default(ORGANIZATION_RELATION_TYPE.REGION_SECTION),
  status: z.enum(['pending', 'active', 'revoked']).default('active'),
  permissions: z.record(z.string(), z.unknown()).default({}),
  federationToken: z.string().min(16).max(512).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  syncEnabled: z.boolean().default(true),
  lastSyncAt: z.string().datetime().optional().nullable(),
  syncStatus: z.enum(federationSyncStatusValues).default(FEDERATION_SYNC_STATUS.IDLE),
});
export const updateOrganizationRelationSchema = insertOrganizationRelationSchema.partial().omit({ fromOrganizationId: true, toOrganizationId: true });
export const insertEventSyndicationSchema = z.object({
  eventId: z.string().uuid(),
  sourceOrganizationId: z.string().uuid(),
  targetOrganizationId: z.string().uuid(),
  direction: z.enum(syndicationDirectionValues),
  status: z.enum(syndicationStatusValues).default(SYNDICATION_STATUS.PROPOSED),
  includeInAgenda: z.boolean().default(false),
  localTitleOverride: optionalSanitizedText(200),
  localDescriptionOverride: optionalSanitizedText(5000),
  localDateOverride: z.string().datetime().optional().nullable(),
  localRegistrationUrlOverride: z.string().url().refine(isHttpUrl, "L'adresse web doit utiliser http ou https").optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  targetInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteEventId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteSyndicationId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  syncStatus: z.enum(federationSyncStatusValues).default(FEDERATION_SYNC_STATUS.LOCAL),
  syncError: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  lastSyncAttemptAt: z.string().datetime().optional().nullable(),
  syncAttempts: z.number().int().min(0).default(0),
  createdBy: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
});
export const updateEventSyndicationSchema = z.object({
  status: z.enum(syndicationStatusValues).optional(),
  includeInAgenda: z.boolean().optional(),
  localTitleOverride: optionalSanitizedText(200),
  localDescriptionOverride: optionalSanitizedText(5000),
  localDateOverride: z.string().datetime().optional().nullable(),
  localRegistrationUrlOverride: z.string().url().refine(isHttpUrl, "L'adresse web doit utiliser http ou https").optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  targetInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteEventId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteSyndicationId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  syncStatus: z.enum(federationSyncStatusValues).optional(),
  syncError: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  lastSyncAttemptAt: z.string().datetime().optional().nullable(),
  syncAttempts: z.number().int().min(0).optional(),
  reviewedBy: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
});
export const insertSurveyFormSyndicationSchema = z.object({
  formId: z.string().uuid(),
  sourceOrganizationId: z.string().uuid(),
  targetOrganizationId: z.string().uuid(),
  direction: z.enum(syndicationDirectionValues),
  status: z.enum(syndicationStatusValues).default(SYNDICATION_STATUS.PROPOSED),
  includeResponses: z.boolean().default(false),
  collectResponsesLocally: z.boolean().default(true),
  localTitleOverride: optionalSanitizedText(200),
  localDescriptionOverride: optionalSanitizedText(3000),
  targetInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteFormId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteSyndicationId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  syncStatus: z.enum(federationSyncStatusValues).default(FEDERATION_SYNC_STATUS.LOCAL),
  syncError: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  lastSyncAttemptAt: z.string().datetime().optional().nullable(),
  syncAttempts: z.number().int().min(0).default(0),
  createdBy: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
});
export const updateSurveyFormSyndicationSchema = z.object({
  status: z.enum(syndicationStatusValues).optional(),
  includeResponses: z.boolean().optional(),
  collectResponsesLocally: z.boolean().optional(),
  localTitleOverride: optionalSanitizedText(200),
  localDescriptionOverride: optionalSanitizedText(3000),
  targetInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteFormId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  remoteSyndicationId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  syncStatus: z.enum(federationSyncStatusValues).optional(),
  syncError: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  lastSyncAttemptAt: z.string().datetime().optional().nullable(),
  syncAttempts: z.number().int().min(0).optional(),
  reviewedBy: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
});
export const insertBusinessAuditLogSchema = z.object({
  actorEmail: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  action: z.string().min(2).max(120).transform(sanitizeText),
  entityType: z.string().min(2).max(80).transform(sanitizeText),
  entityId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  organizationId: z.string().uuid().optional().nullable(),
  relationId: z.string().uuid().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  ipAddress: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  userAgent: z.string().max(500).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
const automationStepTypeValues = [
  AUTOMATION_STEP_TYPE.CONDITION,
  AUTOMATION_STEP_TYPE.WEBHOOK_EMIT,
  AUTOMATION_STEP_TYPE.MEMBER_TASK_CREATE,
  AUTOMATION_STEP_TYPE.AUDIT_RECORD,
  AUTOMATION_STEP_TYPE.NOOP,
] as const;
const automationRunStatusValues = [
  AUTOMATION_RUN_STATUS.QUEUED,
  AUTOMATION_RUN_STATUS.RUNNING,
  AUTOMATION_RUN_STATUS.SUCCEEDED,
  AUTOMATION_RUN_STATUS.FAILED,
  AUTOMATION_RUN_STATUS.SKIPPED,
  AUTOMATION_RUN_STATUS.CANCELLED,
] as const;
const automationWorkflowStatusValues = [
  AUTOMATION_WORKFLOW_STATUS.DRAFT,
  AUTOMATION_WORKFLOW_STATUS.ACTIVE,
  AUTOMATION_WORKFLOW_STATUS.PAUSED,
  AUTOMATION_WORKFLOW_STATUS.ARCHIVED,
] as const;
const automationSensitiveConfigKeyPattern = /(password|secret|token|authorization|cookie|api[-_]?key|signing[-_]?secret)/i;
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function findAutomationSensitiveConfigPath(value: unknown, path: string[] = []): string[] | null {
  if (!value || typeof value !== 'object') return null;
  if (isUnknownArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = findAutomationSensitiveConfigPath(value[index], [...path, String(index)]);
      if (found) return found;
    }
    return null;
  }
  if (!isPlainRecord(value)) return null;
  for (const [key, child] of Object.entries(value)) {
    const nextPath = [...path, key];
    if (automationSensitiveConfigKeyPattern.test(key)) return nextPath;
    const found = findAutomationSensitiveConfigPath(child, nextPath);
    if (found) return found;
  }
  return null;
}
export const automationConditionSchema = z.object({
  path: z.string().min(1).max(240).transform(sanitizeText),
  operator: z.enum(['equals', 'not_equals', 'contains', 'exists', 'not_exists', 'gt', 'gte', 'lt', 'lte', 'in']),
  value: z.unknown().optional(),
});
export const automationStepSchema = z.object({
  id: z.string().min(1).max(80).regex(/^[a-zA-Z0-9_.:-]+$/).transform(sanitizeText),
  type: z.enum(automationStepTypeValues),
  label: z.string().max(160).optional().transform(val => val ? sanitizeText(val) : undefined),
  config: z.record(z.string(), z.unknown()).default({}),
  onError: z.enum(['fail', 'continue']).default('fail'),
});
export const automationDefinitionSchema = z.object({
  trigger: z.object({
    type: z.string().min(2).max(120).transform(sanitizeText),
    config: z.record(z.string(), z.unknown()).default({}),
  }),
  steps: z.array(automationStepSchema).min(1).max(25),
}).superRefine((definition, ctx) => {
  const ids = new Set<string>();
  const triggerSensitivePath = findAutomationSensitiveConfigPath(definition.trigger.config, ['trigger', 'config']);
  if (triggerSensitivePath) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: triggerSensitivePath, message: 'Les secrets bruts sont interdits dans les définitions Automations. Utilisez une intégration chiffrée.' });
  }
  for (const [index, step] of definition.steps.entries()) {
    if (ids.has(step.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['steps', index, 'id'], message: 'Identifiant de step dupliqué' });
    }
    ids.add(step.id);
    const sensitivePath = findAutomationSensitiveConfigPath(step.config, ['steps', index.toString(), 'config']);
    if (sensitivePath) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: sensitivePath, message: 'Les secrets bruts sont interdits dans les définitions Automations. Utilisez une intégration chiffrée.' });
    }
  }
});
export const insertAutomationWorkflowSchema = z.object({
  name: z.string().min(3).max(160).transform(sanitizeText),
  description: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  organizationId: z.string().uuid().optional().nullable(),
  triggerType: z.string().min(2).max(120).transform(sanitizeText),
  draftDefinition: automationDefinitionSchema,
});
export const updateAutomationWorkflowSchema = z.object({
  name: z.string().min(3).max(160).optional().transform(val => val ? sanitizeText(val) : undefined),
  description: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  organizationId: z.string().uuid().optional().nullable(),
  triggerType: z.string().min(2).max(120).optional().transform(val => val ? sanitizeText(val) : undefined),
  draftDefinition: automationDefinitionSchema.optional(),
});
export const publishAutomationWorkflowSchema = z.object({
  definition: automationDefinitionSchema.optional(),
});
export const updateAutomationWorkflowStatusSchema = z.object({
  status: z.enum(automationWorkflowStatusValues),
});
export const insertAutomationEventSchema = z.object({
  eventType: z.string().min(2).max(120).transform(sanitizeText),
  eventId: z.string().min(2).max(240).transform(sanitizeText),
  organizationId: z.string().uuid().optional().nullable(),
  source: z.string().min(2).max(80).default('internal').transform(sanitizeText),
  payloadHash: z.string().min(16).max(128).transform(sanitizeText),
  payload: z.record(z.string(), z.unknown()).default({}),
});
export const updateAutomationRunStatusSchema = z.object({
  status: z.enum(automationRunStatusValues),
});
const trainingProgramStatusValues = [
  TRAINING_PROGRAM_STATUS.DRAFT,
  TRAINING_PROGRAM_STATUS.PUBLISHED,
  TRAINING_PROGRAM_STATUS.ARCHIVED,
] as const;
const trainingSessionStatusValues = [
  TRAINING_SESSION_STATUS.SCHEDULED,
  TRAINING_SESSION_STATUS.FULL,
  TRAINING_SESSION_STATUS.CANCELLED,
  TRAINING_SESSION_STATUS.COMPLETED,
] as const;
const trainingInterestStatusValues = [
  TRAINING_INTEREST_STATUS.NEW,
  TRAINING_INTEREST_STATUS.CONTACTED,
  TRAINING_INTEREST_STATUS.CONFIRMED,
  TRAINING_INTEREST_STATUS.DECLINED,
  TRAINING_INTEREST_STATUS.ARCHIVED,
] as const;
const trainingSyncStatusValues = [
  TRAINING_SYNC_STATUS.PENDING,
  TRAINING_SYNC_STATUS.RUNNING,
  TRAINING_SYNC_STATUS.SUCCESS,
  TRAINING_SYNC_STATUS.FAILED,
  TRAINING_SYNC_STATUS.PARTIAL,
] as const;
const trainingSyncDirectionValues = [
  TRAINING_SYNC_DIRECTION.DOWNSTREAM_CATALOG,
  TRAINING_SYNC_DIRECTION.UPSTREAM_INTERESTS,
] as const;
const federationVisibilityValues = [
  FEDERATION_VISIBILITY.LOCAL,
  FEDERATION_VISIBILITY.PARENT_REGION,
  FEDERATION_VISIBILITY.CHILD_SECTIONS,
  FEDERATION_VISIBILITY.NETWORK,
  FEDERATION_VISIBILITY.SELECTED_ORGANIZATIONS,
] as const;
const federationStatusValues = [
  FEDERATION_STATUS.LOCAL_ONLY,
  FEDERATION_STATUS.PROPOSED_TO_REGION,
  FEDERATION_STATUS.ACCEPTED_BY_REGION,
  FEDERATION_STATUS.PUBLISHED_TO_SECTIONS,
  FEDERATION_STATUS.IMPORTED,
] as const;
export const trainingObjectiveSchema = z.string().min(1).max(240).transform(sanitizeText);
export const insertTrainingProgramSchema = z.object({
  organizationId: z.string().uuid().optional().nullable(),
  originOrganizationId: z.string().uuid().optional().nullable(),
  slug: z.string().min(3).max(140).regex(/^[a-z0-9-]+$/).optional(),
  title: z.string().min(3).max(220).transform(sanitizeText),
  description: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  category: z.string().max(160).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  audience: z.string().max(240).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  objectives: z.array(trainingObjectiveSchema).max(20).default([]),
  status: z.enum(trainingProgramStatusValues).default(TRAINING_PROGRAM_STATUS.DRAFT),
  federationVisibility: z.enum(federationVisibilityValues).default(FEDERATION_VISIBILITY.LOCAL),
  federationStatus: z.enum(federationStatusValues).default(FEDERATION_STATUS.LOCAL_ONLY),
  version: z.number().int().min(1).default(1),
  isFederatedCopy: z.boolean().default(false),
  sourceInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  sourceTrainingId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  canonicalTrainingId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const updateTrainingProgramSchema = insertTrainingProgramSchema.partial().extend({
  slug: z.string().min(3).max(140).regex(/^[a-z0-9-]+$/).optional(),
});
export const insertTrainingSessionSchema = z.object({
  trainingId: z.string().uuid(),
  sourceSessionId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional().nullable(),
  locationName: z.string().max(240).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  locationAddress: z.string().max(500).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  city: z.string().max(160).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  capacity: z.number().int().min(1).max(10000).optional().nullable(),
  status: z.enum(trainingSessionStatusValues).default(TRAINING_SESSION_STATUS.SCHEDULED),
});
export const updateTrainingSessionSchema = insertTrainingSessionSchema.omit({ trainingId: true }).partial();
export const submitTrainingInterestSchema = z.object({
  trainingId: z.string().uuid(),
  sessionIds: z.array(z.string().uuid()).max(20).default([]),
  interestWithoutSession: z.boolean().default(false),
  respondentName: z.string().min(2).max(200).transform(sanitizeText),
  respondentEmail: z.string().email().max(240).transform(sanitizeText),
  company: z.string().max(200).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  phone: z.string().max(80).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  memberEmail: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  sourceOrganizationId: z.string().uuid().optional().nullable(),
  consentAccepted: z.boolean().refine(Boolean, 'Le consentement est obligatoire'),
  message: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
}).superRefine((value, ctx) => {
  if (!value.interestWithoutSession && value.sessionIds.length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['sessionIds'], message: 'Sélectionnez au moins une date ou cochez l’intérêt sans date précise' });
  }
});
export const updateTrainingInterestStatusSchema = z.object({
  status: z.enum(trainingInterestStatusValues),
});
export const insertTrainingInterestSchema = z.object({
  trainingId: z.string().uuid(),
  sessionId: z.string().uuid().optional().nullable(),
  respondentName: z.string().min(2).max(200).transform(sanitizeText),
  respondentEmail: z.string().email().max(240).transform(sanitizeText),
  company: z.string().max(200).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  phone: z.string().max(80).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  memberEmail: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  sourceOrganizationId: z.string().uuid().optional().nullable(),
  sourceInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  sourceInterestId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  consentAccepted: z.boolean().default(false),
  message: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  status: z.enum(trainingInterestStatusValues).default(TRAINING_INTEREST_STATUS.NEW),
});
export const insertTrainingSyncRunSchema = z.object({
  direction: z.enum(trainingSyncDirectionValues),
  status: z.enum(trainingSyncStatusValues).default(TRAINING_SYNC_STATUS.PENDING),
  sourceOrganizationId: z.string().uuid().optional().nullable(),
  targetOrganizationId: z.string().uuid().optional().nullable(),
  relationId: z.string().uuid().optional().nullable(),
  pushedCount: z.number().int().min(0).default(0),
  pulledCount: z.number().int().min(0).default(0),
  skippedCount: z.number().int().min(0).default(0),
  errorCount: z.number().int().min(0).default(0),
  error: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
const eventOperationStatusValues = [
  EVENT_OPERATION_STATUS.PLANNING,
  EVENT_OPERATION_STATUS.IN_PROGRESS,
  EVENT_OPERATION_STATUS.READY,
  EVENT_OPERATION_STATUS.COMPLETED,
  EVENT_OPERATION_STATUS.CANCELLED,
] as const;
const eventOperationRiskLevelValues = [
  EVENT_OPERATION_RISK_LEVEL.LOW,
  EVENT_OPERATION_RISK_LEVEL.NORMAL,
  EVENT_OPERATION_RISK_LEVEL.HIGH,
  EVENT_OPERATION_RISK_LEVEL.CRITICAL,
] as const;
export const eventWorkstreamStatusValues = [
  EVENT_WORKSTREAM_STATUS.TODO,
  EVENT_WORKSTREAM_STATUS.IN_PROGRESS,
  EVENT_WORKSTREAM_STATUS.BLOCKED,
  EVENT_WORKSTREAM_STATUS.DONE,
  EVENT_WORKSTREAM_STATUS.CANCELLED,
] as const;
export const eventSupplierStatusValues = [
  EVENT_SUPPLIER_STATUS.IDENTIFIED,
  EVENT_SUPPLIER_STATUS.CONTACTED,
  EVENT_SUPPLIER_STATUS.QUOTE_REQUESTED,
  EVENT_SUPPLIER_STATUS.SELECTED,
  EVENT_SUPPLIER_STATUS.REJECTED,
  EVENT_SUPPLIER_STATUS.CANCELLED,
] as const;
export const eventQuoteStatusValues = [
  EVENT_QUOTE_STATUS.REQUESTED,
  EVENT_QUOTE_STATUS.RECEIVED,
  EVENT_QUOTE_STATUS.ACCEPTED,
  EVENT_QUOTE_STATUS.REJECTED,
  EVENT_QUOTE_STATUS.EXPIRED,
] as const;
export const eventCommitmentStatusValues = [
  EVENT_COMMITMENT_STATUS.PLANNED,
  EVENT_COMMITMENT_STATUS.CONTRACTED,
  EVENT_COMMITMENT_STATUS.DELIVERED,
  EVENT_COMMITMENT_STATUS.PAID,
  EVENT_COMMITMENT_STATUS.CANCELLED,
] as const;
export const eventObjectiveTypeValues = [
  EVENT_OBJECTIVE_TYPE.PARTICIPANTS,
  EVENT_OBJECTIVE_TYPE.REVENUE,
  EVENT_OBJECTIVE_TYPE.MARGIN,
  EVENT_OBJECTIVE_TYPE.SPONSORS,
  EVENT_OBJECTIVE_TYPE.SATISFACTION,
  EVENT_OBJECTIVE_TYPE.CUSTOM,
] as const;
export const eventObjectiveStatusValues = [
  EVENT_OBJECTIVE_STATUS.TRACKING,
  EVENT_OBJECTIVE_STATUS.AT_RISK,
  EVENT_OBJECTIVE_STATUS.ACHIEVED,
  EVENT_OBJECTIVE_STATUS.MISSED,
] as const;
export const eventBudgetLineTypeValues = [
  EVENT_BUDGET_LINE_TYPE.INCOME,
  EVENT_BUDGET_LINE_TYPE.EXPENSE,
] as const;
export const eventBudgetLineStatusValues = [
  EVENT_BUDGET_LINE_STATUS.PLANNED,
  EVENT_BUDGET_LINE_STATUS.COMMITTED,
  EVENT_BUDGET_LINE_STATUS.ACTUAL,
  EVENT_BUDGET_LINE_STATUS.CANCELLED,
] as const;
export const isoDateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const currencySchema = z.string().length(3).regex(/^[A-Z]{3}$/).default('EUR');
export const optionalSanitizedUrlSchema = z.string().url().refine(isHttpUrl, "L'adresse web doit utiliser http ou https").optional().nullable().transform(val => val ? sanitizeText(val) : val);
export const upsertEventOperationPlanSchema = z.object({
  status: z.enum(eventOperationStatusValues).default(EVENT_OPERATION_STATUS.PLANNING),
  ownerEmail: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  summary: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  dueDate: isoDateOnlySchema.optional().nullable(),
  riskLevel: z.enum(eventOperationRiskLevelValues).default(EVENT_OPERATION_RISK_LEVEL.NORMAL),
  notes: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
