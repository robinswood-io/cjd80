// @rbw-module komuno:shared/schema/schema-09
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 9/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { z } from "zod";
import { MEMBER_GROUP_TYPES, MEMBER_STATUS, PROSPECTION_STAGES, SONCAS_PROFILES } from "./schema-04";
import { clearableSanitizedText, isHttpUrl, sanitizeText } from "./schema-05";

// Pure Zod v4 schema
export const insertEventSponsorshipSchema = z.object({
  eventId: z.string()
    .min(1, "L'identifiant de l'événement est requis")
    .transform(sanitizeText),
  patronId: z.string()
    .uuid("L'identifiant du mécène n'est pas valide")
    .transform(sanitizeText),
  level: z.enum(["platinum", "gold", "silver", "bronze", "partner"], {
    message: "Niveau de sponsoring invalide"
  }).optional(),
  type: z.enum(["platinum", "gold", "silver", "bronze", "partner"], {
    message: "Type de sponsoring invalide"
  }).optional(),
  amountInCents: z.number()
    .int("Le montant doit être un nombre entier")
    .min(0, "Le montant ne peut pas être négatif")
    .optional(),
  amount: z.number()
    .int("Le montant doit être un nombre entier")
    .min(0, "Le montant ne peut pas être négatif")
    .optional(),
  benefits: z.string()
    .max(2000, "Les contreparties ne peuvent pas dépasser 2000 caractères")
    .transform(val => val ? sanitizeText(val) : undefined)
    .optional(),
  isPubliclyVisible: z.boolean().default(true),
  status: z.enum(["proposed", "confirmed", "completed", "cancelled"]).default("proposed"),
  logoUrl: z.string()
    .url("URL du logo invalide")
    .refine(isHttpUrl, "L'adresse web du logo doit utiliser http ou https")
    .max(500, "L'URL du logo est trop longue")
    .transform(val => val ? sanitizeText(val) : undefined)
    .optional(),
  websiteUrl: z.string()
    .url("URL du site web invalide")
    .refine(isHttpUrl, "L'adresse web du site doit utiliser http ou https")
    .max(500, "L'URL du site web est trop longue")
    .transform(val => val ? sanitizeText(val) : undefined)
    .optional(),
  notes: z.string()
    .max(2000, "Les notes ne peuvent pas dépasser 2000 caractères")
    .transform(val => val ? sanitizeText(val) : undefined)
    .optional(),
  proposedByAdminEmail: z.string()
    .email("Email de l'administrateur invalide")
    .transform(sanitizeText),
  confirmedAt: z.string()
    .optional()
    .nullable()
    .transform(val => {
      if (!val) return null;
      return val;
    }),
}).refine(
  (data) => data.level || data.type,
  { message: "Soit 'level' soit 'type' doit être fourni" }
).refine(
  (data) => data.amountInCents || data.amount,
  { message: "Soit 'amountInCents' soit 'amount' doit être fourni" }
).transform((data) => {
  const { type: _type, amountInCents: _amountInCents, confirmedAt, ...rest } = data;
  return {
    ...rest,
    level: data.level ?? data.type ?? '',
    amount: data.amountInCents ?? data.amount ?? 0,
    ...(confirmedAt !== null && confirmedAt !== undefined ? { confirmedAt } : {}),
  };
});
export const updateEventSponsorshipSchema = z.object({
  level: z.enum(["platinum", "gold", "silver", "bronze", "partner"]).optional(),
  amount: z.number().int().min(0).optional(),
  benefits: z.string()
    .max(2000, "Les contreparties ne peuvent pas dépasser 2000 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  isPubliclyVisible: z.boolean().optional(),
  status: z.enum(["proposed", "confirmed", "completed", "cancelled"]).optional(),
  logoUrl: z.string()
    .url("URL du logo invalide")
    .refine(isHttpUrl, "L'adresse web du logo doit utiliser http ou https")
    .max(500)
    .transform(val => sanitizeText(val))
    .optional(),
  websiteUrl: z.string()
    .url("URL du site web invalide")
    .refine(isHttpUrl, "L'adresse web du site doit utiliser http ou https")
    .max(500)
    .transform(val => sanitizeText(val))
    .optional(),
  confirmedAt: z.string().optional().nullable(),
});
// Pure Zod v4 schema
export const insertMemberSchema = z.object({
  email: z.string().email().transform(sanitizeText),
  firstName: z.string().min(2).max(100).transform(sanitizeText),
  lastName: z.string().min(2).max(100).transform(sanitizeText),
  company: z.string().max(200).optional().transform(val => val ? sanitizeText(val) : undefined),
  department: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  city: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  postalCode: z.string().max(20).optional().transform(val => val ? sanitizeText(val) : undefined),
  firstContactDate: z.union([z.string().datetime(), z.date()]).optional(),
  meetingDate: z.union([z.string().datetime(), z.date()]).optional(),
  sector: z.string().max(200).optional().transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string().max(20).optional().transform(val => val ? sanitizeText(val) : undefined),
  role: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  cjdRole: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  notes: z.string().max(2000).optional().transform(val => val ? sanitizeText(val) : undefined),
  status: z.enum([
    MEMBER_STATUS.ACTIVE,
    MEMBER_STATUS.PROPOSED,
    MEMBER_STATUS.INACTIVE,
  ]).default(MEMBER_STATUS.ACTIVE),
  prospectionStatus: z.enum([
    PROSPECTION_STAGES.QUALIFICATION,
    PROSPECTION_STAGES.R1,
    PROSPECTION_STAGES.R2,
    PROSPECTION_STAGES.CONTRACTUALISATION,
    PROSPECTION_STAGES.HORS_CIBLE,
    PROSPECTION_STAGES.EN_REFLEXION,
    PROSPECTION_STAGES.REFUSE,
    PROSPECTION_STAGES.SIGNE,
  ]).optional(),
  proposedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
  soncasProfile: z.enum(SONCAS_PROFILES).optional(),
  assignedTo: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
// Pure Zod v4 schema
export const insertMemberActivitySchema = z.object({
  memberEmail: z.string().email().transform(sanitizeText),
  activityType: z.enum(['idea_proposed', 'vote_cast', 'event_registered', 'event_unregistered', 'patron_suggested']),
  entityType: z.enum(['idea', 'vote', 'event', 'patron']),
  entityId: z.string().uuid().optional(),
  entityTitle: z.string().max(500).optional().transform(val => val ? sanitizeText(val) : undefined),
  metadata: z.string().optional(),
  scoreImpact: z.number().int(),
});
export const updateMemberSchema = z.object({
  firstName: z.string().min(2).max(100).transform(sanitizeText).optional(),
  lastName: z.string().min(2).max(100).transform(sanitizeText).optional(),
  company: clearableSanitizedText(200),
  department: clearableSanitizedText(100),
  city: clearableSanitizedText(100),
  postalCode: clearableSanitizedText(20),
  firstContactDate: z.union([z.string().datetime(), z.date(), z.null()]).optional().transform((val) => val === null ? null : val),
  meetingDate: z.union([z.string().datetime(), z.date(), z.null()]).optional().transform((val) => val === null ? null : val),
  sector: clearableSanitizedText(200),
  phone: clearableSanitizedText(20),
  role: clearableSanitizedText(100),
  cjdRole: clearableSanitizedText(100),
  notes: clearableSanitizedText(2000),
  status: z.enum([
    MEMBER_STATUS.ACTIVE,
    MEMBER_STATUS.PROPOSED,
    MEMBER_STATUS.INACTIVE,
  ]).optional(),
  prospectionStatus: z.enum([
    PROSPECTION_STAGES.QUALIFICATION,
    PROSPECTION_STAGES.R1,
    PROSPECTION_STAGES.R2,
    PROSPECTION_STAGES.CONTRACTUALISATION,
    PROSPECTION_STAGES.HORS_CIBLE,
    PROSPECTION_STAGES.EN_REFLEXION,
    PROSPECTION_STAGES.REFUSE,
    PROSPECTION_STAGES.SIGNE,
  ]).nullable().optional(),
  soncasProfile: z.enum(SONCAS_PROFILES).nullable().optional(),
  assignedTo: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const assignMemberSchema = z.object({
  assignedTo: z.string().email("Email de l'admin invalide").transform(sanitizeText),
  note: z.string().max(500).optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const proposeMemberSchema = z.object({
  email: z.string().email("Adresse email invalide").transform(sanitizeText),
  firstName: z.string().min(2, "Le prénom doit contenir au moins 2 caractères").max(100).transform(sanitizeText),
  lastName: z.string().min(2, "Le nom doit contenir au moins 2 caractères").max(100).transform(sanitizeText),
  company: z.string().max(200).optional().transform(val => val ? sanitizeText(val) : undefined),
  department: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  city: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  postalCode: z.string().max(20).optional().transform(val => val ? sanitizeText(val) : undefined),
  firstContactDate: z.union([z.string().datetime(), z.date()]).optional(),
  meetingDate: z.union([z.string().datetime(), z.date()]).optional(),
  sector: z.string().max(200).optional().transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string().max(20).optional().transform(val => val ? sanitizeText(val) : undefined),
  role: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  cjdRole: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  notes: z.string().max(2000).optional().transform(val => val ? sanitizeText(val) : undefined),
  proposedBy: z.string().email("Email du proposeur invalide").transform(sanitizeText),
  soncasProfile: z.enum(SONCAS_PROFILES).optional(),
});
// Schema pour les contacts de mécènes
export const insertPatronContactSchema = z.object({
  patronId: z.string().uuid(),
  firstName: z.string().min(2).max(100).transform(sanitizeText),
  lastName: z.string().min(2).max(100).transform(sanitizeText),
  role: z.string().max(100).optional().transform(val => val ? sanitizeText(val) : undefined),
  email: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string().max(20).optional().transform(val => val ? sanitizeText(val) : undefined),
  isPrimary: z.boolean().default(false),
  notes: z.string().max(2000).optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const updatePatronContactSchema = z.object({
  firstName: z.string().min(2).max(100).transform(sanitizeText).optional(),
  lastName: z.string().min(2).max(100).transform(sanitizeText).optional(),
  role: z.string().max(100).transform(sanitizeText).optional(),
  email: z.string().email().transform(sanitizeText).optional(),
  phone: z.string().max(20).transform(sanitizeText).optional(),
  isPrimary: z.boolean().optional(),
  notes: z.string().max(2000).transform(sanitizeText).optional(),
});
// Schemas for member statuses (personnalisables)
export const insertMemberStatusSchema = z.object({
  code: z.string().min(1).max(50).transform(sanitizeText),
  label: z.string().min(1).max(100).transform(sanitizeText),
  category: z.enum(['member', 'prospect']),
  color: z.enum(['green', 'orange', 'gray', 'red', 'blue', 'yellow', 'purple', 'cyan', 'pink', 'indigo']).default('gray'),
  description: z.string().max(500).optional().transform(val => val ? sanitizeText(val) : undefined),
  displayOrder: z.number().int().min(0).default(0),
});
export const updateMemberStatusSchema = z.object({
  code: z.string().min(1).max(50).transform(sanitizeText).optional(),
  label: z.string().min(1).max(100).transform(sanitizeText).optional(),
  category: z.enum(['member', 'prospect']).optional(),
  color: z.enum(['green', 'orange', 'gray', 'red', 'blue', 'yellow', 'purple', 'cyan', 'pink', 'indigo']).optional(),
  description: z.string().max(500).transform(sanitizeText).optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});
// Schemas for member tags
export const insertMemberTagSchema = z.object({
  name: z.string().min(1, "Le nom du tag est requis").max(50).transform(sanitizeText),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "La couleur doit être au format hex (#RRGGBB)").default("#3b82f6"),
  description: z.string().max(500).optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const updateMemberTagSchema = z.object({
  name: z.string().min(1).max(50).transform(sanitizeText).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  description: z.string().max(500).optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const assignMemberTagSchema = z.object({
  memberEmail: z.string().email().transform(sanitizeText),
  tagId: z.string().uuid(),
  assignedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
// Schemas for annual member groups
const memberGroupTypeValues = [
  MEMBER_GROUP_TYPES.COPIL,
  MEMBER_GROUP_TYPES.COMMISSION,
  MEMBER_GROUP_TYPES.BUREAU,
  MEMBER_GROUP_TYPES.WORKING_GROUP,
  MEMBER_GROUP_TYPES.OTHER,
] as const;
export const insertMemberGroupSchema = z.object({
  name: z.string().min(1, "Le nom du groupe est requis").max(120).transform(sanitizeText),
  type: z.enum(memberGroupTypeValues).default(MEMBER_GROUP_TYPES.OTHER),
  year: z.number().int().min(2000).max(2100),
  description: z.string().max(1000).optional().transform(val => val ? sanitizeText(val) : undefined),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "La couleur doit être au format hex (#RRGGBB)").default("#3b82f6"),
  isActive: z.boolean().default(true),
  createdBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const updateMemberGroupSchema = insertMemberGroupSchema.partial().extend({
  year: z.number().int().min(2000).max(2100).optional(),
});
export const insertMemberGroupMembershipSchema = z.object({
  groupId: z.string().uuid(),
  memberEmail: z.string().email().transform(sanitizeText),
  role: z.string().max(120).optional().transform(val => val ? sanitizeText(val) : undefined),
  mission: z.string().max(1000).optional().transform(val => val ? sanitizeText(val) : undefined),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(1000).optional().transform(val => val ? sanitizeText(val) : undefined),
  assignedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const updateMemberGroupMembershipSchema = insertMemberGroupMembershipSchema.omit({ groupId: true, memberEmail: true }).partial();
export const duplicateMemberGroupSchema = z.object({
  targetYear: z.number().int().min(2000).max(2100),
  name: z.string().min(1).max(120).optional().transform(val => val ? sanitizeText(val) : undefined),
});
// Schemas for member tasks
export const insertMemberTaskSchema = z.object({
  memberEmail: z.string().email().transform(sanitizeText),
  title: z.string().min(1, "Le titre est requis").max(200).transform(sanitizeText),
  description: z.string().max(2000).optional().transform(val => val ? sanitizeText(val) : undefined),
  taskType: z.enum(['call', 'email', 'meeting', 'custom']),
  status: z.enum(['todo', 'in_progress', 'completed', 'cancelled']).default('todo'),
  dueDate: z.string().datetime().optional(),
  assignedTo: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
  createdBy: z.string().email().transform(sanitizeText),
});
export const updateMemberTaskSchema = z.object({
  title: z.string().min(1).max(200).transform(sanitizeText).optional(),
  description: z.string().max(2000).optional().transform(val => val ? sanitizeText(val) : undefined),
  taskType: z.enum(['call', 'email', 'meeting', 'custom']).optional(),
  status: z.enum(['todo', 'in_progress', 'completed', 'cancelled']).optional(),
  dueDate: z.string().datetime().optional().nullable(),
  assignedTo: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
  completedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
// Schemas for member relations
export const insertMemberRelationSchema = z.object({
  memberEmail: z.string().email().transform(sanitizeText),
  relatedMemberEmail: z.string().email().transform(sanitizeText),
  relationType: z.enum(['sponsor', 'team', 'custom']),
  description: z.string().max(500).optional().transform(val => val ? sanitizeText(val) : undefined),
  createdBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
// Schemas for member contacts (historique d'interactions)
export const insertMemberContactSchema = z.object({
  memberEmail: z.string().email("Email du membre invalide").transform(sanitizeText),
  type: z.enum(["meeting", "email", "call", "lunch", "event"], {
    message: "Le type doit être 'meeting', 'email', 'call', 'lunch' ou 'event'"
  }),
  subject: z.string()
    .min(3, "Le sujet doit contenir au moins 3 caractères")
    .max(200, "Le sujet ne peut pas dépasser 200 caractères")
    .transform(sanitizeText),
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La date doit être au format YYYY-MM-DD"),
  startTime: z.string()
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  duration: z.number()
    .int("La durée doit être un nombre entier")
    .min(0, "La durée ne peut pas être négative")
    .optional(),
  description: z.string()
    .min(1, "La description est obligatoire")
    .max(3000, "La description ne peut pas dépasser 3000 caractères")
    .transform(sanitizeText),
  notes: z.string()
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  createdBy: z.string()
    .email("Email de l'administrateur invalide")
    .optional()
    .pipe(z.string().transform(sanitizeText).optional()),
});
export const updateMemberContactSchema = z.object({
  type: z.enum(["meeting", "email", "call", "lunch", "event"]).optional(),
  subject: z.string()
    .min(3, "Le sujet doit contenir au moins 3 caractères")
    .max(200, "Le sujet ne peut pas dépasser 200 caractères")
    .transform(sanitizeText)
    .optional(),
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La date doit être au format YYYY-MM-DD")
    .optional(),
  startTime: z.string()
    .regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "L'heure doit être au format HH:MM")
    .transform(val => sanitizeText(val))
    .optional(),
  duration: z.number()
    .int("La durée doit être un nombre entier")
    .min(0, "La durée ne peut pas être négative")
    .optional(),
  description: z.string()
    .min(1, "La description est obligatoire")
    .max(3000, "La description ne peut pas dépasser 3000 caractères")
    .transform(sanitizeText)
    .optional(),
  notes: z.string()
    .max(2000, "Les notes ne peuvent pas dépasser 2000 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
});
// Schemas for tracking metrics
export const insertTrackingMetricSchema = z.object({
  entityType: z.enum(['member', 'patron']),
  entityId: z.string().min(1),
  entityEmail: z.string().email().transform(sanitizeText),
  metricType: z.enum(['status_change', 'engagement', 'contact', 'conversion', 'activity']),
  metricValue: z.number().optional(),
  metricData: z.string().optional().transform(val => val ? sanitizeText(val) : undefined),
  description: z.string().max(1000).optional().transform(val => val ? sanitizeText(val) : undefined),
  recordedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
