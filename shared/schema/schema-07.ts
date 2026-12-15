// @rbw-module komuno:shared/schema/schema-07
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 7/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { z } from "zod";
import { ADMIN_ROLES, EVENT_BUDGET_LINE_STATUS, EVENT_COMMITMENT_STATUS, EVENT_OBJECTIVE_STATUS, EVENT_QUOTE_STATUS, EVENT_SUPPLIER_STATUS, EVENT_WORKSTREAM_STATUS, IDEA_STATUS } from "./schema-01";
import { isHttpUrl, sanitizeText } from "./schema-05";
import { currencySchema, eventBudgetLineStatusValues, eventBudgetLineTypeValues, eventCommitmentStatusValues, eventObjectiveStatusValues, eventObjectiveTypeValues, eventQuoteStatusValues, eventSupplierStatusValues, eventWorkstreamStatusValues, isHelloAssoUrl, isoDateOnlySchema, optionalSanitizedUrlSchema } from "./schema-06";

export const insertEventWorkstreamSchema = z.object({
  name: z.string().min(2).max(200).transform(sanitizeText),
  description: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  category: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  status: z.enum(eventWorkstreamStatusValues).default(EVENT_WORKSTREAM_STATUS.TODO),
  ownerEmail: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  dueDate: isoDateOnlySchema.optional().nullable(),
  priority: z.number().int().min(1).max(5).default(3),
  orderIndex: z.number().int().min(0).max(10000).default(0),
});
export const updateEventWorkstreamSchema = insertEventWorkstreamSchema.partial();
export const insertEventSupplierCandidateSchema = z.object({
  workstreamId: z.string().uuid().optional().nullable(),
  name: z.string().min(2).max(240).transform(sanitizeText),
  category: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  contactName: z.string().max(200).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  contactEmail: z.string().email().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  contactPhone: z.string().max(80).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  website: optionalSanitizedUrlSchema,
  status: z.enum(eventSupplierStatusValues).default(EVENT_SUPPLIER_STATUS.IDENTIFIED),
  rating: z.number().int().min(1).max(5).optional().nullable(),
  notes: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const updateEventSupplierCandidateSchema = insertEventSupplierCandidateSchema.partial();
export const insertEventSupplierQuoteSchema = z.object({
  supplierId: z.string().uuid(),
  workstreamId: z.string().uuid().optional().nullable(),
  title: z.string().min(2).max(240).transform(sanitizeText),
  amountInCents: z.number().int().min(0).max(1000000000).default(0),
  currency: currencySchema,
  status: z.enum(eventQuoteStatusValues).default(EVENT_QUOTE_STATUS.REQUESTED),
  validUntil: isoDateOnlySchema.optional().nullable(),
  documentUrl: optionalSanitizedUrlSchema,
  terms: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  notes: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const updateEventSupplierQuoteSchema = insertEventSupplierQuoteSchema.partial();
export const insertEventSupplierCommitmentSchema = z.object({
  supplierId: z.string().uuid(),
  quoteId: z.string().uuid().optional().nullable(),
  workstreamId: z.string().uuid().optional().nullable(),
  title: z.string().min(2).max(240).transform(sanitizeText),
  committedAmountInCents: z.number().int().min(0).max(1000000000).default(0),
  actualAmountInCents: z.number().int().min(0).max(1000000000).optional().nullable(),
  currency: currencySchema,
  status: z.enum(eventCommitmentStatusValues).default(EVENT_COMMITMENT_STATUS.PLANNED),
  dueDate: isoDateOnlySchema.optional().nullable(),
  paidAt: z.string().datetime().optional().nullable(),
  notes: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const updateEventSupplierCommitmentSchema = insertEventSupplierCommitmentSchema.partial();
export const insertEventObjectiveSchema = z.object({
  type: z.enum(eventObjectiveTypeValues),
  label: z.string().min(2).max(200).transform(sanitizeText),
  targetValue: z.number().int().min(0).max(1000000000).default(0),
  currentValue: z.number().int().min(0).max(1000000000).default(0),
  unit: z.string().max(80).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  status: z.enum(eventObjectiveStatusValues).default(EVENT_OBJECTIVE_STATUS.TRACKING),
  notes: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const updateEventObjectiveSchema = insertEventObjectiveSchema.partial();
export const insertEventBudgetLineSchema = z.object({
  workstreamId: z.string().uuid().optional().nullable(),
  supplierId: z.string().uuid().optional().nullable(),
  quoteId: z.string().uuid().optional().nullable(),
  commitmentId: z.string().uuid().optional().nullable(),
  financialBudgetId: z.string().uuid().optional().nullable(),
  financialExpenseId: z.string().uuid().optional().nullable(),
  financialRevenueId: z.string().uuid().optional().nullable(),
  type: z.enum(eventBudgetLineTypeValues),
  label: z.string().min(2).max(240).transform(sanitizeText),
  category: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  plannedAmountInCents: z.number().int().min(0).max(1000000000).default(0),
  committedAmountInCents: z.number().int().min(0).max(1000000000).default(0),
  actualAmountInCents: z.number().int().min(0).max(1000000000).default(0),
  currency: currencySchema,
  status: z.enum(eventBudgetLineStatusValues).default(EVENT_BUDGET_LINE_STATUS.PLANNED),
  notes: z.string().max(5000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
export const updateEventBudgetLineSchema = insertEventBudgetLineSchema.partial();
// Ultra-secure insert schemas with validation - Pure Zod v4 schema (avoiding drizzle-zod type recursion)
export const insertAdminSchema = z.object({
  email: z.string()
    .email("Email invalide")
    .min(5, "Email trop court")
    .max(100, "Email trop long")
    .transform(sanitizeText),
  firstName: z.string()
    .min(1, "Le prénom est obligatoire")
    .max(50, "Le prénom ne peut pas dépasser 50 caractères")
    .transform(sanitizeText),
  lastName: z.string()
    .min(1, "Le nom de famille est obligatoire")
    .max(50, "Le nom de famille ne peut pas dépasser 50 caractères")
    .transform(sanitizeText),
  password: z.string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .max(128, "Le mot de passe ne peut pas dépasser 128 caractères")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Le mot de passe doit contenir au moins : 1 majuscule (A-Z), 1 minuscule (a-z) et 1 chiffre (0-9)")
    .optional()
    .nullable(),
  addedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
  role: z.enum([
    ADMIN_ROLES.SUPER_ADMIN,
    ADMIN_ROLES.IDEAS_READER,
    ADMIN_ROLES.IDEAS_MANAGER,
    ADMIN_ROLES.EVENTS_READER,
    ADMIN_ROLES.EVENTS_MANAGER
  ]).default(ADMIN_ROLES.IDEAS_READER),
});
export const updateAdminSchema = z.object({
  role: z.enum([
    ADMIN_ROLES.SUPER_ADMIN,
    ADMIN_ROLES.IDEAS_READER,
    ADMIN_ROLES.IDEAS_MANAGER,
    ADMIN_ROLES.EVENTS_READER,
    ADMIN_ROLES.EVENTS_MANAGER
  ]).optional(),
  isActive: z.boolean().optional(),
});
export const updateAdminInfoSchema = z.object({
  firstName: z.string()
    .min(1, "Le prénom est obligatoire")
    .max(50, "Le prénom ne peut pas dépasser 50 caractères")
    .transform(sanitizeText),
  lastName: z.string()
    .min(1, "Le nom de famille est obligatoire")
    .max(50, "Le nom de famille ne peut pas dépasser 50 caractères")
    .transform(sanitizeText),
  notificationEmail: z.string().email("Email invalide").optional().nullable(),
});
export const updateAdminPasswordSchema = z.object({
  password: z.string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères")
    .max(128, "Le mot de passe ne peut pas dépasser 128 caractères")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Le mot de passe doit contenir au moins : 1 majuscule (A-Z), 1 minuscule (a-z) et 1 chiffre (0-9)"),
});
// Pure Zod v4 schema (avoiding drizzle-zod type recursion)
export const insertIdeaSchema = z.object({
  title: z.string()
    .min(3, "Le titre doit contenir au moins 3 caractères")
    .max(200, "Le titre est trop long (maximum 200 caractères). Raccourcissez votre titre ou utilisez la description pour plus de détails.")
    .transform(sanitizeText),
  description: z.string()
    .max(5000, "Description trop longue (max 5000 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  proposedBy: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  proposedByEmail: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .transform(sanitizeText),
  company: z.string()
    .max(100, "Le nom de la société est trop long (maximum 100 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string()
    .max(20, "Le numéro de téléphone est trop long (maximum 20 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  deadline: z.string().datetime().optional(),
});
export const updateIdeaStatusSchema = z.object({
  status: z.enum([
    IDEA_STATUS.PENDING,
    IDEA_STATUS.APPROVED,
    IDEA_STATUS.REJECTED,
    IDEA_STATUS.UNDER_REVIEW,
    IDEA_STATUS.POSTPONED,
    IDEA_STATUS.COMPLETED
  ]),
});
export const updateIdeaSchema = z.object({
  title: z.string()
    .min(1, "Le titre est requis")
    .max(255, "Le titre est trop long (maximum 255 caractères). Raccourcissez votre titre."),
  description: z.string().nullable().optional(),
  proposedBy: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  proposedByEmail: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .transform(sanitizeText),
  createdAt: z.string().datetime("La date de publication n'est pas valide").optional(),
});
// Pure Zod v4 schema
export const insertVoteSchema = z.object({
  ideaId: z.string()
    .min(1, "ID d'idée requis")
    .refine(
      (id) => {
        // Accepter les UUIDs standard (36 caractères) ou les IDs existants (20 caractères alphanumériques)
        const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id);
        const isLegacyId = /^[a-zA-Z0-9]{20}$/.test(id);
        return isUuid || isLegacyId;
      },
      "ID d'idée invalide"
    )
    .transform(sanitizeText),
  voterName: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  voterEmail: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .transform(sanitizeText),
});
// Pure Zod v4 schema
export const insertEventSchema = z.object({
  title: z.string()
    .min(3, "Le titre doit contenir au moins 3 caractères")
    .max(200, "Le titre est trop long (maximum 200 caractères). Raccourcissez votre titre ou utilisez la description pour plus de détails.")
    .transform(sanitizeText),
  description: z.string()
    .max(5000, "La description est trop longue (maximum 5000 caractères). Raccourcissez votre texte.")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  date: z.string().datetime("La date n'est pas valide. Veuillez sélectionner une date et heure correctes."),
  location: z.string()
    .max(200, "Le nom du lieu est trop long (maximum 200 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  maxParticipants: z.number()
    .min(1, "Le nombre maximum de participants doit être d'au moins 1 personne")
    .max(1000, "Le nombre maximum de participants ne peut pas dépasser 1000 personnes")
    .optional(),
  helloAssoLink: z.string()
    .optional()
    .refine(url => !url || z.string().url().safeParse(url).success, "L'adresse web n'est pas valide. Veuillez saisir une URL complète (ex: https://exemple.com)")
    .refine(isHelloAssoUrl, "L'adresse doit être un lien HelloAsso valide")
    .transform(val => val ? sanitizeText(val) : undefined),
  enableExternalRedirect: z.boolean().optional(),
  externalRedirectUrl: z.string()
    .optional()
    .refine(url => !url || z.string().url().safeParse(url).success, "L'adresse web de redirection n'est pas valide. Veuillez saisir une URL complète (ex: https://exemple.com)")
    .refine(isHttpUrl, "L'adresse web de redirection doit utiliser http ou https")
    .transform(val => val ? sanitizeText(val) : undefined),
  showInscriptionsCount: z.boolean().optional(),
  showAvailableSeats: z.boolean().optional(),
  allowUnsubscribe: z.boolean().optional(),
  redUnsubscribeButton: z.boolean().optional(),
  buttonMode: z.enum(["subscribe", "unsubscribe", "both", "custom"]).optional(),
  customButtonText: z.string()
    .max(50, "Le texte du bouton personnalisé est trop long (maximum 50 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  organizationId: z.string().uuid().optional().nullable(),
  originOrganizationId: z.string().uuid().optional().nullable(),
  sourceEventId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  sourceInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : undefined),
  federationVisibility: z.enum(['local', 'parent_region', 'child_sections', 'network', 'selected_organizations']).optional(),
  federationStatus: z.enum(['local_only', 'proposed_to_region', 'accepted_by_region', 'published_to_sections', 'imported']).optional(),
  isFederatedCopy: z.boolean().optional(),
  canonicalEventId: z.string().uuid().optional().nullable(),
  status: z.enum(["draft", "published", "cancelled", "archived", "postponed", "completed"]).optional(),
});
export const surveyQuestionOptionSchema = z.object({
  label: z.string().min(1).max(200).transform(sanitizeText),
  value: z.string().min(1).max(200).optional().transform(val => val ? sanitizeText(val) : undefined),
});
export const surveyQuestionSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().min(2, "Le libellé de question doit contenir au moins 2 caractères").max(500).transform(sanitizeText),
  description: z.string().max(1000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  type: z.enum(["text", "textarea", "email", "phone", "number", "date", "select", "radio", "multiselect", "checkbox", "rating"]),
  required: z.boolean().default(false),
  options: z.array(surveyQuestionOptionSchema).default([]),
  validation: z.record(z.string(), z.unknown()).default({}),
  orderIndex: z.number().int().min(0).optional(),
});
export const insertSurveyFormSchema = z.object({
  title: z.string().min(3, "Le titre du formulaire doit contenir au moins 3 caractères").max(200).transform(sanitizeText),
  slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().max(3000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  status: z.enum(["draft", "published", "closed"]).default("draft"),
  collectRespondentInfo: z.boolean().default(false),
  allowMultipleSubmissions: z.boolean().default(true),
  successMessage: z.string().max(1000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  expiresAt: z.string().datetime().optional().nullable(),
  organizationId: z.string().uuid().optional().nullable(),
  originOrganizationId: z.string().uuid().optional().nullable(),
  sourceFormId: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  sourceInstanceUrl: z.string().url().optional().nullable().transform(val => val ? sanitizeText(val) : val),
  federationVisibility: z.enum(['local', 'parent_region', 'child_sections', 'network', 'selected_organizations']).optional(),
  federationStatus: z.enum(['local_only', 'proposed_to_region', 'accepted_by_region', 'published_to_sections', 'imported']).optional(),
  isFederatedCopy: z.boolean().optional(),
  canonicalFormId: z.string().uuid().optional().nullable(),
  requireConsent: z.boolean().default(false),
  consentText: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  retentionDays: z.number().int().min(1).max(3650).optional().nullable(),
  questions: z.array(surveyQuestionSchema).default([]),
});
export const updateSurveyFormSchema = insertSurveyFormSchema.partial().extend({
  questions: z.array(surveyQuestionSchema).optional(),
});
export const submitSurveyResponseSchema = z.object({
  respondentName: z.string().max(200).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  respondentEmail: z.string().email("Adresse email invalide").optional().nullable().transform(val => val ? sanitizeText(val) : val),
  answers: z.record(z.string(), z.unknown()).default({}),
  consentAccepted: z.boolean().optional().default(false),
});
const integrationProviderSchema = z.enum(["helloasso", "stripe", "brevo", "google_calendar", "microsoft_calendar", "ics", "webhook"]);
const integrationStatusSchema = z.enum(["disconnected", "connected", "error", "disabled"]);
const integrationAuthTypeSchema = z.enum(["none", "api_key", "oauth", "webhook_secret"]);
const integrationSyncStatusSchema = z.enum(["pending", "running", "success", "failed", "partial"]);
const integrationWebhookStatusSchema = z.enum(["received", "processed", "ignored", "failed"]);
const integrationOutboundWebhookStatusSchema = z.enum(["pending", "delivered", "failed", "retrying", "skipped"]);
export const insertIntegrationAccountSchema = z.object({
  provider: integrationProviderSchema,
  label: z.string().min(2).max(200).transform(sanitizeText),
  organizationId: z.string().uuid().optional().nullable(),
  status: integrationStatusSchema.default("disconnected"),
  authType: integrationAuthTypeSchema.default("none"),
  scopes: z.array(z.string().max(120).transform(sanitizeText)).default([]),
  settings: z.record(z.string(), z.unknown()).default({}),
  secretFingerprint: z.string().max(120).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  secretEncrypted: z.boolean().default(false),
  enabled: z.boolean().default(true),
});
export const updateIntegrationAccountSchema = insertIntegrationAccountSchema.partial();
export const insertIntegrationSyncRunSchema = z.object({
  accountId: z.string().uuid().optional().nullable(),
  provider: integrationProviderSchema,
  operation: z.string().min(2).max(120).transform(sanitizeText),
  status: integrationSyncStatusSchema.default("pending"),
  pulledCount: z.number().int().min(0).default(0),
  pushedCount: z.number().int().min(0).default(0),
  skippedCount: z.number().int().min(0).default(0),
  errorCount: z.number().int().min(0).default(0),
  error: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export const updateIntegrationSyncRunSchema = insertIntegrationSyncRunSchema.partial().extend({
  status: integrationSyncStatusSchema.optional(),
});
export const insertIntegrationWebhookEventSchema = z.object({
  provider: integrationProviderSchema,
  accountId: z.string().uuid().optional().nullable(),
  externalEventId: z.string().min(1).max(300).transform(sanitizeText),
  eventType: z.string().min(1).max(200).transform(sanitizeText),
  payloadHash: z.string().min(16).max(128).transform(sanitizeText),
  payload: z.record(z.string(), z.unknown()).default({}),
  status: integrationWebhookStatusSchema.default("received"),
});
export const insertIntegrationOutboundWebhookDeliverySchema = z.object({
  accountId: z.string().uuid(),
  eventId: z.string().min(1).max(300).transform(sanitizeText),
  eventType: z.string().min(1).max(200).transform(sanitizeText),
  payloadHash: z.string().min(16).max(128).transform(sanitizeText),
  payload: z.record(z.string(), z.unknown()).default({}),
  status: integrationOutboundWebhookStatusSchema.default("pending"),
  attemptCount: z.number().int().min(0).default(0),
  maxAttempts: z.number().int().min(1).max(10).default(3),
  error: z.string().max(2000).optional().nullable().transform(val => val ? sanitizeText(val) : val),
});
