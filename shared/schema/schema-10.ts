// @rbw-module komuno:shared/schema/schema-10
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 10/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { z } from "zod";
import { ADMIN_ROLES, type AdminRole, EVENT_STATUS, admins, ideas, organizationNetworks, passwordResetTokens, votes } from "./schema-01";
import { businessAuditLogs, eventObjectives, eventOperationPlans, eventSupplierCandidates, eventSupplierCommitments, eventSupplierQuotes, eventSyndications, eventWorkstreams, events, organizationRelations, organizations, surveyFormSyndications, surveyForms, surveyQuestions, surveyResponses } from "./schema-02";
import { automationEvents, automationRuns, automationStepRuns, automationWorkflowVersions, automationWorkflows, inscriptions, integrationAccounts, integrationOutboundWebhookDeliveries, integrationSyncRuns, integrationWebhookEvents, loanItems, pushSubscriptions, surveyFormResponseSummaries, trainingPrograms, trainingSessions, trainingSyncRuns, unsubscriptions } from "./schema-03";
import { ideaPatronProposals, memberActivities, memberGroups, memberTagAssignments, memberTags, members, patronDonations, patronUpdates, patrons, trainingInterests } from "./schema-04";
import { eventSponsorships, memberContacts, memberGroupMemberships, memberRelations, memberTasks, sanitizeText, trackingAlerts, trackingMetrics } from "./schema-05";
import { automationDefinitionSchema, automationStepSchema, insertAutomationEventSchema, insertAutomationWorkflowSchema, insertBusinessAuditLogSchema, insertEventSyndicationSchema, insertOrganizationNetworkSchema, insertOrganizationRelationSchema, insertOrganizationSchema, insertSurveyFormSyndicationSchema, insertTrainingInterestSchema, insertTrainingProgramSchema, insertTrainingSessionSchema, insertTrainingSyncRunSchema, submitTrainingInterestSchema, updateAutomationWorkflowSchema, updateSurveyFormSyndicationSchema, updateTrainingProgramSchema, updateTrainingSessionSchema, upsertEventOperationPlanSchema } from "./schema-06";
import { insertAdminSchema, insertEventBudgetLineSchema, insertEventObjectiveSchema, insertEventSchema, insertEventSupplierCandidateSchema, insertEventSupplierCommitmentSchema, insertEventSupplierQuoteSchema, insertEventWorkstreamSchema, insertIdeaSchema, insertIntegrationAccountSchema, insertIntegrationOutboundWebhookDeliverySchema, insertIntegrationSyncRunSchema, insertIntegrationWebhookEventSchema, insertSurveyFormSchema, insertVoteSchema, submitSurveyResponseSchema, updateEventBudgetLineSchema, updateEventObjectiveSchema, updateEventSupplierCandidateSchema, updateEventSupplierCommitmentSchema, updateEventSupplierQuoteSchema, updateEventWorkstreamSchema, updateIntegrationAccountSchema, updateSurveyFormSchema } from "./schema-07";
import { insertIdeaPatronProposalSchema, insertInscriptionSchema, insertLoanItemSchema, insertPatronDonationSchema, insertPatronSchema, insertPatronUpdateSchema, insertUnsubscriptionSchema } from "./schema-08";
import { insertEventSponsorshipSchema, insertMemberActivitySchema, insertMemberContactSchema, insertMemberGroupMembershipSchema, insertMemberGroupSchema, insertMemberRelationSchema, insertMemberSchema, insertMemberTagSchema, insertMemberTaskSchema } from "./schema-09";

// Schemas for tracking alerts
export const insertTrackingAlertSchema = z.object({
  entityType: z.enum(['member', 'patron']),
  entityId: z.string().min(1),
  entityEmail: z.string().email().transform(sanitizeText),
  alertType: z.enum(['stale', 'high_potential', 'needs_followup', 'conversion_opportunity']),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  title: z.string().min(1).max(200).transform(sanitizeText),
  message: z.string().min(1).max(2000).transform(sanitizeText),
  createdBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
  expiresAt: z.string().datetime().optional(),
});
export const updateTrackingAlertSchema = z.object({
  isRead: z.boolean().optional(),
  isResolved: z.boolean().optional(),
  resolvedBy: z.string().email().optional().transform(val => val ? sanitizeText(val) : undefined),
});
// Types
export type Admin = typeof admins.$inferSelect;
export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type User = Admin; // For compatibility with auth blueprint

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokens.$inferInsert;
export type Idea = typeof ideas.$inferSelect;
export type InsertIdea = z.infer<typeof insertIdeaSchema>;
export type Vote = typeof votes.$inferSelect;
export type InsertVote = z.infer<typeof insertVoteSchema>;
export type OrganizationNetwork = typeof organizationNetworks.$inferSelect;
export type InsertOrganizationNetwork = z.infer<typeof insertOrganizationNetworkSchema>;
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type OrganizationRelation = typeof organizationRelations.$inferSelect;
export type InsertOrganizationRelation = z.infer<typeof insertOrganizationRelationSchema>;
export type BusinessAuditLog = typeof businessAuditLogs.$inferSelect;
export type InsertBusinessAuditLog = z.infer<typeof insertBusinessAuditLogSchema>;
export type Event = typeof events.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type EventSyndication = typeof eventSyndications.$inferSelect;
export type InsertEventSyndication = z.infer<typeof insertEventSyndicationSchema>;
export type SurveyForm = typeof surveyForms.$inferSelect;
export type SurveyQuestion = typeof surveyQuestions.$inferSelect;
export type SurveyResponse = typeof surveyResponses.$inferSelect;
export type SurveyFormSyndication = typeof surveyFormSyndications.$inferSelect;
export type SurveyFormResponseSummary = typeof surveyFormResponseSummaries.$inferSelect;
export type InsertSurveyForm = z.infer<typeof insertSurveyFormSchema>;
export type UpdateSurveyForm = z.infer<typeof updateSurveyFormSchema>;
export type SubmitSurveyResponse = z.infer<typeof submitSurveyResponseSchema>;
export type InsertSurveyFormSyndication = z.infer<typeof insertSurveyFormSyndicationSchema>;
export type UpdateSurveyFormSyndication = z.infer<typeof updateSurveyFormSyndicationSchema>;
export type IntegrationAccount = typeof integrationAccounts.$inferSelect;
export type InsertIntegrationAccount = z.infer<typeof insertIntegrationAccountSchema>;
export type UpdateIntegrationAccount = z.infer<typeof updateIntegrationAccountSchema>;
export type IntegrationSyncRun = typeof integrationSyncRuns.$inferSelect;
export type InsertIntegrationSyncRun = z.infer<typeof insertIntegrationSyncRunSchema>;
export type IntegrationWebhookEvent = typeof integrationWebhookEvents.$inferSelect;
export type InsertIntegrationWebhookEvent = z.infer<typeof insertIntegrationWebhookEventSchema>;
export type IntegrationOutboundWebhookDelivery = typeof integrationOutboundWebhookDeliveries.$inferSelect;
export type InsertIntegrationOutboundWebhookDelivery = z.infer<typeof insertIntegrationOutboundWebhookDeliverySchema>;
export type AutomationWorkflow = typeof automationWorkflows.$inferSelect;
export type AutomationWorkflowVersion = typeof automationWorkflowVersions.$inferSelect;
export type AutomationEvent = typeof automationEvents.$inferSelect;
export type AutomationRun = typeof automationRuns.$inferSelect;
export type AutomationStepRun = typeof automationStepRuns.$inferSelect;
export type AutomationDefinition = z.infer<typeof automationDefinitionSchema>;
export type AutomationStep = z.infer<typeof automationStepSchema>;
export type InsertAutomationWorkflow = z.infer<typeof insertAutomationWorkflowSchema>;
export type UpdateAutomationWorkflow = z.infer<typeof updateAutomationWorkflowSchema>;
export type InsertAutomationEvent = z.infer<typeof insertAutomationEventSchema>;
export type TrainingProgram = typeof trainingPrograms.$inferSelect;
export type TrainingSession = typeof trainingSessions.$inferSelect;
export type TrainingInterest = typeof trainingInterests.$inferSelect;
export type TrainingSyncRun = typeof trainingSyncRuns.$inferSelect;
export type InsertTrainingProgram = z.infer<typeof insertTrainingProgramSchema>;
export type UpdateTrainingProgram = z.infer<typeof updateTrainingProgramSchema>;
export type InsertTrainingSession = z.infer<typeof insertTrainingSessionSchema>;
export type UpdateTrainingSession = z.infer<typeof updateTrainingSessionSchema>;
export type SubmitTrainingInterest = z.infer<typeof submitTrainingInterestSchema>;
export type InsertTrainingInterest = z.infer<typeof insertTrainingInterestSchema>;
export type InsertTrainingSyncRun = z.infer<typeof insertTrainingSyncRunSchema>;
export type EventOperationPlan = typeof eventOperationPlans.$inferSelect;
export type EventWorkstream = typeof eventWorkstreams.$inferSelect;
export type EventSupplierCandidate = typeof eventSupplierCandidates.$inferSelect;
export type EventSupplierQuote = typeof eventSupplierQuotes.$inferSelect;
export type EventSupplierCommitment = typeof eventSupplierCommitments.$inferSelect;
export type EventObjective = typeof eventObjectives.$inferSelect;
export type UpsertEventOperationPlan = z.infer<typeof upsertEventOperationPlanSchema>;
export type InsertEventWorkstream = z.infer<typeof insertEventWorkstreamSchema>;
export type UpdateEventWorkstream = z.infer<typeof updateEventWorkstreamSchema>;
export type InsertEventSupplierCandidate = z.infer<typeof insertEventSupplierCandidateSchema>;
export type UpdateEventSupplierCandidate = z.infer<typeof updateEventSupplierCandidateSchema>;
export type InsertEventSupplierQuote = z.infer<typeof insertEventSupplierQuoteSchema>;
export type UpdateEventSupplierQuote = z.infer<typeof updateEventSupplierQuoteSchema>;
export type InsertEventSupplierCommitment = z.infer<typeof insertEventSupplierCommitmentSchema>;
export type UpdateEventSupplierCommitment = z.infer<typeof updateEventSupplierCommitmentSchema>;
export type InsertEventObjective = z.infer<typeof insertEventObjectiveSchema>;
export type UpdateEventObjective = z.infer<typeof updateEventObjectiveSchema>;
export type InsertEventBudgetLine = z.infer<typeof insertEventBudgetLineSchema>;
export type UpdateEventBudgetLine = z.infer<typeof updateEventBudgetLineSchema>;
export type LoanItem = typeof loanItems.$inferSelect;
export type InsertLoanItem = z.infer<typeof insertLoanItemSchema>;
export type Inscription = typeof inscriptions.$inferSelect;
export type InsertInscription = z.infer<typeof insertInscriptionSchema>;
export type Unsubscription = typeof unsubscriptions.$inferSelect;
export type InsertUnsubscription = z.infer<typeof insertUnsubscriptionSchema>;
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = typeof pushSubscriptions.$inferInsert;
export type Patron = typeof patrons.$inferSelect;
export type InsertPatron = z.infer<typeof insertPatronSchema>;
export type PatronDonation = typeof patronDonations.$inferSelect;
export type InsertPatronDonation = z.infer<typeof insertPatronDonationSchema>;
export type PatronUpdate = typeof patronUpdates.$inferSelect;
export type TrackingMetric = typeof trackingMetrics.$inferSelect;
export type InsertTrackingMetric = typeof trackingMetrics.$inferInsert;
export type TrackingAlert = typeof trackingAlerts.$inferSelect;
export type InsertTrackingAlert = typeof trackingAlerts.$inferInsert;
export type InsertPatronUpdate = z.infer<typeof insertPatronUpdateSchema>;
export type IdeaPatronProposal = typeof ideaPatronProposals.$inferSelect;
export type InsertIdeaPatronProposal = z.infer<typeof insertIdeaPatronProposalSchema>;
export type EventSponsorship = typeof eventSponsorships.$inferSelect;
export type InsertEventSponsorship = z.infer<typeof insertEventSponsorshipSchema>;
export type Member = typeof members.$inferSelect;
export type InsertMember = z.infer<typeof insertMemberSchema>;
export type MemberActivity = typeof memberActivities.$inferSelect;
export type InsertMemberActivity = z.infer<typeof insertMemberActivitySchema>;
export type MemberTag = typeof memberTags.$inferSelect;
export type InsertMemberTag = z.infer<typeof insertMemberTagSchema>;
export type MemberTagAssignment = typeof memberTagAssignments.$inferSelect;
export type InsertMemberTagAssignment = typeof memberTagAssignments.$inferInsert;
export type MemberGroup = typeof memberGroups.$inferSelect;
export type InsertMemberGroup = z.infer<typeof insertMemberGroupSchema>;
export type MemberGroupMembership = typeof memberGroupMemberships.$inferSelect;
export type InsertMemberGroupMembership = z.infer<typeof insertMemberGroupMembershipSchema>;
export type MemberTask = typeof memberTasks.$inferSelect;
export type InsertMemberTask = z.infer<typeof insertMemberTaskSchema>;
export type MemberRelation = typeof memberRelations.$inferSelect;
export type InsertMemberRelation = z.infer<typeof insertMemberRelationSchema>;
export type MemberContact = typeof memberContacts.$inferSelect;
export type InsertMemberContact = z.infer<typeof insertMemberContactSchema>;
// For compatibility with existing auth system
export const users = admins;
export const insertUserSchema = insertAdminSchema;
export type InsertUser = InsertAdmin;
// Additional validation schemas for API routes - using new status system
export const updateEventStatusSchema = z.object({
  status: z.enum([
    EVENT_STATUS.DRAFT,
    EVENT_STATUS.PUBLISHED,
    EVENT_STATUS.CANCELLED,
    EVENT_STATUS.POSTPONED,
    EVENT_STATUS.COMPLETED
  ]),
});
export const updateEventSchema = insertEventSchema.partial();
// Result pattern for ultra-robust error handling
export type Result<T, E = Error> = 
  | { success: true; data: T }
  | { success: false; error: E };
// Custom error types for better error handling
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
export class DuplicateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateError';
  }
}
export class DatabaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}
export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}
// Type guard for validating admin roles
function isValidAdminRole(role: unknown): role is AdminRole {
  const validRoles: readonly string[] = Object.values(ADMIN_ROLES);
  return typeof role === 'string' && validRoles.includes(role);
}
// Permission helper functions
export const hasPermission = (userRole: string, permission: string): boolean => {
  // Validate role is a valid AdminRole
  if (!isValidAdminRole(userRole)) {
    console.warn(`Invalid admin role: ${userRole}`);
    return false;
  }
  
  // Super admin a tous les droits
  if (userRole === ADMIN_ROLES.SUPER_ADMIN) return true;
  
  switch (permission) {
    case 'ideas.read':
      return ([ADMIN_ROLES.IDEAS_READER, ADMIN_ROLES.IDEAS_MANAGER] as readonly AdminRole[]).includes(userRole);
    case 'ideas.write':
    case 'ideas.delete':
    case 'ideas.manage':
      return userRole === ADMIN_ROLES.IDEAS_MANAGER;
    case 'events.read':
      return ([ADMIN_ROLES.EVENTS_READER, ADMIN_ROLES.EVENTS_MANAGER] as readonly AdminRole[]).includes(userRole);
    case 'events.write':
    case 'events.delete':
    case 'events.manage':
      return userRole === ADMIN_ROLES.EVENTS_MANAGER;
    case 'event_ops.view':
      return ([ADMIN_ROLES.EVENTS_READER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'event_ops.write':
    case 'event_ops.manage':
    case 'event_ops.export':
      return userRole === ADMIN_ROLES.EVENTS_MANAGER;
    case 'forms.view':
    case 'forms.read':
      return ([ADMIN_ROLES.IDEAS_READER, ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_READER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'forms.write':
    case 'forms.delete':
    case 'forms.export':
    case 'forms.manage':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'integrations.view':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'integrations.write':
    case 'integrations.manage':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'automations.view':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'automations.write':
    case 'automations.manage':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'trainings.view':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'trainings.write':
    case 'trainings.manage':
    case 'trainings.export':
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as AdminRole[]).includes(userRole);
    case 'admin.view':
      // Tous les admins peuvent voir les membres
      return true;
    case 'admin.edit':
      // Les gestionnaires et super admins peuvent éditer les données (inscriptions, votes, etc.)
      // Note: SUPER_ADMIN already returns true above
      return ([ADMIN_ROLES.IDEAS_MANAGER, ADMIN_ROLES.EVENTS_MANAGER] as readonly AdminRole[]).includes(userRole);
    case 'admin.manage':
      // Only SUPER_ADMIN can manage admins (already returns true above)
      return false;
    default:
      return false;
  }
};
export const getRoleDisplayName = (role: string): string => {
  switch (role) {
    case ADMIN_ROLES.SUPER_ADMIN:
      return "Super Administrateur";
    case ADMIN_ROLES.IDEAS_READER:
      return "Consultation des idées";
    case ADMIN_ROLES.IDEAS_MANAGER:
      return "Gestion des idées";
    case ADMIN_ROLES.EVENTS_READER:
      return "Consultation des événements";
    case ADMIN_ROLES.EVENTS_MANAGER:
      return "Gestion des événements";
    default:
      return "Rôle inconnu";
  }
};
