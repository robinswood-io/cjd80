// @rbw-module komuno:shared/schema/schema-11
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 11/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, index, serial, date, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { ADMIN_ROLES, EVENT_BUDGET_LINE_STATUS } from "./schema-01";
import { eventObjectives, eventOperationPlans, eventSupplierCandidates, eventSupplierCommitments, eventSupplierQuotes, eventSyndications, eventWorkstreams, events, organizations } from "./schema-02";
import { inscriptions, unsubscriptions } from "./schema-03";
import { developmentRequests, memberActivities, members } from "./schema-04";
import { eventSponsorships, memberGroupMemberships, sanitizeText } from "./schema-05";

export const getRolePermissions = (role: string): string[] => {
  switch (role) {
    case ADMIN_ROLES.SUPER_ADMIN:
      return ['Toutes les permissions', 'Gestion des administrateurs'];
    case ADMIN_ROLES.IDEAS_READER:
      return ['Consultation des idées', 'Consultation des formulaires'];
    case ADMIN_ROLES.IDEAS_MANAGER:
      return ['Consultation des idées', 'Modification des idées', 'Suppression des idées', 'Gestion des votes', 'Gestion des formulaires', 'Gestion des formations', 'Gestion des intégrations', 'Gestion des automations'];
    case ADMIN_ROLES.EVENTS_READER:
      return ['Consultation des événements', 'Consultation du pilotage événements', 'Consultation des formulaires'];
    case ADMIN_ROLES.EVENTS_MANAGER:
      return ['Consultation des événements', 'Modification des événements', 'Suppression des événements', 'Gestion des inscriptions et absences', 'Pilotage opérationnel des événements', 'Gestion des formulaires', 'Gestion des formations', 'Gestion des intégrations', 'Gestion des automations'];
    default:
      return [];
  }
};
// Development requests validation schemas
export const insertDevelopmentRequestSchema = createInsertSchema(developmentRequests).pick({
  title: true,
  description: true,
  type: true,
  priority: true,
  requestedBy: true,
  requestedByName: true,
} as const).extend({
  title: z.string()
    .min(5, "Le titre doit contenir au moins 5 caractères")
    .max(200, "Le titre ne peut pas dépasser 200 caractères")
    .transform(sanitizeText),
  description: z.string()
    .min(20, "La description doit contenir au moins 20 caractères")
    .max(3000, "La description ne peut pas dépasser 3000 caractères")
    .transform(sanitizeText),
  type: z.enum(["bug", "feature"], {
    message: "Le type doit être 'bug' ou 'feature'"
  }),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  requestedBy: z.string().email("Email invalide").transform(sanitizeText),
  requestedByName: z.string()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom ne peut pas dépasser 100 caractères")
    .transform(sanitizeText),
});
export const updateDevelopmentRequestSchema = z.object({
  title: z.string()
    .min(5, "Le titre doit contenir au moins 5 caractères")
    .max(200, "Le titre ne peut pas dépasser 200 caractères")
    .optional()
    .transform((value) => value ? sanitizeText(value) : undefined),
  description: z.string()
    .min(20, "La description doit contenir au moins 20 caractères")
    .max(3000, "La description ne peut pas dépasser 3000 caractères")
    .optional()
    .transform((value) => value ? sanitizeText(value) : undefined),
  type: z.enum(["bug", "feature"], {
    message: "Le type doit être 'bug' ou 'feature'"
  }).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  adminComment: z.string()
    .max(1000, "Le commentaire ne peut pas dépasser 1000 caractères")
    .optional()
    .transform((value) => value ? sanitizeText(value) : undefined),
  status: z.enum(["pending", "in_progress", "done", "cancelled", "open", "closed"]).optional(),
  githubStatus: z.enum(["open", "closed"]).optional(),
  githubIssueNumber: z.number().int().positive().optional(),
  githubIssueUrl: z.string().url().optional(),
  lastSyncedAt: z.date().optional(),
});
// Schéma spécial pour les mises à jour de statut par le super administrateur
export const updateDevelopmentRequestStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "done", "cancelled", "open", "closed"]),
  adminComment: z.string()
    .max(1000, "Le commentaire ne peut pas dépasser 1000 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  lastStatusChangeBy: z.string().email("Email invalide").transform(sanitizeText),
});
// Type definitions
export type DevelopmentRequest = typeof developmentRequests.$inferSelect;
export type InsertDevelopmentRequest = z.infer<typeof insertDevelopmentRequestSchema>;
// Financial planning constants
export const FINANCIAL_PERIOD = {
  MONTH: "month",
  QUARTER: "quarter",
  YEAR: "year"
} as const;
export type FinancialPeriod = typeof FINANCIAL_PERIOD[keyof typeof FINANCIAL_PERIOD];
export const FINANCIAL_CATEGORY_TYPE = {
  INCOME: "income",
  EXPENSE: "expense"
} as const;
export type FinancialCategoryType = typeof FINANCIAL_CATEGORY_TYPE[keyof typeof FINANCIAL_CATEGORY_TYPE];
export const FORECAST_CONFIDENCE = {
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low"
} as const;
export type ForecastConfidence = typeof FORECAST_CONFIDENCE[keyof typeof FORECAST_CONFIDENCE];
export const FORECAST_BASED_ON = {
  HISTORICAL: "historical",
  ESTIMATE: "estimate"
} as const;
export type ForecastBasedOn = typeof FORECAST_BASED_ON[keyof typeof FORECAST_BASED_ON];
// Financial categories table - Catégories budgétaires
export const financialCategories = pgTable("financial_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(), // income or expense
  parentId: varchar("parent_id"), // Catégorie parente (hiérarchie) - référence ajoutée via relation
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  typeIdx: index("financial_categories_type_idx").on(table.type),
  parentIdIdx: index("financial_categories_parent_id_idx").on(table.parentId),
  nameIdx: index("financial_categories_name_idx").on(table.name),
}));
// Financial budgets table - Budgets prévisionnels
export const financialBudgets = pgTable("financial_budgets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  category: varchar("category").references(() => financialCategories.id, { onDelete: "restrict" }).notNull(),
  period: text("period").notNull(), // month, quarter, year
  year: integer("year").notNull(),
  month: integer("month"), // 1-12 si period = month
  quarter: integer("quarter"), // 1-4 si period = quarter
  amountInCents: integer("amount_in_cents").notNull(), // Montant en centimes
  description: text("description"),
  createdBy: text("created_by").notNull(), // Email admin
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  categoryIdx: index("financial_budgets_category_idx").on(table.category),
  periodIdx: index("financial_budgets_period_idx").on(table.period),
  yearIdx: index("financial_budgets_year_idx").on(table.year),
  periodYearIdx: index("financial_budgets_period_year_idx").on(table.period, table.year),
}));
// Financial expenses table - Dépenses réelles
export const financialExpenses = pgTable("financial_expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: varchar("category").references(() => financialCategories.id, { onDelete: "restrict" }).notNull(),
  description: text("description").notNull(),
  amountInCents: integer("amount_in_cents").notNull(), // Montant en centimes
  expenseDate: date("expense_date").notNull(), // Date de la dépense (format YYYY-MM-DD)
  paymentMethod: text("payment_method"), // cash, card, transfer, check, etc.
  vendor: text("vendor"), // Fournisseur/prestataire
  budgetId: varchar("budget_id").references(() => financialBudgets.id, { onDelete: "set null" }), // Budget associé (optionnel)
  receiptUrl: text("receipt_url"), // URL du justificatif (upload)
  createdBy: text("created_by").notNull(), // Email admin
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  categoryIdx: index("financial_expenses_category_idx").on(table.category),
  expenseDateIdx: index("financial_expenses_expense_date_idx").on(table.expenseDate.desc()),
  budgetIdIdx: index("financial_expenses_budget_id_idx").on(table.budgetId),
  createdByIdx: index("financial_expenses_created_by_idx").on(table.createdBy),
}));
// Financial forecasts table - Prévisions de revenus
export const financialForecasts = pgTable("financial_forecasts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: varchar("category").references(() => financialCategories.id, { onDelete: "restrict" }).notNull(),
  period: text("period").notNull(), // month, quarter, year
  year: integer("year").notNull(),
  month: integer("month"), // 1-12 si period = month
  quarter: integer("quarter"), // 1-4 si period = quarter
  forecastedAmountInCents: integer("forecasted_amount_in_cents").notNull(), // Montant prévu en centimes
  confidence: text("confidence").default(FORECAST_CONFIDENCE.MEDIUM).notNull(), // high, medium, low
  basedOn: text("based_on").default(FORECAST_BASED_ON.HISTORICAL).notNull(), // historical, estimate
  notes: text("notes"), // Notes sur la prévision
  createdBy: text("created_by").notNull(), // Email admin
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  categoryIdx: index("financial_forecasts_category_idx").on(table.category),
  periodIdx: index("financial_forecasts_period_idx").on(table.period),
  yearIdx: index("financial_forecasts_year_idx").on(table.year),
  periodYearIdx: index("financial_forecasts_period_year_idx").on(table.period, table.year),
}));
// Financial revenues table - Revenus réels (donations, grants, sponsorships)
export const financialRevenues = pgTable("financial_revenues", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // donation, grant, sponsorship, other
  description: text("description").notNull(),
  amountInCents: integer("amount_in_cents").notNull(), // Montant en centimes
  revenueDate: date("revenue_date").notNull(), // Date du revenu (format YYYY-MM-DD)
  memberEmail: text("member_email"), // Email du membre (si applicable)
  patronId: varchar("patron_id"), // ID du mécène (si applicable)
  paymentMethod: text("payment_method"), // cash, check, bank_transfer, card (optionnel)
  status: text("status").default("confirmed").notNull(), // pending, confirmed, cancelled
  receiptUrl: text("receipt_url"), // URL du justificatif (upload)
  notes: text("notes"), // Notes supplémentaires
  createdBy: text("created_by").notNull(), // Email admin
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  typeIdx: index("financial_revenues_type_idx").on(table.type),
  revenueDateIdx: index("financial_revenues_revenue_date_idx").on(table.revenueDate.desc()),
  memberEmailIdx: index("financial_revenues_member_email_idx").on(table.memberEmail),
  patronIdIdx: index("financial_revenues_patron_id_idx").on(table.patronId),
  statusIdx: index("financial_revenues_status_idx").on(table.status),
  createdByIdx: index("financial_revenues_created_by_idx").on(table.createdBy),
}));
export const eventBudgetLines = pgTable("event_budget_lines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: varchar("event_id").references(() => events.id, { onDelete: "cascade" }).notNull(),
  workstreamId: varchar("workstream_id").references(() => eventWorkstreams.id, { onDelete: "set null" }),
  supplierId: varchar("supplier_id").references(() => eventSupplierCandidates.id, { onDelete: "set null" }),
  quoteId: varchar("quote_id").references(() => eventSupplierQuotes.id, { onDelete: "set null" }),
  commitmentId: varchar("commitment_id").references(() => eventSupplierCommitments.id, { onDelete: "set null" }),
  financialBudgetId: varchar("financial_budget_id").references(() => financialBudgets.id, { onDelete: "set null" }),
  financialExpenseId: varchar("financial_expense_id").references(() => financialExpenses.id, { onDelete: "set null" }),
  financialRevenueId: varchar("financial_revenue_id").references(() => financialRevenues.id, { onDelete: "set null" }),
  type: text("type").notNull(),
  label: text("label").notNull(),
  category: text("category"),
  plannedAmountInCents: integer("planned_amount_in_cents").default(0).notNull(),
  committedAmountInCents: integer("committed_amount_in_cents").default(0).notNull(),
  actualAmountInCents: integer("actual_amount_in_cents").default(0).notNull(),
  currency: varchar("currency", { length: 3 }).default("EUR").notNull(),
  status: text("status").default(EVENT_BUDGET_LINE_STATUS.PLANNED).notNull(),
  notes: text("notes"),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  eventIdx: index("event_budget_lines_event_idx").on(table.eventId),
  workstreamIdx: index("event_budget_lines_workstream_idx").on(table.workstreamId),
  supplierIdx: index("event_budget_lines_supplier_idx").on(table.supplierId),
  typeIdx: index("event_budget_lines_type_idx").on(table.type),
  statusIdx: index("event_budget_lines_status_idx").on(table.status),
  financialBudgetIdx: index("event_budget_lines_financial_budget_idx").on(table.financialBudgetId),
}));
export const eventsRelations = relations(events, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [events.organizationId],
    references: [organizations.id],
  }),
  originOrganization: one(organizations, {
    fields: [events.originOrganizationId],
    references: [organizations.id],
  }),
  inscriptions: many(inscriptions),
  unsubscriptions: many(unsubscriptions),
  sponsorships: many(eventSponsorships),
  syndications: many(eventSyndications),
  operationPlans: many(eventOperationPlans),
  workstreams: many(eventWorkstreams),
  supplierCandidates: many(eventSupplierCandidates),
  supplierQuotes: many(eventSupplierQuotes),
  supplierCommitments: many(eventSupplierCommitments),
  objectives: many(eventObjectives),
  budgetLines: many(eventBudgetLines),
}));
export const eventWorkstreamsRelations = relations(eventWorkstreams, ({ one, many }) => ({
  event: one(events, {
    fields: [eventWorkstreams.eventId],
    references: [events.id],
  }),
  supplierCandidates: many(eventSupplierCandidates),
  supplierQuotes: many(eventSupplierQuotes),
  supplierCommitments: many(eventSupplierCommitments),
  budgetLines: many(eventBudgetLines),
}));
export const eventSupplierCandidatesRelations = relations(eventSupplierCandidates, ({ one, many }) => ({
  event: one(events, {
    fields: [eventSupplierCandidates.eventId],
    references: [events.id],
  }),
  workstream: one(eventWorkstreams, {
    fields: [eventSupplierCandidates.workstreamId],
    references: [eventWorkstreams.id],
  }),
  quotes: many(eventSupplierQuotes),
  commitments: many(eventSupplierCommitments),
  budgetLines: many(eventBudgetLines),
}));
export const eventSupplierQuotesRelations = relations(eventSupplierQuotes, ({ one, many }) => ({
  event: one(events, {
    fields: [eventSupplierQuotes.eventId],
    references: [events.id],
  }),
  supplier: one(eventSupplierCandidates, {
    fields: [eventSupplierQuotes.supplierId],
    references: [eventSupplierCandidates.id],
  }),
  workstream: one(eventWorkstreams, {
    fields: [eventSupplierQuotes.workstreamId],
    references: [eventWorkstreams.id],
  }),
  commitments: many(eventSupplierCommitments),
  budgetLines: many(eventBudgetLines),
}));
export const eventSupplierCommitmentsRelations = relations(eventSupplierCommitments, ({ one, many }) => ({
  event: one(events, {
    fields: [eventSupplierCommitments.eventId],
    references: [events.id],
  }),
  supplier: one(eventSupplierCandidates, {
    fields: [eventSupplierCommitments.supplierId],
    references: [eventSupplierCandidates.id],
  }),
  quote: one(eventSupplierQuotes, {
    fields: [eventSupplierCommitments.quoteId],
    references: [eventSupplierQuotes.id],
  }),
  workstream: one(eventWorkstreams, {
    fields: [eventSupplierCommitments.workstreamId],
    references: [eventWorkstreams.id],
  }),
  budgetLines: many(eventBudgetLines),
}));
export const eventBudgetLinesRelations = relations(eventBudgetLines, ({ one }) => ({
  event: one(events, {
    fields: [eventBudgetLines.eventId],
    references: [events.id],
  }),
  workstream: one(eventWorkstreams, {
    fields: [eventBudgetLines.workstreamId],
    references: [eventWorkstreams.id],
  }),
  supplier: one(eventSupplierCandidates, {
    fields: [eventBudgetLines.supplierId],
    references: [eventSupplierCandidates.id],
  }),
  quote: one(eventSupplierQuotes, {
    fields: [eventBudgetLines.quoteId],
    references: [eventSupplierQuotes.id],
  }),
  commitment: one(eventSupplierCommitments, {
    fields: [eventBudgetLines.commitmentId],
    references: [eventSupplierCommitments.id],
  }),
}));
export type EventBudgetLine = typeof eventBudgetLines.$inferSelect;
// Subscription types table - Types de cotisations (monthly, quarterly, yearly)
export const subscriptionTypes = pgTable("subscription_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull().unique(),
  description: text("description"),
  amountInCents: integer("amount_in_cents").notNull(),
  durationType: varchar("duration_type", { length: 20 }).notNull(), // 'monthly' | 'quarterly' | 'yearly'
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  nameIdx: index("subscription_types_name_idx").on(table.name),
  durationTypeIdx: index("subscription_types_duration_type_idx").on(table.durationType),
  isActiveIdx: index("subscription_types_is_active_idx").on(table.isActive),
}));
// Member subscriptions table - Historique des souscriptions des membres
export const memberSubscriptions = pgTable("member_subscriptions", {
  id: serial("id").primaryKey(),
  memberEmail: varchar("member_email", { length: 255 }).notNull().references(() => members.email),
  amountInCents: integer("amount_in_cents").notNull(), // Stocké en centimes comme pour les donations
  startDate: date("start_date").notNull(), // Format YYYY-MM-DD
  endDate: date("end_date").notNull(), // Format YYYY-MM-DD
  subscriptionType: text("subscription_type").notNull(), // "monthly", "quarterly", "yearly"
  subscriptionTypeId: uuid("subscription_type_id").references(() => subscriptionTypes.id, { onDelete: "set null" }),
  status: text("status").default("active").notNull(), // "active", "expired", "cancelled"
  paymentMethod: text("payment_method"), // "cash", "check", "bank_transfer", "card" (optionnel)
  assignedBy: varchar("assigned_by", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  memberEmailIdx: index("member_subscriptions_member_email_idx").on(table.memberEmail),
  startDateIdx: index("member_subscriptions_start_date_idx").on(table.startDate.desc()),
  statusIdx: index("member_subscriptions_status_idx").on(table.status),
  subscriptionTypeIdIdx: index("member_subscriptions_subscription_type_id_idx").on(table.subscriptionTypeId),
}));
export const membersRelations = relations(members, ({ many }) => ({
  activities: many(memberActivities),
  subscriptions: many(memberSubscriptions),
  groupMemberships: many(memberGroupMemberships),
}));
