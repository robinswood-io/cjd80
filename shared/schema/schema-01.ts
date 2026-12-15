// @rbw-module komuno:shared/schema/schema-01
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 1/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, unique, index } from "drizzle-orm/pg-core";

// Admin roles definition
export const ADMIN_ROLES = {
  SUPER_ADMIN: "super_admin",
  IDEAS_READER: "ideas_reader", 
  IDEAS_MANAGER: "ideas_manager",
  EVENTS_READER: "events_reader",
  EVENTS_MANAGER: "events_manager"
} as const;
// AdminRole type derived from ADMIN_ROLES
export type AdminRole = typeof ADMIN_ROLES[keyof typeof ADMIN_ROLES];
// Admin status definition
export const ADMIN_STATUS = {
  PENDING: "pending",    // En attente de validation
  ACTIVE: "active",      // Compte validé et actif
  INACTIVE: "inactive"   // Compte désactivé
} as const;
// Admin users table  
export const admins = pgTable("admins", {
  email: text("email").primaryKey(),
  firstName: text("first_name").default("Admin").notNull(),
  lastName: text("last_name").default("User").notNull(),
  password: text("password"),
  addedBy: text("added_by"),
  role: text("role").default(ADMIN_ROLES.IDEAS_READER).notNull(), // Rôle par défaut : consultation des idées
  status: text("status").default(ADMIN_STATUS.PENDING).notNull(), // Statut par défaut : en attente
  isActive: boolean("is_active").default(true).notNull(), // Permet de désactiver un admin sans le supprimer
  notificationEmail: text("notification_email"), // Email réel pour les notifications (rappels tâches, etc.)
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  roleIdx: index("admins_role_idx").on(table.role),
  statusIdx: index("admins_status_idx").on(table.status),
  activeIdx: index("admins_active_idx").on(table.isActive),
}));
// Password reset tokens table - Tokens pour la réinitialisation de mot de passe
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().references(() => admins.email, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  emailIdx: index("password_reset_tokens_email_idx").on(table.email),
  tokenIdx: index("password_reset_tokens_token_idx").on(table.token),
  expiresAtIdx: index("password_reset_tokens_expires_at_idx").on(table.expiresAt),
}));
// Status constants for ideas and events
export const IDEA_STATUS = {
  PENDING: "pending",
  APPROVED: "approved", 
  REJECTED: "rejected",
  UNDER_REVIEW: "under_review",
  POSTPONED: "postponed",
  COMPLETED: "completed"
} as const;
export const EVENT_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
  CANCELLED: "cancelled", 
  POSTPONED: "postponed",
  COMPLETED: "completed"
} as const;
export const LOAN_STATUS = {
  PENDING: "pending",
  AVAILABLE: "available",
  BORROWED: "borrowed",
  UNAVAILABLE: "unavailable"
} as const;
export const SURVEY_FORM_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
  CLOSED: "closed",
} as const;
export const SURVEY_QUESTION_TYPE = {
  TEXT: "text",
  TEXTAREA: "textarea",
  EMAIL: "email",
  PHONE: "phone",
  NUMBER: "number",
  DATE: "date",
  SELECT: "select",
  RADIO: "radio",
  MULTISELECT: "multiselect",
  CHECKBOX: "checkbox",
  RATING: "rating",
} as const;
export const INTEGRATION_PROVIDER = {
  HELLOASSO: "helloasso",
  STRIPE: "stripe",
  BREVO: "brevo",
  GOOGLE_CALENDAR: "google_calendar",
  MICROSOFT_CALENDAR: "microsoft_calendar",
  ICS: "ics",
  WEBHOOK: "webhook",
} as const;
export const INTEGRATION_STATUS = {
  DISCONNECTED: "disconnected",
  CONNECTED: "connected",
  ERROR: "error",
  DISABLED: "disabled",
} as const;
export const INTEGRATION_AUTH_TYPE = {
  NONE: "none",
  API_KEY: "api_key",
  OAUTH: "oauth",
  WEBHOOK_SECRET: "webhook_secret",
} as const;
export const INTEGRATION_SYNC_STATUS = {
  PENDING: "pending",
  RUNNING: "running",
  SUCCESS: "success",
  FAILED: "failed",
  PARTIAL: "partial",
} as const;
export const INTEGRATION_WEBHOOK_STATUS = {
  RECEIVED: "received",
  PROCESSED: "processed",
  IGNORED: "ignored",
  FAILED: "failed",
} as const;
export const INTEGRATION_OUTBOUND_WEBHOOK_STATUS = {
  PENDING: "pending",
  DELIVERED: "delivered",
  FAILED: "failed",
  RETRYING: "retrying",
  SKIPPED: "skipped",
} as const;
export const AUTOMATION_WORKFLOW_STATUS = {
  DRAFT: "draft",
  ACTIVE: "active",
  PAUSED: "paused",
  ARCHIVED: "archived",
} as const;
export const AUTOMATION_RUN_STATUS = {
  QUEUED: "queued",
  RUNNING: "running",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  SKIPPED: "skipped",
  CANCELLED: "cancelled",
} as const;
export const AUTOMATION_STEP_STATUS = {
  QUEUED: "queued",
  RUNNING: "running",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  SKIPPED: "skipped",
} as const;
export const AUTOMATION_STEP_TYPE = {
  CONDITION: "condition",
  WEBHOOK_EMIT: "action.webhook.emit",
  MEMBER_TASK_CREATE: "action.member_task.create",
  AUDIT_RECORD: "action.audit.record",
  NOOP: "action.noop",
} as const;
export const TRAINING_PROGRAM_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
  ARCHIVED: "archived",
} as const;
export const TRAINING_SESSION_STATUS = {
  SCHEDULED: "scheduled",
  FULL: "full",
  CANCELLED: "cancelled",
  COMPLETED: "completed",
} as const;
export const TRAINING_INTEREST_STATUS = {
  NEW: "new",
  CONTACTED: "contacted",
  CONFIRMED: "confirmed",
  DECLINED: "declined",
  ARCHIVED: "archived",
} as const;
export const TRAINING_SYNC_STATUS = {
  PENDING: "pending",
  RUNNING: "running",
  SUCCESS: "success",
  FAILED: "failed",
  PARTIAL: "partial",
} as const;
export const TRAINING_SYNC_DIRECTION = {
  DOWNSTREAM_CATALOG: "downstream_catalog",
  UPSTREAM_INTERESTS: "upstream_interests",
} as const;
export const EVENT_OPERATION_STATUS = {
  PLANNING: "planning",
  IN_PROGRESS: "in_progress",
  READY: "ready",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;
export const EVENT_OPERATION_RISK_LEVEL = {
  LOW: "low",
  NORMAL: "normal",
  HIGH: "high",
  CRITICAL: "critical",
} as const;
export const EVENT_WORKSTREAM_STATUS = {
  TODO: "todo",
  IN_PROGRESS: "in_progress",
  BLOCKED: "blocked",
  DONE: "done",
  CANCELLED: "cancelled",
} as const;
export const EVENT_SUPPLIER_STATUS = {
  IDENTIFIED: "identified",
  CONTACTED: "contacted",
  QUOTE_REQUESTED: "quote_requested",
  SELECTED: "selected",
  REJECTED: "rejected",
  CANCELLED: "cancelled",
} as const;
export const EVENT_QUOTE_STATUS = {
  REQUESTED: "requested",
  RECEIVED: "received",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  EXPIRED: "expired",
} as const;
export const EVENT_COMMITMENT_STATUS = {
  PLANNED: "planned",
  CONTRACTED: "contracted",
  DELIVERED: "delivered",
  PAID: "paid",
  CANCELLED: "cancelled",
} as const;
export const EVENT_OBJECTIVE_TYPE = {
  PARTICIPANTS: "participants",
  REVENUE: "revenue",
  MARGIN: "margin",
  SPONSORS: "sponsors",
  SATISFACTION: "satisfaction",
  CUSTOM: "custom",
} as const;
export const EVENT_OBJECTIVE_STATUS = {
  TRACKING: "tracking",
  AT_RISK: "at_risk",
  ACHIEVED: "achieved",
  MISSED: "missed",
} as const;
export const EVENT_BUDGET_LINE_TYPE = {
  INCOME: "income",
  EXPENSE: "expense",
} as const;
export const EVENT_BUDGET_LINE_STATUS = {
  PLANNED: "planned",
  COMMITTED: "committed",
  ACTUAL: "actual",
  CANCELLED: "cancelled",
} as const;
// Ideas table - Flexible status workflow management
export const ideas = pgTable("ideas", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  proposedBy: text("proposed_by").notNull(),
  proposedByEmail: text("proposed_by_email").notNull(),
  status: text("status").default(IDEA_STATUS.PENDING).notNull(), // pending, approved, rejected, under_review, postponed, completed
  featured: boolean("featured").default(false).notNull(), // Mise en avant de l'idée
  deadline: timestamp("deadline"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: text("updated_by"),
}, (table) => ({
  statusIdx: index("ideas_status_idx").on(table.status),
  emailIdx: index("ideas_email_idx").on(table.proposedByEmail),
  featuredIdx: index("ideas_featured_idx").on(table.featured),
  createdAtIdx: index("ideas_created_at_idx").on(table.createdAt),
}));
// Votes table
export const votes = pgTable("votes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ideaId: varchar("idea_id").references(() => ideas.id, { onDelete: "cascade" }).notNull(),
  voterName: text("voter_name").notNull(),
  voterEmail: text("voter_email").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  // Contrainte unique: un email ne peut voter qu'une seule fois par idée
  uniqueVotePerEmail: unique().on(table.ideaId, table.voterEmail),
  ideaIdIdx: index("votes_idea_id_idx").on(table.ideaId),
}));
// Federation / organization hierarchy
export const ORGANIZATION_TYPE = {
  NETWORK: "network",
  REGION: "region",
  SECTION: "section",
  PARTNER: "partner",
  EXTERNAL: "external",
} as const;
export type OrganizationType = typeof ORGANIZATION_TYPE[keyof typeof ORGANIZATION_TYPE];
export const ORGANIZATION_RELATION_TYPE = {
  REGION_SECTION: "region_section",
  PARTNER: "partner",
  SHARED_PROJECT: "shared_project",
} as const;
export const FEDERATION_VISIBILITY = {
  LOCAL: "local",
  PARENT_REGION: "parent_region",
  CHILD_SECTIONS: "child_sections",
  NETWORK: "network",
  SELECTED_ORGANIZATIONS: "selected_organizations",
} as const;
export const FEDERATION_STATUS = {
  LOCAL_ONLY: "local_only",
  PROPOSED_TO_REGION: "proposed_to_region",
  ACCEPTED_BY_REGION: "accepted_by_region",
  PUBLISHED_TO_SECTIONS: "published_to_sections",
  IMPORTED: "imported",
} as const;
export const SYNDICATION_DIRECTION = {
  UPWARD: "upward",
  DOWNWARD: "downward",
  LATERAL: "lateral",
} as const;
export const SYNDICATION_STATUS = {
  DRAFT: "draft",
  PROPOSED: "proposed",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  REVOKED: "revoked",
  AUTO_ACCEPTED: "auto_accepted",
} as const;
export const FEDERATION_SYNC_STATUS = {
  LOCAL: "local",
  PENDING: "pending",
  SYNCED: "synced",
  FAILED: "failed",
  RECEIVED: "received",
  IDLE: "idle",
} as const;
export const organizationNetworks = pgTable("organization_networks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  slugIdx: index("organization_networks_slug_idx").on(table.slug),
  activeIdx: index("organization_networks_active_idx").on(table.isActive),
}));
