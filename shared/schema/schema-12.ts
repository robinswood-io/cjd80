// @rbw-module komuno:shared/schema/schema-12
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 12/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { admins } from "./schema-01";
import { inscriptions, notifications } from "./schema-03";
import { PAYMENT_METHODS, SUBSCRIPTION_STATUS, SUBSCRIPTION_TYPES, members, patrons } from "./schema-04";
import { brandingConfig, emailConfig, featureConfig } from "./schema-05";
import { insertAdminSchema } from "./schema-07";
import { insertInscriptionSchema } from "./schema-08";
import { type Admin, type Inscription, type InsertAdmin, type InsertInscription } from "./schema-10";
import { financialBudgets, financialCategories, financialExpenses, financialForecasts, financialRevenues, memberSubscriptions, subscriptionTypes } from "./schema-11";

// Member subscriptions schemas
export const insertMemberSubscriptionSchema = createInsertSchema(memberSubscriptions)
  .omit({
    id: true,
    createdAt: true,
  } as const)
  .extend({
    subscriptionType: z.enum([
      SUBSCRIPTION_TYPES.MONTHLY,
      SUBSCRIPTION_TYPES.QUARTERLY,
      SUBSCRIPTION_TYPES.YEARLY,
    ]),
    status: z.enum([
      SUBSCRIPTION_STATUS.ACTIVE,
      SUBSCRIPTION_STATUS.EXPIRED,
      SUBSCRIPTION_STATUS.CANCELLED,
    ]).optional().default(SUBSCRIPTION_STATUS.ACTIVE),
    paymentMethod: z.enum([
      PAYMENT_METHODS.CASH,
      PAYMENT_METHODS.CHECK,
      PAYMENT_METHODS.BANK_TRANSFER,
      PAYMENT_METHODS.CARD,
    ]).optional().nullable(),
  });
export type InsertMemberSubscription = z.infer<typeof insertMemberSubscriptionSchema>;
export type MemberSubscription = typeof memberSubscriptions.$inferSelect;
// Financial categories relations
export const financialCategoriesRelations = relations(financialCategories, ({ one, many }) => ({
  parent: one(financialCategories, {
    fields: [financialCategories.parentId],
    references: [financialCategories.id],
    relationName: "categoryParent",
  }),
  children: many(financialCategories, {
    relationName: "categoryParent",
  }),
  budgets: many(financialBudgets),
  expenses: many(financialExpenses),
  forecasts: many(financialForecasts),
}));
// Financial budgets relations
export const financialBudgetsRelations = relations(financialBudgets, ({ one, many }) => ({
  category: one(financialCategories, {
    fields: [financialBudgets.category],
    references: [financialCategories.id],
  }),
  expenses: many(financialExpenses),
}));
// Financial expenses relations
export const financialExpensesRelations = relations(financialExpenses, ({ one }) => ({
  category: one(financialCategories, {
    fields: [financialExpenses.category],
    references: [financialCategories.id],
  }),
  budget: one(financialBudgets, {
    fields: [financialExpenses.budgetId],
    references: [financialBudgets.id],
  }),
}));
// Financial forecasts relations
export const financialForecastsRelations = relations(financialForecasts, ({ one }) => ({
  category: one(financialCategories, {
    fields: [financialForecasts.category],
    references: [financialCategories.id],
  }),
}));
// Financial revenues relations
export const financialRevenuesRelations = relations(financialRevenues, ({ one }) => ({
  member: one(members, {
    fields: [financialRevenues.memberEmail],
    references: [members.email],
  }),
  patron: one(patrons, {
    fields: [financialRevenues.patronId],
    references: [patrons.id],
  }),
}));
// Subscription types relations
export const subscriptionTypesRelations = relations(subscriptionTypes, ({ many }) => ({
  subscriptions: many(memberSubscriptions),
}));
// Update member subscriptions relations to include subscription type
export const memberSubscriptionsRelations = relations(memberSubscriptions, ({ one }) => ({
  member: one(members, {
    fields: [memberSubscriptions.memberEmail],
    references: [members.email],
  }),
  subscriptionType: one(subscriptionTypes, {
    fields: [memberSubscriptions.subscriptionTypeId],
    references: [subscriptionTypes.id],
  }),
}));
// Branding configuration schemas - Pure Zod v4 schema
export const insertBrandingConfigSchema = z.object({
  key: z.string().min(1, "Key requis"),
  config: z.string().refine((val) => {
    try {
      JSON.parse(val);
      return true;
    } catch {
      return false;
    }
  }, { message: "Config must be valid JSON" }),
  createdAt: z.date().optional(),
});
export type InsertBrandingConfig = z.infer<typeof insertBrandingConfigSchema>;
export type BrandingConfig = typeof brandingConfig.$inferSelect;
// Email config schemas - Pure Zod v4 schema
export const insertEmailConfigSchema = z.object({
  host: z.string().min(1, "Host requis"),
  port: z.number().min(1).max(65535, "Port invalide"),
  secure: z.boolean(),
  username: z.string().optional(),
  password: z.string().optional(),
  fromEmail: z.string().email("Email invalide"),
  fromName: z.string().optional(),
  provider: z.enum(['ovh', 'gmail', 'outlook', 'smtp', 'other']).optional().default('smtp'),
  createdAt: z.date().optional(),
});
export type InsertEmailConfig = z.infer<typeof insertEmailConfigSchema>;
export type EmailConfig = typeof emailConfig.$inferSelect;
// Feature configuration schemas - Pure Zod v4 schema
export const insertFeatureConfigSchema = z.object({
  featureKey: z.string().min(1).max(50),
  enabled: z.boolean().default(true),
  createdAt: z.date().optional(),
});
export type InsertFeatureConfig = z.infer<typeof insertFeatureConfigSchema>;
export type FeatureConfig = typeof featureConfig.$inferSelect;
// Financial categories schemas - Manual Zod v4 schemas
export const insertFinancialCategorySchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  type: z.enum(["income", "expense"]),
  parentId: z.string().uuid().optional().nullable(),
  description: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});
export const updateFinancialCategorySchema = insertFinancialCategorySchema.partial();
export type InsertFinancialCategory = z.infer<typeof insertFinancialCategorySchema>;
export type UpdateFinancialCategory = z.infer<typeof updateFinancialCategorySchema>;
export type FinancialCategory = typeof financialCategories.$inferSelect;
// Financial budgets schemas - Manual Zod v4 schemas
export const insertFinancialBudgetSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  category: z.string().uuid("L'identifiant de la catégorie n'est pas valide"),
  period: z.enum(["month", "quarter", "year"]),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12).optional().nullable(),
  quarter: z.number().int().min(1).max(4).optional().nullable(),
  amountInCents: z.number().int().min(0, "Le montant doit être positif"),
  description: z.string().optional().nullable(),
  createdBy: z.string().email("Email de l'administrateur invalide"),
});
export const updateFinancialBudgetSchema = insertFinancialBudgetSchema.partial();
export type InsertFinancialBudget = z.infer<typeof insertFinancialBudgetSchema>;
export type UpdateFinancialBudget = z.infer<typeof updateFinancialBudgetSchema>;
export type FinancialBudget = typeof financialBudgets.$inferSelect;
// Financial expenses schemas - Manual Zod v4 schemas
export const insertFinancialExpenseSchema = z.object({
  category: z.string().uuid("L'identifiant de la catégorie n'est pas valide"),
  description: z.string().min(1, "La description est requise"),
  amountInCents: z.number().int().min(0, "Le montant doit être positif"),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La date doit être au format YYYY-MM-DD"),
  paymentMethod: z.string().optional().nullable(),
  vendor: z.string().optional().nullable(),
  budgetId: z.string().uuid().optional().nullable(),
  receiptUrl: z.string().url().optional().nullable(),
  createdBy: z.string().email("Email de l'administrateur invalide"),
});
export const updateFinancialExpenseSchema = insertFinancialExpenseSchema.partial();
export type InsertFinancialExpense = z.infer<typeof insertFinancialExpenseSchema>;
export type UpdateFinancialExpense = z.infer<typeof updateFinancialExpenseSchema>;
export type FinancialExpense = typeof financialExpenses.$inferSelect;
// Financial forecasts schemas - Manual Zod v4 schemas
export const insertFinancialForecastSchema = z.object({
  category: z.string().uuid("L'identifiant de la catégorie n'est pas valide"),
  period: z.enum(["month", "quarter", "year"]),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12).optional().nullable(),
  quarter: z.number().int().min(1).max(4).optional().nullable(),
  forecastedAmountInCents: z.number().int(),
  confidence: z.enum(["low", "medium", "high"]).default("medium"),
  basedOn: z.enum(["historical", "estimate"]).default("estimate"),
  notes: z.string().optional().nullable(),
  createdBy: z.string().email("Email de l'administrateur invalide"),
});
export const updateFinancialForecastSchema = insertFinancialForecastSchema.partial();
export type InsertFinancialForecast = z.infer<typeof insertFinancialForecastSchema>;
export type UpdateFinancialForecast = z.infer<typeof updateFinancialForecastSchema>;
export type FinancialForecast = typeof financialForecasts.$inferSelect;
// Financial revenues schemas - Manual Zod v4 schemas
export const insertFinancialRevenueSchema = z.object({
  type: z.enum(["donation", "grant", "sponsorship", "other"], {
    message: "Le type de revenu doit être donation, grant, sponsorship ou other",
  }),
  description: z.string().min(1, "La description est requise"),
  amountInCents: z.number().int().min(0, "Le montant doit être positif"),
  revenueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La date doit être au format YYYY-MM-DD"),
  memberEmail: z.string().email("Email du membre invalide").optional().nullable(),
  patronId: z.string().uuid().optional().nullable(),
  paymentMethod: z.string().optional().nullable(),
  status: z.enum(["pending", "confirmed", "cancelled"], {
    message: "Le statut doit être pending, confirmed ou cancelled",
  }).optional().default("confirmed"),
  receiptUrl: z.string().url().optional().nullable(),
  notes: z.string().optional().nullable(),
  createdBy: z.string().email("Email de l'administrateur invalide"),
});
export const updateFinancialRevenueSchema = insertFinancialRevenueSchema.partial();
export type InsertFinancialRevenue = z.infer<typeof insertFinancialRevenueSchema>;
export type UpdateFinancialRevenue = z.infer<typeof updateFinancialRevenueSchema>;
export type FinancialRevenue = typeof financialRevenues.$inferSelect;
// Member subscriptions update schema
export const updateMemberSubscriptionSchema = insertMemberSubscriptionSchema.partial();
export type UpdateMemberSubscription = z.infer<typeof updateMemberSubscriptionSchema>;
// Subscription Types schemas - Zod v4 validation
export const insertSubscriptionTypeSchema = z.object({
  name: z.string().min(1, "Le nom est requis").max(255, "Le nom ne peut pas dépasser 255 caractères"),
  description: z.string().optional(),
  amountInCents: z.number().int().min(0, "Le montant doit être positif ou zéro"),
  durationType: z.enum(["monthly", "quarterly", "yearly"], {
    message: "Le type de durée doit être monthly, quarterly ou yearly",
  }),
  isActive: z.boolean().optional().default(true),
});
export const updateSubscriptionTypeSchema = insertSubscriptionTypeSchema.partial();
export const subscriptionTypeSchema = z.object({
  id: z.string().uuid("ID invalide"),
  name: z.string(),
  description: z.string().nullable(),
  amountInCents: z.number(),
  durationType: z.enum(["monthly", "quarterly", "yearly"]),
  isActive: z.boolean(),
  createdAt: z.string().datetime("Date de création invalide"),
  updatedAt: z.string().datetime("Date de mise à jour invalide"),
});
// Schema for assigning subscription to member
export const assignSubscriptionSchema = z.object({
  memberEmail: z.string().email("Format d'email invalide"),
  memberName: z.string().min(1, "Le nom du membre est requis"),
  subscriptionTypeId: z.string().uuid("ID de type de cotisation invalide"),
  startDate: z.string().datetime("Date de début invalide"),
  paymentMethod: z.string().optional(),
  notes: z.string().optional(),
  assignedBy: z.string().email("Email de l'administrateur invalide"),
});
// Schema for renewing subscription
export const renewSubscriptionSchema = z.object({
  subscriptionId: z.number().int().positive("ID de cotisation invalide"),
  paymentMethod: z.string().optional(),
  notes: z.string().optional(),
});
// Type definitions for subscription types
export type InsertSubscriptionType = z.infer<typeof insertSubscriptionTypeSchema>;
export type UpdateSubscriptionType = z.infer<typeof updateSubscriptionTypeSchema>;
export type SubscriptionType = z.infer<typeof subscriptionTypeSchema>;
export type AssignSubscription = z.infer<typeof assignSubscriptionSchema>;
export type RenewSubscription = z.infer<typeof renewSubscriptionSchema>;
// Legacy compatibility
export type AdminUser = Admin;
export type InsertAdminUser = InsertAdmin;
export type EventRegistration = Inscription;
export type InsertEventRegistration = InsertInscription;
export const adminUsers = admins;
export const insertAdminUserSchema = insertAdminSchema;
export const eventRegistrations = inscriptions;
export const insertEventRegistrationSchema = insertInscriptionSchema;
// ===================================
// Notifications Schemas
// ===================================

// Metadata type for notifications grouping
export const notificationMetadataSchema = z.object({
  projectId: z.string().uuid().optional(),
  offerId: z.string().uuid().optional(),
  taskId: z.string().uuid().optional(),
  priority: z.enum(['low', 'normal', 'high']).optional(),
  tags: z.array(z.string()).optional(),
}).passthrough();
export type NotificationMetadata = z.infer<typeof notificationMetadataSchema>;
// Insert notification schema
export const insertNotificationSchema = z.object({
  userId: z.string().uuid("ID utilisateur invalide"),
  type: z.string().min(1, "Type de notification requis"),
  title: z.string().min(1, "Titre requis").max(255),
  body: z.string().min(1, "Corps requis").max(1000),
  icon: z.string().url().optional().nullable(),
  isRead: z.boolean().default(false),
  metadata: notificationMetadataSchema.default({}),
  entityType: z.string().optional().nullable(),
  entityId: z.string().uuid().optional().nullable(),
  relatedProjectId: z.string().uuid().optional().nullable(),
  relatedOfferId: z.string().uuid().optional().nullable(),
});
export const updateNotificationSchema = z.object({
  isRead: z.boolean().optional(),
  metadata: notificationMetadataSchema.optional(),
}).strict();
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type UpdateNotification = z.infer<typeof updateNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;
// ===================================
// Tool Categories - Catégories d'outils pour dirigeants
// ===================================
export const toolCategories = pgTable("tool_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  icon: text("icon"), // Nom de l'icône Lucide (ex: "Wrench", "Users")
  color: text("color").default("#10b981"), // Couleur hex pour l'affichage
  order: integer("order").default(0).notNull(), // Ordre d'affichage
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orderIdx: index("tool_categories_order_idx").on(table.order),
  activeIdx: index("tool_categories_active_idx").on(table.isActive),
}));
