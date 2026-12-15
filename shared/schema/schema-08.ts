// @rbw-module komuno:shared/schema/schema-08
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 8/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { z } from "zod";
import { LOAN_STATUS } from "./schema-01";
import { isValidDomain, sanitizeText } from "./schema-05";
import { insertEventSchema } from "./schema-07";

// Pure Zod v4 schema
export const insertInscriptionSchema = z.object({
  eventId: z.string()
    .uuid("L'identifiant de l'événement n'est pas valide")
    .transform(sanitizeText),
  name: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  email: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .refine(isValidDomain, "Le domaine de votre adresse email n'est pas autorisé")
    .transform(sanitizeText),
  company: z.string()
    .max(100, "Le nom de la société est trop long (maximum 100 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string()
    .max(20, "Le numéro de téléphone est trop long (maximum 20 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  comments: z.string()
    .max(500, "Vos commentaires sont trop longs (maximum 500 caractères). Raccourcissez votre message.")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
});
// Schema for initial inscription (without eventId since it will be auto-generated)
export const initialInscriptionSchema = z.object({
  name: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  email: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .refine(isValidDomain, "Le domaine de votre adresse email n'est pas autorisé")
    .transform(sanitizeText),
  company: z.string()
    .max(100, "Le nom de la société est trop long (maximum 100 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string()
    .max(20, "Le numéro de téléphone est trop long (maximum 20 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  comments: z.string()
    .max(500, "Vos commentaires sont trop longs (maximum 500 caractères). Raccourcissez votre message.")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
});
// Schema for creating event with initial inscriptions
export const createEventWithInscriptionsSchema = z.object({
  event: insertEventSchema,
  initialInscriptions: z.array(initialInscriptionSchema).default([])
});
// Pure Zod v4 schema
export const insertUnsubscriptionSchema = z.object({
  eventId: z.string()
    .uuid("L'identifiant de l'événement n'est pas valide")
    .transform(sanitizeText),
  name: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  email: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .refine(isValidDomain, "Le domaine de votre adresse email n'est pas autorisé")
    .transform(sanitizeText),
  comments: z.string()
    .max(500, "Votre raison d'absence est trop longue (maximum 500 caractères). Raccourcissez votre message.")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
});
// Loan items schemas - Pure Zod v4 schema
export const insertLoanItemSchema = z.object({
  title: z.string()
    .min(3, "Le titre doit contenir au moins 3 caractères")
    .max(200, "Le titre est trop long (maximum 200 caractères)")
    .transform(sanitizeText),
  description: z.string()
    .max(5000, "La description est trop longue (maximum 5000 caractères)")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  lenderName: z.string()
    .min(2, "Le nom du JD qui prête doit contenir au moins 2 caractères")
    .max(100, "Le nom du JD est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  photoUrl: z.string()
    .url("L'URL de la photo n'est pas valide")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  proposedBy: z.string()
    .min(2, "Votre nom doit contenir au moins 2 caractères")
    .max(100, "Votre nom est trop long (maximum 100 caractères)")
    .transform(sanitizeText),
  proposedByEmail: z.string()
    .email("Adresse email invalide. Veuillez saisir une adresse email valide (ex: nom@domaine.fr)")
    .transform(sanitizeText),
  status: z.enum(["available", "borrowed", "reserved", "unavailable"]).optional(),
});
export const updateLoanItemSchema = z.object({
  title: z.string()
    .min(3, "Le titre doit contenir au moins 3 caractères")
    .max(200, "Le titre est trop long (maximum 200 caractères)")
    .optional(),
  description: z.string()
    .max(5000, "La description est trop longue (maximum 5000 caractères)")
    .optional()
    .nullable(),
  lenderName: z.string()
    .min(2, "Le nom du JD qui prête doit contenir au moins 2 caractères")
    .max(100, "Le nom du JD est trop long (maximum 100 caractères)")
    .optional(),
  photoUrl: z.string()
    .url("L'URL de la photo n'est pas valide")
    .optional()
    .nullable(),
});
export const updateLoanItemStatusSchema = z.object({
  status: z.enum([
    LOAN_STATUS.PENDING,
    LOAN_STATUS.AVAILABLE,
    LOAN_STATUS.BORROWED,
    LOAN_STATUS.UNAVAILABLE
  ]),
});
// Pure Zod v4 schema
export const insertPatronSchema = z.object({
  firstName: z.string()
    .min(2, "Le prénom doit contenir au moins 2 caractères")
    .max(100, "Le prénom ne peut pas dépasser 100 caractères")
    .transform(sanitizeText),
  lastName: z.string()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom ne peut pas dépasser 100 caractères")
    .transform(sanitizeText),
  role: z.string()
    .max(100, "La fonction ne peut pas dépasser 100 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  company: z.string()
    .max(200, "Le nom de la société ne peut pas dépasser 200 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  phone: z.string()
    .max(20, "Le numéro de téléphone ne peut pas dépasser 20 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  email: z.string()
    .email("Adresse email invalide")
    .transform(sanitizeText),
  notes: z.string()
    .max(2000, "Les notes ne peuvent pas dépasser 2000 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  department: z.string()
    .max(100, "Le département ne peut pas dépasser 100 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  city: z.string()
    .max(100, "La ville ne peut pas dépasser 100 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  postalCode: z.string()
    .max(20, "Le code postal ne peut pas dépasser 20 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  sector: z.string()
    .max(200, "Le secteur ne peut pas dépasser 200 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  referrerId: z.string()
    .optional()
    .transform(val => {
      if (!val || val.trim() === "") return undefined;
      return sanitizeText(val);
    })
    .refine(val => !val || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val), {
      message: "L'identifiant du prescripteur n'est pas valide"
    }),
  createdBy: z.string()
    .email("Email de l'administrateur invalide")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
});
// Pure Zod v4 schema
export const insertPatronDonationSchema = z.object({
  patronId: z.string()
    .uuid("L'identifiant du mécène n'est pas valide")
    .transform(sanitizeText),
  donatedAt: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}T|^\d{4}-\d{2}-\d{2}$/, "La date doit être au format YYYY-MM-DD ou ISO")
    .transform((val) => {
      // Handle both ISO format and YYYY-MM-DD
      if (val.includes('T')) {
        return new Date(val);
      }
      return new Date(val + 'T00:00:00.000Z');
    }),
  amountInCents: z.number()
    .int("Le montant doit être un nombre entier")
    .min(0, "Le montant ne peut pas être négatif")
    .optional(),
  amount: z.number()
    .int("Le montant doit être un nombre entier")
    .min(0, "Le montant ne peut pas être négatif")
    .optional(),
  occasion: z.string()
    .min(1, "L'occasion est obligatoire")
    .max(200, "L'occasion ne peut pas dépasser 200 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
  recordedBy: z.string()
    .email("Email de l'administrateur invalide")
    .transform(sanitizeText),
}).refine(
  (data) => data.amountInCents !== undefined || data.amount !== undefined,
  { message: "Soit 'amountInCents' soit 'amount' doit être fourni" }
).transform((data) => {
  const { amountInCents: _amountInCents, ...rest } = data;
  return {
    ...rest,
    // Normalize to 'amount' field for database
    amount: data.amountInCents ?? data.amount,
  };
});
// Pure Zod v4 schema
export const insertPatronUpdateSchema = z.object({
  patronId: z.string()
    .uuid("L'identifiant du mécène n'est pas valide")
    .transform(sanitizeText),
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
export const updatePatronUpdateSchema = z.object({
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
// Pure Zod v4 schema
export const insertIdeaPatronProposalSchema = z.object({
  ideaId: z.string()
    .uuid("L'identifiant de l'idée n'est pas valide")
    .transform(sanitizeText),
  patronId: z.string()
    .uuid("L'identifiant du mécène n'est pas valide")
    .transform(sanitizeText),
  proposedByAdminEmail: z.string()
    .email("Email de l'administrateur invalide")
    .transform(sanitizeText),
  status: z.enum(["proposed", "contacted", "declined", "converted"]).default("proposed"),
  comments: z.string()
    .max(1000, "Les commentaires ne peuvent pas dépasser 1000 caractères")
    .optional()
    .transform(val => val ? sanitizeText(val) : undefined),
});
export const updatePatronSchema = z.object({
  firstName: z.string()
    .min(2, "Le prénom doit contenir au moins 2 caractères")
    .max(100, "Le prénom ne peut pas dépasser 100 caractères")
    .transform(sanitizeText)
    .optional(),
  lastName: z.string()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom ne peut pas dépasser 100 caractères")
    .transform(sanitizeText)
    .optional(),
  role: z.string()
    .max(100, "La fonction ne peut pas dépasser 100 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  company: z.string()
    .max(200, "Le nom de la société ne peut pas dépasser 200 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  phone: z.string()
    .max(20, "Le numéro de téléphone ne peut pas dépasser 20 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  email: z.string()
    .email("Adresse email invalide")
    .transform(sanitizeText)
    .optional(),
  notes: z.string()
    .max(2000, "Les notes ne peuvent pas dépasser 2000 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  department: z.string()
    .max(100, "Le département ne peut pas dépasser 100 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  city: z.string()
    .max(100, "La ville ne peut pas dépasser 100 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  postalCode: z.string()
    .max(20, "Le code postal ne peut pas dépasser 20 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  sector: z.string()
    .max(200, "Le secteur ne peut pas dépasser 200 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
  referrerId: z.string()
    .optional()
    .nullable()
    .transform(val => {
      if (!val || val.trim() === "") return null;
      return sanitizeText(val);
    })
    .refine(val => !val || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val), {
      message: "L'identifiant du prescripteur n'est pas valide"
    }),
});
export const updateIdeaPatronProposalSchema = z.object({
  status: z.enum(["proposed", "contacted", "declined", "converted"]).optional(),
  comments: z.string()
    .max(1000, "Les commentaires ne peuvent pas dépasser 1000 caractères")
    .transform(val => sanitizeText(val))
    .optional(),
});
