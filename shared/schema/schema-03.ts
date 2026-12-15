// @rbw-module komuno:shared/schema/schema-03
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 3/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, unique, uniqueIndex, index, jsonb } from "drizzle-orm/pg-core";
import { AUTOMATION_RUN_STATUS, AUTOMATION_STEP_STATUS, AUTOMATION_WORKFLOW_STATUS, FEDERATION_STATUS, FEDERATION_VISIBILITY, INTEGRATION_AUTH_TYPE, INTEGRATION_OUTBOUND_WEBHOOK_STATUS, INTEGRATION_STATUS, INTEGRATION_SYNC_STATUS, INTEGRATION_WEBHOOK_STATUS, LOAN_STATUS, TRAINING_PROGRAM_STATUS, TRAINING_SESSION_STATUS, TRAINING_SYNC_STATUS } from "./schema-01";
import { events, organizationRelations, organizations, surveyFormSyndications, surveyForms } from "./schema-02";

export const surveyFormResponseSummaries = pgTable("survey_form_response_summaries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  syndicationId: varchar("syndication_id").references(() => surveyFormSyndications.id, { onDelete: "set null" }),
  formId: varchar("form_id").references(() => surveyForms.id, { onDelete: "cascade" }),
  remoteFormId: varchar("remote_form_id"),
  sourceOrganizationId: varchar("source_organization_id").references(() => organizations.id, { onDelete: "set null" }),
  targetOrganizationId: varchar("target_organization_id").references(() => organizations.id, { onDelete: "set null" }),
  sourceInstanceUrl: text("source_instance_url"),
  responseCount: integer("response_count").default(0).notNull(),
  lastResponseAt: timestamp("last_response_at"),
  responsesByDay: jsonb("responses_by_day").$type<Array<Record<string, unknown>>>().default([]).notNull(),
  questionSummaries: jsonb("question_summaries").$type<Array<Record<string, unknown>>>().default([]).notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  responseSummaryUnique: unique("survey_form_response_summaries_unique").on(table.sourceInstanceUrl, table.remoteFormId, table.targetOrganizationId),
  syndicationIdx: index("survey_form_response_summaries_syndication_idx").on(table.syndicationId),
  formIdx: index("survey_form_response_summaries_form_idx").on(table.formId),
  sourceIdx: index("survey_form_response_summaries_source_idx").on(table.sourceOrganizationId),
  targetIdx: index("survey_form_response_summaries_target_idx").on(table.targetOrganizationId),
  updatedAtIdx: index("survey_form_response_summaries_updated_at_idx").on(table.updatedAt),
  questionSummariesIdx: index("survey_form_response_summaries_question_summaries_gin_idx").using("gin", table.questionSummaries),
}));
export const integrationAccounts = pgTable("integration_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull(),
  label: text("label").notNull(),
  organizationId: varchar("organization_id").references(() => organizations.id, { onDelete: "set null" }),
  status: text("status").default(INTEGRATION_STATUS.DISCONNECTED).notNull(),
  authType: text("auth_type").default(INTEGRATION_AUTH_TYPE.NONE).notNull(),
  scopes: jsonb("scopes").$type<string[]>().default([]).notNull(),
  settings: jsonb("settings").$type<Record<string, unknown>>().default({}).notNull(),
  secretFingerprint: text("secret_fingerprint"),
  secretEncrypted: boolean("secret_encrypted").default(false).notNull(),
  secretEncryptedPayload: text("secret_encrypted_payload"),
  secretEncryptionKeyId: text("secret_encryption_key_id"),
  secretEncryptedAt: timestamp("secret_encrypted_at"),
  lastSyncAt: timestamp("last_sync_at"),
  lastError: text("last_error"),
  enabled: boolean("enabled").default(true).notNull(),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  providerOrgUniqueIdx: uniqueIndex("integration_accounts_provider_org_unique").on(table.provider, table.organizationId),
  providerIdx: index("integration_accounts_provider_idx").on(table.provider),
  statusIdx: index("integration_accounts_status_idx").on(table.status),
  enabledIdx: index("integration_accounts_enabled_idx").on(table.enabled),
}));
export const integrationSyncRuns = pgTable("integration_sync_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  accountId: varchar("account_id").references(() => integrationAccounts.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  operation: text("operation").notNull(),
  status: text("status").default(INTEGRATION_SYNC_STATUS.PENDING).notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
  pulledCount: integer("pulled_count").default(0).notNull(),
  pushedCount: integer("pushed_count").default(0).notNull(),
  skippedCount: integer("skipped_count").default(0).notNull(),
  errorCount: integer("error_count").default(0).notNull(),
  error: text("error"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  accountIdx: index("integration_sync_runs_account_idx").on(table.accountId),
  providerIdx: index("integration_sync_runs_provider_idx").on(table.provider),
  statusIdx: index("integration_sync_runs_status_idx").on(table.status),
  startedIdx: index("integration_sync_runs_started_idx").on(table.startedAt),
}));
export const integrationWebhookEvents = pgTable("integration_webhook_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull(),
  accountId: varchar("account_id").references(() => integrationAccounts.id, { onDelete: "set null" }),
  externalEventId: text("external_event_id").notNull(),
  eventType: text("event_type").notNull(),
  payloadHash: text("payload_hash").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
  status: text("status").default(INTEGRATION_WEBHOOK_STATUS.RECEIVED).notNull(),
  processedAt: timestamp("processed_at"),
  retryCount: integer("retry_count").default(0).notNull(),
  error: text("error"),
  receivedAt: timestamp("received_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  providerExternalUniqueIdx: uniqueIndex("integration_webhook_events_provider_external_unique").on(table.provider, table.externalEventId),
  providerIdx: index("integration_webhook_events_provider_idx").on(table.provider),
  statusIdx: index("integration_webhook_events_status_idx").on(table.status),
  receivedIdx: index("integration_webhook_events_received_idx").on(table.receivedAt),
  payloadIdx: index("integration_webhook_events_payload_gin_idx").using("gin", table.payload),
}));
export const integrationOutboundWebhookDeliveries = pgTable("integration_outbound_webhook_deliveries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  accountId: varchar("account_id").references(() => integrationAccounts.id, { onDelete: "cascade" }),
  eventId: text("event_id").notNull(),
  eventType: text("event_type").notNull(),
  payloadHash: text("payload_hash").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
  status: text("status").default(INTEGRATION_OUTBOUND_WEBHOOK_STATUS.PENDING).notNull(),
  attemptCount: integer("attempt_count").default(0).notNull(),
  maxAttempts: integer("max_attempts").default(3).notNull(),
  nextAttemptAt: timestamp("next_attempt_at"),
  lastAttemptAt: timestamp("last_attempt_at"),
  deliveredAt: timestamp("delivered_at"),
  responseStatus: integer("response_status"),
  responseBody: text("response_body"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  accountEventUniqueIdx: uniqueIndex("integration_outbound_webhook_deliveries_account_event_unique").on(table.accountId, table.eventId),
  accountIdx: index("integration_outbound_webhook_deliveries_account_idx").on(table.accountId),
  eventTypeIdx: index("integration_outbound_webhook_deliveries_event_type_idx").on(table.eventType),
  statusIdx: index("integration_outbound_webhook_deliveries_status_idx").on(table.status),
  nextAttemptIdx: index("integration_outbound_webhook_deliveries_next_attempt_idx").on(table.nextAttemptAt),
  createdAtIdx: index("integration_outbound_webhook_deliveries_created_at_idx").on(table.createdAt),
  payloadIdx: index("integration_outbound_webhook_deliveries_payload_gin_idx").using("gin", table.payload),
}));
export const automationWorkflows = pgTable("automation_workflows", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").references(() => organizations.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").default(AUTOMATION_WORKFLOW_STATUS.DRAFT).notNull(),
  triggerType: text("trigger_type").notNull(),
  draftDefinition: jsonb("draft_definition").$type<Record<string, unknown>>().default({}).notNull(),
  currentVersion: integer("current_version").default(0).notNull(),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  organizationIdx: index("automation_workflows_org_idx").on(table.organizationId),
  statusIdx: index("automation_workflows_status_idx").on(table.status),
  triggerIdx: index("automation_workflows_trigger_idx").on(table.triggerType),
  updatedAtIdx: index("automation_workflows_updated_at_idx").on(table.updatedAt),
}));
export const automationWorkflowVersions = pgTable("automation_workflow_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workflowId: varchar("workflow_id").references(() => automationWorkflows.id, { onDelete: "cascade" }).notNull(),
  version: integer("version").notNull(),
  triggerType: text("trigger_type").notNull(),
  definitionHash: text("definition_hash").notNull(),
  definition: jsonb("definition").$type<Record<string, unknown>>().default({}).notNull(),
  publishedBy: text("published_by"),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  workflowVersionUniqueIdx: uniqueIndex("automation_workflow_versions_workflow_version_unique").on(table.workflowId, table.version),
  workflowIdx: index("automation_workflow_versions_workflow_idx").on(table.workflowId),
  triggerIdx: index("automation_workflow_versions_trigger_idx").on(table.triggerType),
  hashIdx: index("automation_workflow_versions_hash_idx").on(table.definitionHash),
}));
export const automationEvents = pgTable("automation_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventType: text("event_type").notNull(),
  eventId: text("event_id").notNull(),
  organizationId: varchar("organization_id").references(() => organizations.id, { onDelete: "set null" }),
  source: text("source").default("internal").notNull(),
  payloadHash: text("payload_hash").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
  receivedAt: timestamp("received_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  typeEventUniqueIdx: uniqueIndex("automation_events_type_event_unique").on(table.eventType, table.eventId),
  organizationIdx: index("automation_events_org_idx").on(table.organizationId),
  typeIdx: index("automation_events_type_idx").on(table.eventType),
  receivedIdx: index("automation_events_received_idx").on(table.receivedAt),
  payloadIdx: index("automation_events_payload_gin_idx").using("gin", table.payload),
}));
export const automationRuns = pgTable("automation_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workflowId: varchar("workflow_id").references(() => automationWorkflows.id, { onDelete: "cascade" }).notNull(),
  workflowVersionId: varchar("workflow_version_id").references(() => automationWorkflowVersions.id, { onDelete: "cascade" }).notNull(),
  automationEventId: varchar("automation_event_id").references(() => automationEvents.id, { onDelete: "set null" }),
  status: text("status").default(AUTOMATION_RUN_STATUS.QUEUED).notNull(),
  input: jsonb("input").$type<Record<string, unknown>>().default({}).notNull(),
  output: jsonb("output").$type<Record<string, unknown>>().default({}).notNull(),
  error: text("error"),
  attemptCount: integer("attempt_count").default(0).notNull(),
  maxAttempts: integer("max_attempts").default(3).notNull(),
  nextAttemptAt: timestamp("next_attempt_at"),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  versionEventUniqueIdx: uniqueIndex("automation_runs_version_event_unique").on(table.workflowVersionId, table.automationEventId),
  workflowIdx: index("automation_runs_workflow_idx").on(table.workflowId),
  versionIdx: index("automation_runs_version_idx").on(table.workflowVersionId),
  eventIdx: index("automation_runs_event_idx").on(table.automationEventId),
  statusIdx: index("automation_runs_status_idx").on(table.status),
  nextAttemptIdx: index("automation_runs_next_attempt_idx").on(table.nextAttemptAt),
  createdAtIdx: index("automation_runs_created_at_idx").on(table.createdAt),
}));
export const automationStepRuns = pgTable("automation_step_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  runId: varchar("run_id").references(() => automationRuns.id, { onDelete: "cascade" }).notNull(),
  stepId: text("step_id").notNull(),
  stepType: text("step_type").notNull(),
  status: text("status").default(AUTOMATION_STEP_STATUS.QUEUED).notNull(),
  input: jsonb("input").$type<Record<string, unknown>>().default({}).notNull(),
  output: jsonb("output").$type<Record<string, unknown>>().default({}).notNull(),
  error: text("error"),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  runIdx: index("automation_step_runs_run_idx").on(table.runId),
  stepIdx: index("automation_step_runs_step_idx").on(table.stepId),
  statusIdx: index("automation_step_runs_status_idx").on(table.status),
  createdAtIdx: index("automation_step_runs_created_at_idx").on(table.createdAt),
}));
export const trainingPrograms = pgTable("training_programs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").references(() => organizations.id, { onDelete: "set null" }),
  originOrganizationId: varchar("origin_organization_id").references(() => organizations.id, { onDelete: "set null" }),
  sourceInstanceUrl: text("source_instance_url"),
  sourceTrainingId: varchar("source_training_id"),
  slug: varchar("slug", { length: 140 }).notNull(),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category"),
  audience: text("audience"),
  objectives: jsonb("objectives").$type<string[]>().default([]).notNull(),
  status: text("status").default(TRAINING_PROGRAM_STATUS.DRAFT).notNull(),
  federationVisibility: text("federation_visibility").default(FEDERATION_VISIBILITY.LOCAL).notNull(),
  federationStatus: text("federation_status").default(FEDERATION_STATUS.LOCAL_ONLY).notNull(),
  version: integer("version").default(1).notNull(),
  isFederatedCopy: boolean("is_federated_copy").default(false).notNull(),
  canonicalTrainingId: varchar("canonical_training_id"),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  slugOrgUniqueIdx: uniqueIndex("training_programs_slug_org_unique").on(table.slug, table.organizationId),
  sourceUniqueIdx: uniqueIndex("training_programs_source_unique").on(table.sourceInstanceUrl, table.sourceTrainingId),
  organizationIdx: index("training_programs_org_idx").on(table.organizationId),
  statusIdx: index("training_programs_status_idx").on(table.status),
  federationVisibilityIdx: index("training_programs_federation_visibility_idx").on(table.federationVisibility),
  federationStatusIdx: index("training_programs_federation_status_idx").on(table.federationStatus),
  updatedAtIdx: index("training_programs_updated_at_idx").on(table.updatedAt),
}));
export const trainingSessions = pgTable("training_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  trainingId: varchar("training_id").references(() => trainingPrograms.id, { onDelete: "cascade" }).notNull(),
  sourceSessionId: varchar("source_session_id"),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  locationName: text("location_name"),
  locationAddress: text("location_address"),
  city: text("city"),
  capacity: integer("capacity"),
  status: text("status").default(TRAINING_SESSION_STATUS.SCHEDULED).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  sourceUniqueIdx: uniqueIndex("training_sessions_source_unique").on(table.trainingId, table.sourceSessionId),
  trainingIdx: index("training_sessions_training_idx").on(table.trainingId),
  startsAtIdx: index("training_sessions_starts_at_idx").on(table.startsAt),
  statusIdx: index("training_sessions_status_idx").on(table.status),
  cityIdx: index("training_sessions_city_idx").on(table.city),
}));
export const trainingSyncRuns = pgTable("training_sync_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  direction: text("direction").notNull(),
  status: text("status").default(TRAINING_SYNC_STATUS.PENDING).notNull(),
  sourceOrganizationId: varchar("source_organization_id").references(() => organizations.id, { onDelete: "set null" }),
  targetOrganizationId: varchar("target_organization_id").references(() => organizations.id, { onDelete: "set null" }),
  relationId: varchar("relation_id").references(() => organizationRelations.id, { onDelete: "set null" }),
  pushedCount: integer("pushed_count").default(0).notNull(),
  pulledCount: integer("pulled_count").default(0).notNull(),
  skippedCount: integer("skipped_count").default(0).notNull(),
  errorCount: integer("error_count").default(0).notNull(),
  error: text("error"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  directionIdx: index("training_sync_runs_direction_idx").on(table.direction),
  statusIdx: index("training_sync_runs_status_idx").on(table.status),
  sourceIdx: index("training_sync_runs_source_idx").on(table.sourceOrganizationId),
  targetIdx: index("training_sync_runs_target_idx").on(table.targetOrganizationId),
  startedAtIdx: index("training_sync_runs_started_at_idx").on(table.startedAt),
}));
// Loan items table - Matériel disponible au prêt
export const loanItems = pgTable("loan_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  lenderName: text("lender_name").notNull(), // Nom du JD qui prête (texte libre)
  photoUrl: text("photo_url"), // URL de la photo uploadée
  status: text("status").default(LOAN_STATUS.PENDING).notNull(), // pending, available, borrowed, unavailable
  proposedBy: text("proposed_by").notNull(), // Nom de la personne qui propose
  proposedByEmail: text("proposed_by_email").notNull(), // Email de la personne qui propose
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: text("updated_by"), // Email de l'admin qui a modifié
}, (table) => ({
  statusIdx: index("loan_items_status_idx").on(table.status),
  createdAtIdx: index("loan_items_created_at_idx").on(table.createdAt),
  // Index pour optimiser les recherches textuelles (GIN index pour ILIKE)
  titleSearchIdx: index("loan_items_title_search_idx").on(table.title),
  // Index composite pour les requêtes fréquentes (status + createdAt)
  statusCreatedIdx: index("loan_items_status_created_idx").on(table.status, table.createdAt),
}));
// Inscriptions table  
export const inscriptions = pgTable("inscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: varchar("event_id").references(() => events.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company"), // Société (optionnel)
  phone: text("phone"), // Téléphone (optionnel)
  comments: text("comments"), // Commentaires lors de l'inscription (accompagnants, régime alimentaire, etc.)
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  // Contrainte unique: un email ne peut s'inscrire qu'une seule fois par événement
  uniqueRegistrationPerEmail: unique().on(table.eventId, table.email),
  eventIdIdx: index("inscriptions_event_id_idx").on(table.eventId),
}));
// Unsubscriptions table - for people declaring they cannot attend an event
export const unsubscriptions = pgTable("unsubscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: varchar("event_id").references(() => events.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  comments: text("comments"), // Raison de l'absence, commentaires, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  // Contrainte unique: un email ne peut se désinscrire qu'une seule fois par événement
  uniqueUnsubscriptionPerEmail: unique().on(table.eventId, table.email),
}));
// Push subscriptions table for PWA notifications
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userEmail: text("user_email"), // Optional: link to user if logged in
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  endpointIdx: index("push_subscriptions_endpoint_idx").on(table.endpoint),
  emailIdx: index("push_subscriptions_email_idx").on(table.userEmail),
}));
// Notifications table - Grouped by project/offer with metadata
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(), // ID of the user receiving the notification
  type: text("type").notNull(), // "idea_update", "event_update", "loan_update", etc.
  title: text("title").notNull(),
  body: text("body").notNull(),
  icon: text("icon"), // Icon URL or emoji
  isRead: boolean("is_read").default(false).notNull(),
  // Metadata for grouping and filtering by project/offer
  metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`), // {projectId?, offerId?, taskId?, entityType?, entityId?, priority?}
  // Link to the entity that triggered the notification
  entityType: text("entity_type"), // "idea", "event", "loan_item", "patron_proposal", etc.
  entityId: varchar("entity_id"), // ID of the entity
  relatedProjectId: varchar("related_project_id"), // Optional: link to project
  relatedOfferId: varchar("related_offer_id"), // Optional: link to offer
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("notifications_user_id_idx").on(table.userId),
  typeIdx: index("notifications_type_idx").on(table.type),
  isReadIdx: index("notifications_is_read_idx").on(table.isRead),
  entityIdx: index("notifications_entity_idx").on(table.entityType, table.entityId),
  projectIdIdx: index("notifications_project_id_idx").on(table.relatedProjectId),
  offerIdIdx: index("notifications_offer_id_idx").on(table.relatedOfferId),
  metadataProjectIdx: index("notifications_metadata_project_idx").on(
    sql`(metadata->>'projectId')`
  ),
  metadataOfferIdx: index("notifications_metadata_offer_idx").on(
    sql`(metadata->>'offerId')`
  ),
  createdAtIdx: index("notifications_created_at_idx").on(table.createdAt.desc()),
}));
