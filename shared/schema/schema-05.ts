// @rbw-module komuno:shared/schema/schema-05
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 5/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, unique, index, serial, date } from "drizzle-orm/pg-core";
import { z } from "zod";
import { ideas, organizationNetworks, votes } from "./schema-01";
import { eventObjectives, eventOperationPlans, eventSyndications, events, organizationRelations, organizations } from "./schema-02";
import { inscriptions, unsubscriptions } from "./schema-03";
import { ideaPatronProposals, memberActivities, memberGroups, members, patronDonations, patronUpdates, patrons } from "./schema-04";

// Member group memberships table - Affectations des membres à un groupe annuel
export const memberGroupMemberships = pgTable("member_group_memberships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  groupId: varchar("group_id").references(() => memberGroups.id, { onDelete: "cascade" }).notNull(),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  role: text("role"), // Rôle dans le groupe (président, référent, membre...)
  mission: text("mission"), // Ce que la personne fait / porte dans le groupe
  startDate: date("start_date"),
  endDate: date("end_date"),
  notes: text("notes"),
  assignedBy: text("assigned_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  groupMemberUnique: unique("member_group_memberships_group_member_unique").on(table.groupId, table.memberEmail),
  groupIdIdx: index("member_group_memberships_group_id_idx").on(table.groupId),
  memberEmailIdx: index("member_group_memberships_member_email_idx").on(table.memberEmail),
}));
// Member tasks table - Tâches de suivi pour les membres
export const memberTasks = pgTable("member_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(), // Titre de la tâche
  description: text("description"), // Description détaillée
  taskType: text("task_type").notNull(), // 'call', 'email', 'meeting', 'custom'
  status: text("status").default("todo").notNull(), // 'todo', 'in_progress', 'completed', 'cancelled'
  dueDate: timestamp("due_date"), // Date d'échéance
  completedAt: timestamp("completed_at"), // Date de complétion
  completedBy: text("completed_by"), // Email de l'admin qui a complété
  assignedTo: text("assigned_to"), // Email de l'admin assigné à la tâche
  createdBy: text("created_by").notNull(), // Email de l'admin créateur
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  memberEmailIdx: index("member_tasks_member_email_idx").on(table.memberEmail),
  statusIdx: index("member_tasks_status_idx").on(table.status),
  dueDateIdx: index("member_tasks_due_date_idx").on(table.dueDate),
  createdByIdx: index("member_tasks_created_by_idx").on(table.createdBy),
}));
// Member relations table - Relations entre membres (parrainage, équipe)
export const memberRelations = pgTable("member_relations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  relatedMemberEmail: text("related_member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  relationType: text("relation_type").notNull(), // 'sponsor' (parrainage), 'team' (équipe), 'custom'
  description: text("description"), // Description de la relation
  createdBy: text("created_by"), // Email de l'admin créateur
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  memberRelationIdx: index("member_relations_member_relation_idx").on(table.memberEmail, table.relatedMemberEmail),
  memberEmailIdx: index("member_relations_member_email_idx").on(table.memberEmail),
  relatedMemberEmailIdx: index("member_relations_related_member_email_idx").on(table.relatedMemberEmail),
  relationTypeIdx: index("member_relations_relation_type_idx").on(table.relationType),
}));
// Member contacts table - Historique des interactions avec les membres (appel, email, réunion, déjeuner)
export const memberContacts = pgTable("member_contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberEmail: text("member_email").notNull().references(() => members.email, { onDelete: "cascade" }),
  type: text("type").notNull(), // 'meeting' | 'email' | 'call' | 'lunch' | 'event'
  subject: text("subject").notNull(),
  date: date("date").notNull(),
  startTime: text("start_time"),
  duration: integer("duration"), // minutes
  description: text("description").notNull(),
  notes: text("notes"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  memberEmailIdx: index("idx_member_contacts_email").on(table.memberEmail),
  dateIdx: index("idx_member_contacts_date").on(table.date),
}));
// Event sponsorship levels definition
export const SPONSORSHIP_LEVEL = {
  PLATINUM: "platinum",
  GOLD: "gold",
  SILVER: "silver",
  BRONZE: "bronze",
  PARTNER: "partner"
} as const;
export type SponsorshipLevel = typeof SPONSORSHIP_LEVEL[keyof typeof SPONSORSHIP_LEVEL];
// Sponsorship level labels
export const SPONSORSHIP_LEVEL_LABELS: Record<SponsorshipLevel, string> = {
  [SPONSORSHIP_LEVEL.PLATINUM]: "Platine",
  [SPONSORSHIP_LEVEL.GOLD]: "Or",
  [SPONSORSHIP_LEVEL.SILVER]: "Argent",
  [SPONSORSHIP_LEVEL.BRONZE]: "Bronze",
  [SPONSORSHIP_LEVEL.PARTNER]: "Partenaire",
};
// Event sponsorship status definition
export const SPONSORSHIP_STATUS = {
  PROPOSED: "proposed",     // Proposé au mécène
  CONFIRMED: "confirmed",   // Confirmé par le mécène
  COMPLETED: "completed",   // Réalisé (événement passé)
  CANCELLED: "cancelled"    // Annulé
} as const;
export type SponsorshipStatus = typeof SPONSORSHIP_STATUS[keyof typeof SPONSORSHIP_STATUS];
// Event sponsorships table - Sponsoring d'événements par les mécènes
export const eventSponsorships = pgTable("event_sponsorships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: varchar("event_id").references(() => events.id, { onDelete: "cascade" }).notNull(),
  patronId: varchar("patron_id").references(() => patrons.id, { onDelete: "cascade" }).notNull(),
  level: text("level").notNull(), // platinum, gold, silver, bronze, partner
  amount: integer("amount").notNull(), // Montant en centimes
  benefits: text("benefits"), // Contreparties offertes (texte libre)
  isPubliclyVisible: boolean("is_publicly_visible").default(true).notNull(), // Affichage public
  status: text("status").default(SPONSORSHIP_STATUS.PROPOSED).notNull(), // proposed, confirmed, completed, cancelled
  logoUrl: text("logo_url"), // URL du logo du sponsor (optionnel)
  websiteUrl: text("website_url"), // URL du site web du sponsor (optionnel)
  proposedByAdminEmail: text("proposed_by_admin_email").notNull(), // Email de l'admin qui propose
  confirmedAt: timestamp("confirmed_at"), // Date de confirmation
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  uniqueEventPatron: unique().on(table.eventId, table.patronId),
  eventIdIdx: index("event_sponsorships_event_id_idx").on(table.eventId),
  patronIdIdx: index("event_sponsorships_patron_id_idx").on(table.patronId),
  statusIdx: index("event_sponsorships_status_idx").on(table.status),
  levelIdx: index("event_sponsorships_level_idx").on(table.level),
}));
// Tracking transversal - Suivi des membres potentiels et mécènes
export const trackingMetrics = pgTable("tracking_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: text("entity_type").notNull(), // 'member' | 'patron'
  entityId: varchar("entity_id").notNull(), // ID du membre ou mécène
  entityEmail: text("entity_email").notNull(), // Email pour faciliter les recherches
  metricType: text("metric_type").notNull(), // 'status_change', 'engagement', 'contact', 'conversion', 'activity'
  metricValue: integer("metric_value"), // Valeur numérique de la métrique
  metricData: text("metric_data"), // Données JSON supplémentaires
  description: text("description"), // Description de la métrique
  recordedBy: text("recorded_by"), // Email de l'admin qui a enregistré
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
}, (table) => ({
  entityTypeIdx: index("tracking_metrics_entity_type_idx").on(table.entityType),
  entityIdIdx: index("tracking_metrics_entity_id_idx").on(table.entityId),
  entityEmailIdx: index("tracking_metrics_entity_email_idx").on(table.entityEmail),
  metricTypeIdx: index("tracking_metrics_metric_type_idx").on(table.metricType),
  recordedAtIdx: index("tracking_metrics_recorded_at_idx").on(table.recordedAt.desc()),
}));
// Tracking alerts - Alertes pour le suivi
export const trackingAlerts = pgTable("tracking_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: text("entity_type").notNull(), // 'member' | 'patron'
  entityId: varchar("entity_id").notNull(),
  entityEmail: text("entity_email").notNull(),
  alertType: text("alert_type").notNull(), // 'stale', 'high_potential', 'needs_followup', 'conversion_opportunity'
  severity: text("severity").notNull().default("medium"), // 'low', 'medium', 'high', 'critical'
  title: text("title").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  isResolved: boolean("is_resolved").default(false).notNull(),
  resolvedBy: text("resolved_by"), // Email de l'admin qui a résolu
  resolvedAt: timestamp("resolved_at"),
  createdBy: text("created_by"), // Email de l'admin qui a créé (ou système)
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"), // Date d'expiration de l'alerte
}, (table) => ({
  entityTypeIdx: index("tracking_alerts_entity_type_idx").on(table.entityType),
  entityIdIdx: index("tracking_alerts_entity_id_idx").on(table.entityId),
  entityEmailIdx: index("tracking_alerts_entity_email_idx").on(table.entityEmail),
  alertTypeIdx: index("tracking_alerts_alert_type_idx").on(table.alertType),
  severityIdx: index("tracking_alerts_severity_idx").on(table.severity),
  isReadIdx: index("tracking_alerts_is_read_idx").on(table.isRead),
  isResolvedIdx: index("tracking_alerts_is_resolved_idx").on(table.isResolved),
  createdAtIdx: index("tracking_alerts_created_at_idx").on(table.createdAt.desc()),
}));
// Branding configuration table - For customizable branding settings
export const brandingConfig = pgTable("branding_config", {
  id: serial("id").primaryKey(),
  config: text("config").notNull(),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
// Feature configuration table - For enabling/disabling features
export const featureConfig = pgTable("feature_config", {
  id: serial("id").primaryKey(),
  featureKey: text("feature_key").notNull().unique(),
  enabled: boolean("enabled").default(true).notNull(),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  featureKeyIdx: index("feature_config_key_idx").on(table.featureKey),
}));
// Email configuration table - For SMTP settings
export const emailConfig = pgTable("email_config", {
  id: serial("id").primaryKey(),
  provider: varchar("provider", { length: 50 }).notNull().default('ovh'), // ovh, gmail, smtp, etc.
  host: varchar("host", { length: 255 }).notNull(),
  port: integer("port").notNull().default(465),
  secure: boolean("secure").notNull().default(true),
  username: text("username"),
  password: text("password"),
  fromName: varchar("from_name", { length: 255 }),
  fromEmail: varchar("from_email", { length: 255 }).notNull(),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
// Relations
export const ideasRelations = relations(ideas, ({ many }) => ({
  votes: many(votes),
  patronProposals: many(ideaPatronProposals),
}));
export const votesRelations = relations(votes, ({ one }) => ({
  idea: one(ideas, {
    fields: [votes.ideaId],
    references: [ideas.id],
  }),
}));
export const organizationNetworksRelations = relations(organizationNetworks, ({ many }) => ({
  organizations: many(organizations),
}));
export const organizationsRelations = relations(organizations, ({ one, many }) => ({
  network: one(organizationNetworks, {
    fields: [organizations.networkId],
    references: [organizationNetworks.id],
  }),
  parent: one(organizations, {
    fields: [organizations.parentOrganizationId],
    references: [organizations.id],
  }),
  childRelations: many(organizationRelations, { relationName: "fromOrganization" }),
  parentRelations: many(organizationRelations, { relationName: "toOrganization" }),
  events: many(events),
}));
export const organizationRelationsRelations = relations(organizationRelations, ({ one }) => ({
  fromOrganization: one(organizations, {
    fields: [organizationRelations.fromOrganizationId],
    references: [organizations.id],
    relationName: "fromOrganization",
  }),
  toOrganization: one(organizations, {
    fields: [organizationRelations.toOrganizationId],
    references: [organizations.id],
    relationName: "toOrganization",
  }),
}));
export const eventOperationPlansRelations = relations(eventOperationPlans, ({ one }) => ({
  event: one(events, {
    fields: [eventOperationPlans.eventId],
    references: [events.id],
  }),
}));
export const eventObjectivesRelations = relations(eventObjectives, ({ one }) => ({
  event: one(events, {
    fields: [eventObjectives.eventId],
    references: [events.id],
  }),
}));
export const eventSyndicationsRelations = relations(eventSyndications, ({ one }) => ({
  event: one(events, {
    fields: [eventSyndications.eventId],
    references: [events.id],
  }),
  sourceOrganization: one(organizations, {
    fields: [eventSyndications.sourceOrganizationId],
    references: [organizations.id],
  }),
  targetOrganization: one(organizations, {
    fields: [eventSyndications.targetOrganizationId],
    references: [organizations.id],
  }),
}));
export const inscriptionsRelations = relations(inscriptions, ({ one }) => ({
  event: one(events, {
    fields: [inscriptions.eventId],
    references: [events.id],
  }),
}));
export const unsubscriptionsRelations = relations(unsubscriptions, ({ one }) => ({
  event: one(events, {
    fields: [unsubscriptions.eventId],
    references: [events.id],
  }),
}));
export const patronsRelations = relations(patrons, ({ many }) => ({
  donations: many(patronDonations),
  proposals: many(ideaPatronProposals),
  updates: many(patronUpdates),
  sponsorships: many(eventSponsorships),
}));
export const patronDonationsRelations = relations(patronDonations, ({ one }) => ({
  patron: one(patrons, {
    fields: [patronDonations.patronId],
    references: [patrons.id],
  }),
}));
export const patronUpdatesRelations = relations(patronUpdates, ({ one }) => ({
  patron: one(patrons, {
    fields: [patronUpdates.patronId],
    references: [patrons.id],
  }),
}));
export const ideaPatronProposalsRelations = relations(ideaPatronProposals, ({ one }) => ({
  idea: one(ideas, {
    fields: [ideaPatronProposals.ideaId],
    references: [ideas.id],
  }),
  patron: one(patrons, {
    fields: [ideaPatronProposals.patronId],
    references: [patrons.id],
  }),
}));
export const eventSponsorshipsRelations = relations(eventSponsorships, ({ one }) => ({
  event: one(events, {
    fields: [eventSponsorships.eventId],
    references: [events.id],
  }),
  patron: one(patrons, {
    fields: [eventSponsorships.patronId],
    references: [patrons.id],
  }),
}));
export const memberGroupsRelations = relations(memberGroups, ({ many }) => ({
  memberships: many(memberGroupMemberships),
}));
export const memberGroupMembershipsRelations = relations(memberGroupMemberships, ({ one }) => ({
  group: one(memberGroups, {
    fields: [memberGroupMemberships.groupId],
    references: [memberGroups.id],
  }),
  member: one(members, {
    fields: [memberGroupMemberships.memberEmail],
    references: [members.email],
  }),
}));
export const memberActivitiesRelations = relations(memberActivities, ({ one }) => ({
  member: one(members, {
    fields: [memberActivities.memberEmail],
    references: [members.email],
  }),
}));
export const memberContactsRelations = relations(memberContacts, ({ one }) => ({
  member: one(members, {
    fields: [memberContacts.memberEmail],
    references: [members.email],
  }),
}));
// Old relations definition - will be replaced with new one below

// Security helper functions - Plus permissif pour permettre plus de domaines
export const isValidDomain = (email: string) => {
  const domain = email.split('@')[1];
  // Accepte la plupart des domaines courants
  return domain && (
    domain.includes('.') && 
    !domain.includes('<') && 
    !domain.includes('>') && 
    domain.length >= 3
  );
};
export const sanitizeText = (rawText: string) => rawText
  .replace(/[<>]/g, '') // Remove potential HTML
  .trim()
  .slice(0, 5000); // Limit length

export const optionalSanitizedText = (max: number = 5000) =>
  z.string().max(max).optional().nullable().transform(val => val ? sanitizeText(val) : undefined);
export const clearableSanitizedText = (max: number = 5000) =>
  z.string().max(max).optional().nullable().transform((val) => {
    if (val === undefined) return undefined;
    const sanitized = sanitizeText(val ?? '');
    return sanitized.length > 0 ? sanitized : null;
  });
export const isHttpUrl = (url: string | null | undefined) => {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};
