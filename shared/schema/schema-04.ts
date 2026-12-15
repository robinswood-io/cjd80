// @rbw-module komuno:shared/schema/schema-04
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 4/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, unique, uniqueIndex, index, date } from "drizzle-orm/pg-core";
import { TRAINING_INTEREST_STATUS, ideas } from "./schema-01";
import { organizations } from "./schema-02";
import { trainingPrograms, trainingSessions } from "./schema-03";

// Development requests table - For GitHub issues integration
export const developmentRequests = pgTable("development_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull(), // "bug" or "feature"
  priority: text("priority").default("medium").notNull(), // "low", "medium", "high", "critical"
  requestedBy: text("requested_by").notNull(), // Email du super admin qui a fait la demande
  requestedByName: text("requested_by_name").notNull(), // Nom du demandeur
  githubIssueNumber: integer("github_issue_number"), // Numéro de l'issue GitHub créée
  githubIssueUrl: text("github_issue_url"), // URL complète de l'issue GitHub
  status: text("status").default("open").notNull(), // "open", "in_progress", "closed", "cancelled"
  githubStatus: text("github_status").default("open").notNull(), // Statut depuis GitHub: "open", "closed"
  adminComment: text("admin_comment"), // Commentaire du super administrateur
  lastStatusChangeBy: text("last_status_change_by"), // Email de la personne qui a modifié le statut en dernier
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  lastSyncedAt: timestamp("last_synced_at"), // Dernière synchronisation avec GitHub
}, (table) => ({
  typeIdx: index("dev_requests_type_idx").on(table.type),
  statusIdx: index("dev_requests_status_idx").on(table.status),
  requestedByIdx: index("dev_requests_requested_by_idx").on(table.requestedBy),
  githubIssueIdx: index("dev_requests_github_issue_idx").on(table.githubIssueNumber),
}));
// Statuts de base des membres CRM (status column)
export const MEMBER_STATUS = {
  ACTIVE: "active",
  PROPOSED: "proposed",
  INACTIVE: "inactive",
} as const;
export type MemberStatus = typeof MEMBER_STATUS[keyof typeof MEMBER_STATUS];
// Labels pour l'affichage
export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  [MEMBER_STATUS.ACTIVE]: "Actif",
  [MEMBER_STATUS.PROPOSED]: "Proposé",
  [MEMBER_STATUS.INACTIVE]: "Inactif",
};
// Étapes pipeline de prospection (prospection_status column)
export const PROSPECTION_STAGES = {
  QUALIFICATION: 'Qualification',
  R1: 'R1',
  R2: 'R2',
  CONTRACTUALISATION: 'Contractualisation',
  HORS_CIBLE: 'Hors cible',
  EN_REFLEXION: 'En réflexion',
  REFUSE: 'Refusé',
  SIGNE: 'Signé',
} as const;
export type ProspectionStage = typeof PROSPECTION_STAGES[keyof typeof PROSPECTION_STAGES];
export const PROSPECTION_STAGE_LABELS: Record<ProspectionStage, string> = {
  [PROSPECTION_STAGES.QUALIFICATION]: 'Qualification',
  [PROSPECTION_STAGES.R1]: 'R1',
  [PROSPECTION_STAGES.R2]: 'R2',
  [PROSPECTION_STAGES.CONTRACTUALISATION]: 'Contractualisation',
  [PROSPECTION_STAGES.HORS_CIBLE]: 'Hors cible',
  [PROSPECTION_STAGES.EN_REFLEXION]: 'En réflexion',
  [PROSPECTION_STAGES.REFUSE]: 'Refusé',
  [PROSPECTION_STAGES.SIGNE]: 'Signé',
};
// Profils SONCAS — méthode de vente (Sécurité, Orgueil, Nouveauté, Confort, Argent, Sympathie)
export const SONCAS_PROFILES = [
  "Sécurité",
  "Orgueil",
  "Nouveauté",
  "Confort",
  "Argent",
  "Sympathie",
] as const;
export type SoncasProfile = typeof SONCAS_PROFILES[number];
// CJD Roles definition - Rôles organisationnels CJD
export const CJD_ROLES = {
  PRESIDENT: "president",
  CO_PRESIDENT: "co_president",
  TRESORIER: "tresorier",
  SECRETAIRE: "secretaire",
  RESPONSABLE_RECRUTEMENT: "responsable_recrutement",
  RESPONSABLE_JEUNESSE: "responsable_jeunesse",
  RESPONSABLE_PLENIERES: "responsable_plenieres",
  RESPONSABLE_MECENES: "responsable_mecenes",
} as const;
export type CjdRole = typeof CJD_ROLES[keyof typeof CJD_ROLES];
// Helper to get role label
export const CJD_ROLE_LABELS: Record<CjdRole, string> = {
  [CJD_ROLES.PRESIDENT]: "Président",
  [CJD_ROLES.CO_PRESIDENT]: "Co-Président",
  [CJD_ROLES.TRESORIER]: "Trésorier",
  [CJD_ROLES.SECRETAIRE]: "Secrétaire",
  [CJD_ROLES.RESPONSABLE_RECRUTEMENT]: "Responsable recrutement",
  [CJD_ROLES.RESPONSABLE_JEUNESSE]: "Responsable jeunesse",
  [CJD_ROLES.RESPONSABLE_PLENIERES]: "Responsable plénières",
  [CJD_ROLES.RESPONSABLE_MECENES]: "Responsable mécènes",
};
// Member statuses table - Statuts personnalisables pour membres et prospects
export const memberStatuses = pgTable("member_statuses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: varchar("code", { length: 50 }).notNull().unique(), // Code technique
  label: varchar("label", { length: 100 }).notNull(), // Libellé affiché
  category: varchar("category", { length: 20 }).notNull(), // "member" ou "prospect"
  color: varchar("color", { length: 20 }).notNull().default("gray"), // Couleur badge
  description: text("description"), // Description
  isSystem: boolean("is_system").notNull().default(false), // Non supprimable
  displayOrder: integer("display_order").notNull().default(0), // Ordre affichage
  isActive: boolean("is_active").notNull().default(true), // Actif/désactivé
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  categoryIdx: index("member_statuses_category_idx").on(table.category),
  isActiveIdx: index("member_statuses_is_active_idx").on(table.isActive),
  displayOrderIdx: index("member_statuses_display_order_idx").on(table.displayOrder),
}));
// Members table - CRM pour la gestion des membres
export const members = pgTable("members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  company: text("company"),
  department: text("department"), // Département
  city: text("city"), // Ville
  postalCode: text("postal_code"), // Code postal
  firstContactDate: date("first_contact_date"), // Date du premier contact
  meetingDate: date("meeting_date"), // Date du RDV
  sector: text("sector"), // Secteur d'activité
  phone: text("phone"),
  role: text("role"), // Rôle professionnel/métier
  cjdRole: text("cjd_role"), // Rôle organisationnel CJD (président, trésorier, etc.)
  notes: text("notes"),
  status: text("status").default("active").notNull(), // Statut de base: active, proposed, inactive
  prospectionStatus: text("prospection_status"), // Étape pipeline: Qualification, R1, R2, Contractualisation, Hors cible, En réflexion, Refusé, Signé
  proposedBy: text("proposed_by"),
  soncasProfile: text("soncas_profile"), // Profil SONCAS: Sécurité, Orgueil, Nouveauté, Confort, Argent, Sympathie
  createdBy: text("created_by"), // Email de l'admin créateur
  assignedTo: text("assigned_to"), // Email de l'admin responsable actuel
  engagementScore: integer("engagement_score").default(0).notNull(),
  firstSeenAt: timestamp("first_seen_at").notNull(),
  lastActivityAt: timestamp("last_activity_at").notNull(),
  activityCount: integer("activity_count").default(0).notNull(),
  subscriptionEndDate: timestamp("subscription_end_date"), // Date de fin de cotisation
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  emailIdx: index("members_email_idx").on(table.email),
  lastActivityAtIdx: index("members_last_activity_at_idx").on(table.lastActivityAt.desc()),
  engagementScoreIdx: index("members_engagement_score_idx").on(table.engagementScore.desc()),
  statusIdx: index("members_status_idx").on(table.status),
  cjdRoleIdx: index("members_cjd_role_idx").on(table.cjdRole),
  cityIdx: index("members_city_idx").on(table.city),
}));
export const trainingInterests = pgTable("training_interests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  trainingId: varchar("training_id").references(() => trainingPrograms.id, { onDelete: "cascade" }).notNull(),
  sessionId: varchar("session_id").references(() => trainingSessions.id, { onDelete: "set null" }),
  respondentName: text("respondent_name").notNull(),
  respondentEmail: text("respondent_email").notNull(),
  company: text("company"),
  phone: text("phone"),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "set null" }),
  sourceOrganizationId: varchar("source_organization_id").references(() => organizations.id, { onDelete: "set null" }),
  sourceInstanceUrl: text("source_instance_url"),
  sourceInterestId: varchar("source_interest_id"),
  consentAccepted: boolean("consent_accepted").default(false).notNull(),
  message: text("message"),
  status: text("status").default(TRAINING_INTEREST_STATUS.NEW).notNull(),
  syncedToRegionAt: timestamp("synced_to_region_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  emailSessionUniqueIdx: uniqueIndex("training_interests_unique_email_session").on(table.trainingId, table.sessionId, table.respondentEmail, table.sourceOrganizationId),
  sourceUniqueIdx: uniqueIndex("training_interests_source_unique").on(table.sourceInstanceUrl, table.sourceInterestId),
  trainingIdx: index("training_interests_training_idx").on(table.trainingId),
  sessionIdx: index("training_interests_session_idx").on(table.sessionId),
  emailIdx: index("training_interests_email_idx").on(table.respondentEmail),
  sourceOrganizationIdx: index("training_interests_source_org_idx").on(table.sourceOrganizationId),
  statusIdx: index("training_interests_status_idx").on(table.status),
  createdAtIdx: index("training_interests_created_at_idx").on(table.createdAt),
}));
// Patrons table - CRM pour la gestion des mécènes
export const patrons = pgTable("patrons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  role: text("role"), // Fonction du mécène
  company: text("company"), // Société
  department: text("department"), // Département
  city: text("city"), // Ville
  postalCode: text("postal_code"), // Code postal
  sector: text("sector"), // Secteur d'activité
  phone: text("phone"), // Téléphone
  email: text("email").notNull().unique(), // Email unique pour éviter les doublons
  notes: text("notes"), // Informations complémentaires
  status: text("status").notNull().default("active"), // 'active' | 'proposed'
  referrerId: varchar("referrer_id").references(() => members.id, { onDelete: "set null" }), // Prescripteur (membre qui a apporté ce mécène)
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdBy: text("created_by"), // Email admin qui a ajouté le mécène
}, (table) => ({
  emailIdx: index("patrons_email_idx").on(table.email),
  createdByIdx: index("patrons_created_by_idx").on(table.createdBy),
  createdAtIdx: index("patrons_created_at_idx").on(table.createdAt),
  referrerIdIdx: index("patrons_referrer_id_idx").on(table.referrerId),
}));
// Patron contacts table - Contacts multiples pour un mécène (entreprise)
export const patronContacts = pgTable("patron_contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patronId: varchar("patron_id").references(() => patrons.id, { onDelete: "cascade" }).notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  role: text("role"), // Fonction du contact
  email: text("email"), // Email du contact
  phone: text("phone"), // Téléphone du contact
  isPrimary: boolean("is_primary").default(false).notNull(), // Contact principal
  notes: text("notes"), // Notes sur ce contact
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  patronIdIdx: index("patron_contacts_patron_id_idx").on(table.patronId),
  emailIdx: index("patron_contacts_email_idx").on(table.email),
  isPrimaryIdx: index("patron_contacts_is_primary_idx").on(table.isPrimary),
}));
// Patron donations table - Historique des dons
export const patronDonations = pgTable("patron_donations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patronId: varchar("patron_id").references(() => patrons.id, { onDelete: "cascade" }).notNull(),
  donatedAt: timestamp("donated_at").notNull(), // Date du don
  amount: integer("amount").notNull(), // Montant en centimes
  occasion: text("occasion").notNull(), // À quelle occasion : événement, projet, etc.
  recordedBy: text("recorded_by").notNull(), // Email admin qui enregistre
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  patronIdIdx: index("patron_donations_patron_id_idx").on(table.patronId),
  donatedAtIdx: index("patron_donations_donated_at_idx").on(table.donatedAt.desc()),
}));
// Patron updates table - Actualités et contacts avec les mécènes
export const patronUpdates = pgTable("patron_updates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patronId: varchar("patron_id").references(() => patrons.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // 'meeting', 'email', 'call', 'lunch', 'event'
  subject: text("subject").notNull(), // Titre/sujet de l'actualité
  date: date("date").notNull(), // Date du contact (format YYYY-MM-DD)
  startTime: text("start_time"), // Heure de début (format HH:MM, optionnel)
  duration: integer("duration"), // Durée en minutes (optionnel)
  description: text("description").notNull(), // Description détaillée
  notes: text("notes"), // Notes additionnelles (optionnel)
  createdBy: text("created_by").notNull(), // Email de l'admin qui a créé
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  patronIdIdx: index("patron_updates_patron_id_idx").on(table.patronId),
  typeIdx: index("patron_updates_type_idx").on(table.type),
  dateIdx: index("patron_updates_date_idx").on(table.date.desc()),
  createdAtIdx: index("patron_updates_created_at_idx").on(table.createdAt.desc()),
}));
// Idea patron proposals table - Propositions mécènes-idées
export const ideaPatronProposals = pgTable("idea_patron_proposals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ideaId: varchar("idea_id").references(() => ideas.id, { onDelete: "cascade" }).notNull(),
  patronId: varchar("patron_id").references(() => patrons.id, { onDelete: "cascade" }).notNull(),
  proposedByAdminEmail: text("proposed_by_admin_email").notNull(), // Email du membre qui propose
  proposedAt: timestamp("proposed_at").defaultNow().notNull(),
  status: text("status").default("proposed").notNull(), // 'proposed', 'contacted', 'declined', 'converted'
  comments: text("comments"), // Notes de suivi
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  uniqueIdeaPatron: unique().on(table.ideaId, table.patronId),
  ideaIdIdx: index("idea_patron_proposals_idea_id_idx").on(table.ideaId),
  patronIdIdx: index("idea_patron_proposals_patron_id_idx").on(table.patronId),
  statusIdx: index("idea_patron_proposals_status_idx").on(table.status),
}));
// Member activities table - Journal d'activité des membres
export const memberActivities = pgTable("member_activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  activityType: text("activity_type").notNull(), // 'idea_proposed', 'vote_cast', 'event_registered', 'event_unregistered', 'patron_suggested'
  entityType: text("entity_type").notNull(), // 'idea', 'vote', 'event', 'patron'
  entityId: varchar("entity_id"),
  entityTitle: text("entity_title"),
  metadata: text("metadata"),
  scoreImpact: integer("score_impact").notNull(),
  occurredAt: timestamp("occurred_at").defaultNow().notNull(),
}, (table) => ({
  memberEmailIdx: index("member_activities_member_email_idx").on(table.memberEmail),
  occurredAtIdx: index("member_activities_occurred_at_idx").on(table.occurredAt.desc()),
  activityTypeIdx: index("member_activities_activity_type_idx").on(table.activityType),
}));
// Member ownership history — historique des créateurs et responsables
export const memberOwnershipHistory = pgTable("member_ownership_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  action: text("action").notNull(), // 'created' | 'assigned' | 'reassigned'
  adminEmail: text("admin_email").notNull(), // Qui a effectué l'action
  fromEmail: text("from_email"), // Ancien responsable (null pour 'created')
  toEmail: text("to_email").notNull(), // Nouveau responsable
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  memberEmailIdx: index("moh_member_email_idx").on(table.memberEmail),
  createdAtIdx: index("moh_created_at_idx").on(table.createdAt.desc()),
}));
export type MemberOwnershipHistory = typeof memberOwnershipHistory.$inferSelect;
export type InsertMemberOwnershipHistory = typeof memberOwnershipHistory.$inferInsert;
// Constantes pour les types d'abonnement
export const SUBSCRIPTION_TYPES = {
  MONTHLY: "monthly",
  QUARTERLY: "quarterly",
  YEARLY: "yearly",
} as const;
// Constantes pour le statut des abonnements
export const SUBSCRIPTION_STATUS = {
  ACTIVE: "active",
  EXPIRED: "expired",
  CANCELLED: "cancelled",
} as const;
// Constantes pour les méthodes de paiement
export const PAYMENT_METHODS = {
  CASH: "cash",
  CHECK: "check",
  BANK_TRANSFER: "bank_transfer",
  CARD: "card",
} as const;
// Member tags table - Tags personnalisables pour les membres
export const memberTags = pgTable("member_tags", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // Nom du tag (ex: "VIP", "Ambassadeur")
  color: text("color").default("#3b82f6").notNull(), // Couleur du tag en hex
  description: text("description"), // Description optionnelle
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  nameIdx: index("member_tags_name_idx").on(table.name),
}));
// Member tag assignments table - Association membres <-> tags
export const memberTagAssignments = pgTable("member_tag_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  memberEmail: text("member_email").references(() => members.email, { onDelete: "cascade" }).notNull(),
  tagId: varchar("tag_id").references(() => memberTags.id, { onDelete: "cascade" }).notNull(),
  assignedBy: text("assigned_by"), // Email de l'admin qui a assigné le tag
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
}, (table) => ({
  memberTagIdx: index("member_tag_assignments_member_tag_idx").on(table.memberEmail, table.tagId),
  memberEmailIdx: index("member_tag_assignments_member_email_idx").on(table.memberEmail),
  tagIdIdx: index("member_tag_assignments_tag_id_idx").on(table.tagId),
}));
// Types de groupes membres annuels (instances de gouvernance / animation)
export const MEMBER_GROUP_TYPES = {
  COPIL: "copil",
  COMMISSION: "commission",
  BUREAU: "bureau",
  WORKING_GROUP: "working_group",
  OTHER: "other",
} as const;
export type MemberGroupType = typeof MEMBER_GROUP_TYPES[keyof typeof MEMBER_GROUP_TYPES];
export const MEMBER_GROUP_TYPE_LABELS: Record<MemberGroupType, string> = {
  [MEMBER_GROUP_TYPES.COPIL]: "COPIL",
  [MEMBER_GROUP_TYPES.COMMISSION]: "Commission",
  [MEMBER_GROUP_TYPES.BUREAU]: "Bureau",
  [MEMBER_GROUP_TYPES.WORKING_GROUP]: "Groupe de travail",
  [MEMBER_GROUP_TYPES.OTHER]: "Autre",
};
// Member groups table - Groupes annuels de membres (COPIL, commissions, bureaux...)
export const memberGroups = pgTable("member_groups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // Nom affiché (ex: COPIL, Commission événementiel)
  type: text("type").notNull().default(MEMBER_GROUP_TYPES.OTHER),
  year: integer("year").notNull(), // Année de mandat / exercice
  description: text("description"),
  color: text("color").default("#3b82f6").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  nameYearUnique: unique("member_groups_name_year_unique").on(table.name, table.year),
  yearIdx: index("member_groups_year_idx").on(table.year),
  typeIdx: index("member_groups_type_idx").on(table.type),
  activeIdx: index("member_groups_active_idx").on(table.isActive),
}));
