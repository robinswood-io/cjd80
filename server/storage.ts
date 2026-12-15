// @rbw-module komuno:server/storage
// @rbw-role Façade DatabaseStorage implémentant IStorage via dépôts partitionnés.
// @rbw-bounds Préserve IStorage, DatabaseStorage, storage et toutes les méthodes prototype.
// @rbw-memory project:komuno
import type session from "express-session";
import expressSession from "express-session";
import connectPg from "connect-pg-simple";
import { Pool as PgPool } from "pg";
import { pool } from "./db";
import { logger } from "./lib/logger";
import type { IStorage, PublicEventSponsorship } from "./storage/storage.interface";
export type { IStorage, PublicEventSponsorship };
import {
  type DevelopmentRequest, type InsertDevelopmentRequest, type InsertEmailConfig, type InsertEvent, type InsertEventSponsorship,
  type InsertIdea, type InsertIdeaPatronProposal, type InsertInscription, type InsertLoanItem, type InsertMember,
  type InsertMemberActivity, type InsertMemberContact, type InsertMemberRelation, type InsertMemberSubscription, type InsertMemberTag,
  type InsertMemberTagAssignment, type InsertMemberTask, type InsertPatron, type InsertPatronDonation, type InsertPatronUpdate,
  type InsertUnsubscription, type InsertUser, type InsertVote, insertFinancialBudgetSchema, insertFinancialCategorySchema,
  insertFinancialExpenseSchema, insertFinancialForecastSchema, insertFinancialRevenueSchema, insertMemberSubscriptionSchema, updateEventSponsorshipSchema,
  updateFinancialBudgetSchema, updateFinancialCategorySchema, updateFinancialExpenseSchema, updateFinancialForecastSchema, updateFinancialRevenueSchema,
  updateIdeaPatronProposalSchema, updateMemberSchema, updateMemberSubscriptionSchema, updatePatronSchema,
} from "../shared/schema";
import type { z } from "zod";
import * as repo01 from "./storage/repo-01";
import * as repo02 from "./storage/repo-02";
import * as repo03 from "./storage/repo-03";
import * as repo04 from "./storage/repo-04";
import * as repo05 from "./storage/repo-05";
import * as repo06 from "./storage/repo-06";
import * as repo07 from "./storage/repo-07";
import * as repo08 from "./storage/repo-08";
import * as repo09 from "./storage/repo-09";
import * as repo10 from "./storage/repo-10";
import * as repo11 from "./storage/repo-11";
import * as repo12 from "./storage/repo-12";
import * as repo13 from "./storage/repo-13";
import * as repo14 from "./storage/repo-14";
import * as repo15 from "./storage/repo-15";
import * as repo16 from "./storage/repo-16";

const PostgresSessionStore = connectPg(expressSession);

export class DatabaseStorage implements IStorage {
  public sessionStore: session.Store;

  constructor() {
    const dbProvider = process.env['DATABASE_URL']?.includes('neon.tech') ? 'neon' : 'standard';
    if (dbProvider === 'neon') {
      throw new Error('PostgresSessionStore ne supporte pas Neon. Utilisez un autre store de sessions.');
    }
    this.sessionStore = new PostgresSessionStore({
      ...(pool instanceof PgPool
        ? { pool }
        : { conString: process.env['DATABASE_URL'] ?? 'postgresql://localhost:5432/test_db' }),
      createTableIfMissing: true,
      tableName: 'user_sessions',
      pruneSessionInterval: 3600,
      errorLog: (error: unknown) => { logger.error('Session store error', { error }); },
      schemaName: 'public',
      ttl: 24 * 60 * 60,
    });
  }
  getUser(email: string) { return repo01.getUser(email); }
  getUserByEmail(email: string) { return repo01.getUserByEmail(this, email); }
  createUser(insertUser: InsertUser) { return repo01.createUser(this, insertUser); }
  getAllAdmins() { return repo01.getAllAdmins(); }
  getPendingAdmins() { return repo01.getPendingAdmins(); }
  approveAdmin(email: string, role: string) { return repo01.approveAdmin(email, role); }
  updateAdminRole(email: string, role: string) { return repo01.updateAdminRole(email, role); }
  updateAdminStatus(email: string, isActive: boolean) { return repo01.updateAdminStatus(email, isActive); }
  updateAdminInfo(email: string, info: { firstName: string; lastName: string; notificationEmail?: string | null }) { return repo01.updateAdminInfo(email, info); }
  updateAdminPassword(email: string, hashedPassword: string) { return repo01.updateAdminPassword(email, hashedPassword); }
  deleteAdmin(email: string) { return repo01.deleteAdmin(email); }
  getIdeas(options?: { page?: number; limit?: number }) { return repo01.getIdeas(options); }
  getIdea(id: string) { return repo01.getIdea(id); }
  isDuplicateIdea(title: string) { return repo01.isDuplicateIdea(title); }
  createIdea(idea: InsertIdea) { return repo01.createIdea(this, idea); }
  deleteIdea(id: string) { return repo01.deleteIdea(this, id); }
  getVotesByIdea(ideaId: string) { return repo01.getVotesByIdea(ideaId); }
  hasUserVoted(ideaId: string, email: string) { return repo01.hasUserVoted(ideaId, email); }
  getEvents(options?: { page?: number; limit?: number }) { return repo01.getEvents(options); }
  getEvent(id: string) { return repo02.getEvent(id); }
  isDuplicateEvent(title: string, date: Date) { return repo02.isDuplicateEvent(title, date); }
  createEvent(event: InsertEvent) { return repo02.createEvent(this, event); }
  createEventWithInscriptions(event: InsertEvent, initialInscriptions: Omit<InsertInscription, 'eventId'>[]) { return repo02.createEventWithInscriptions(this, event, initialInscriptions); }
  updateEvent(id: string, eventData: Partial<InsertEvent>) { return repo02.updateEvent(this, id, eventData); }
  deleteEvent(id: string) { return repo02.deleteEvent(this, id); }
  getEventInscriptions(eventId: string) { return repo02.getEventInscriptions(eventId); }
  getIdeaVotes(ideaId: string) { return repo02.getIdeaVotes(ideaId); }
  createInscription(inscription: InsertInscription) { return repo02.createInscription(this, inscription); }
  hasUserRegistered(eventId: string, email: string) { return repo02.hasUserRegistered(eventId, email); }
  unsubscribeFromEvent(eventId: string, name: string, email: string) { return repo02.unsubscribeFromEvent(eventId, name, email); }
  deleteInscription(inscriptionId: string) { return repo02.deleteInscription(inscriptionId); }
  getEventUnsubscriptions(eventId: string) { return repo02.getEventUnsubscriptions(eventId); }
  createUnsubscription(unsubscription: InsertUnsubscription) { return repo02.createUnsubscription(this, unsubscription); }
  deleteUnsubscription(id: string) { return repo03.deleteUnsubscription(id); }
  updateUnsubscription(id: string, data: Partial<InsertUnsubscription>) { return repo03.updateUnsubscription(id, data); }
  createVote(vote: InsertVote) { return repo03.createVote(this, vote); }
  deleteVote(voteId: string) { return repo03.deleteVote(voteId); }
  getAllIdeas(options?: { page?: number; limit?: number; status?: string; featured?: string }) { return repo03.getAllIdeas(options); }
  getAllEvents(options?: { page?: number; limit?: number }) { return repo03.getAllEvents(options); }
  updateIdeaStatus(id: string, status: string) { return repo03.updateIdeaStatus(this, id, status); }
  updateIdea(id: string, ideaData: { title?: string; description?: string | null; proposedBy?: string; proposedByEmail?: string; createdAt?: string }) { return repo03.updateIdea(this, id, ideaData); }
  toggleIdeaFeatured(id: string) { return repo03.toggleIdeaFeatured(this, id); }
  transformIdeaToEvent(ideaId: string) { return repo04.transformIdeaToEvent(this, ideaId); }
  updateEventStatus(id: string, status: string) { return repo04.updateEventStatus(this, id, status); }
  getDevelopmentRequests(filters?: { type?: 'bug' | 'feature'; status?: 'open' | 'in_progress' | 'closed' | 'cancelled' }) { return repo04.getDevelopmentRequests(filters); }
  createDevelopmentRequest(request: InsertDevelopmentRequest) { return repo04.createDevelopmentRequest(request); }
  updateDevelopmentRequest(id: string, data: Partial<DevelopmentRequest>) { return repo04.updateDevelopmentRequest(id, data); }
  updateDevelopmentRequestStatus(id: string, status: string, adminComment: string | undefined, updatedBy: string) { return repo04.updateDevelopmentRequestStatus(id, status, adminComment, updatedBy); }
  deleteDevelopmentRequest(id: string) { return repo04.deleteDevelopmentRequest(id); }
  syncDevelopmentRequestWithGithub(id: string, githubData: { issueNumber: number; issueUrl: string; status: string }) { return repo04.syncDevelopmentRequestWithGithub(id, githubData); }
  createPatron(patron: InsertPatron) { return repo04.createPatron(patron); }
  proposePatron(data: InsertPatron) { return repo04.proposePatron(data); }
  getPatrons(options?: { page?: number; limit?: number; status?: string; search?: string; projection?: 'list' | 'directory'; }) { return repo05.getPatrons(options); }
  getPatronById(id: string) { return repo05.getPatronById(id); }
  getPatronByEmail(email: string) { return repo05.getPatronByEmail(email); }
  updatePatron(id: string, data: z.infer<typeof updatePatronSchema>) { return repo05.updatePatron(this, id, data); }
  deletePatron(id: string) { return repo05.deletePatron(this, id); }
  createPatronDonation(donation: InsertPatronDonation) { return repo05.createPatronDonation(donation); }
  getPatronDonations(patronId: string) { return repo05.getPatronDonations(patronId); }
  getAllDonations() { return repo05.getAllDonations(); }
  updatePatronDonation(id: string, data: Partial<InsertPatronDonation>) { return repo05.updatePatronDonation(id, data); }
  deletePatronDonation(id: string) { return repo05.deletePatronDonation(id); }
  createPatronUpdate(update: InsertPatronUpdate) { return repo05.createPatronUpdate(update); }
  getPatronUpdates(patronId: string) { return repo05.getPatronUpdates(patronId); }
  updatePatronUpdate(id: string, data: Partial<InsertPatronUpdate>) { return repo05.updatePatronUpdate(id, data); }
  deletePatronUpdate(id: string) { return repo05.deletePatronUpdate(id); }
  createIdeaPatronProposal(proposal: InsertIdeaPatronProposal) { return repo05.createIdeaPatronProposal(proposal); }
  getIdeaPatronProposals(ideaId: string) { return repo05.getIdeaPatronProposals(ideaId); }
  getPatronProposals(patronId: string) { return repo06.getPatronProposals(patronId); }
  updateIdeaPatronProposal(id: string, data: z.infer<typeof updateIdeaPatronProposalSchema>) { return repo06.updateIdeaPatronProposal(id, data); }
  deleteIdeaPatronProposal(id: string) { return repo06.deleteIdeaPatronProposal(id); }
  createEventSponsorship(sponsorship: InsertEventSponsorship) { return repo06.createEventSponsorship(sponsorship); }
  getEventSponsorships(eventId: string) { return repo06.getEventSponsorships(eventId); }
  getPublicEventSponsorships(eventId: string) { return repo06.getPublicEventSponsorships(eventId); }
  getPatronSponsorships(patronId: string) { return repo06.getPatronSponsorships(patronId); }
  getAllSponsorships() { return repo06.getAllSponsorships(); }
  updateEventSponsorship(id: string, data: z.infer<typeof updateEventSponsorshipSchema>) { return repo06.updateEventSponsorship(id, data); }
  deleteEventSponsorship(id: string) { return repo06.deleteEventSponsorship(id); }
  getSponsorshipStats() { return repo06.getSponsorshipStats(); }
  createOrUpdateMember(memberData: Partial<InsertMember> & { email: string; createdBy?: string; assignedTo?: string }) { return repo06.createOrUpdateMember(memberData); }
  proposeMember(memberData: Partial<InsertMember> & { email: string; firstName: string; lastName: string; proposedBy: string }) { return repo07.proposeMember(memberData); }
  getMembers(options?: { page?: number; limit?: number; status?: string; search?: string; score?: 'high' | 'medium' | 'low'; activity?: 'recent' | 'inactive'; prospectionStatus?: string; onlyProspects?: boolean; excludeProspects?: boolean; city?: string; department?: string; assignedTo?: string; cursor?: string; projection?: 'list' | 'directory' | 'kanban' | 'export'; }) { return repo07.getMembers(options); }
  getMemberStats() { return repo07.getMemberStats(); }
  anonymizeMember(email: string) { return repo07.anonymizeMember(email); }
  getMemberByEmail(email: string) { return repo07.getMemberByEmail(email); }
  getMemberByCjdRole(cjdRole: string) { return repo07.getMemberByCjdRole(cjdRole); }
  getMemberDetails(email: string) { return repo07.getMemberDetails(this, email); }
  updateMember(email: string, data: z.infer<typeof updateMemberSchema>) { return repo07.updateMember(email, data); }
  deleteMember(email: string) { return repo07.deleteMember(email); }
  trackMemberActivity(activity: InsertMemberActivity) { return repo07.trackMemberActivity(activity); }
  getMemberActivities(memberEmail: string) { return repo07.getMemberActivities(memberEmail); }
  getAllActivities() { return repo07.getAllActivities(); }
  getSubscriptionsByMember(memberEmail: string) { return repo07.getSubscriptionsByMember(memberEmail); }
  createSubscription(subscription: InsertMemberSubscription) { return repo07.createSubscription(subscription); }
  getAllTags() { return repo07.getAllTags(); }
  createTag(tag: InsertMemberTag) { return repo08.createTag(tag); }
  updateTag(tagId: string, data: Partial<InsertMemberTag>) { return repo08.updateTag(tagId, data); }
  deleteTag(tagId: string) { return repo08.deleteTag(tagId); }
  getTagsByMember(memberEmail: string) { return repo08.getTagsByMember(memberEmail); }
  assignTagToMember(assignment: InsertMemberTagAssignment) { return repo08.assignTagToMember(assignment); }
  removeTagFromMember(memberEmail: string, tagId: string) { return repo08.removeTagFromMember(memberEmail, tagId); }
  getTasksByMember(memberEmail: string) { return repo08.getTasksByMember(memberEmail); }
  createTask(task: InsertMemberTask) { return repo08.createTask(task); }
  updateTask(taskId: string, data: Partial<InsertMemberTask> & { completedAt?: string | null }) { return repo08.updateTask(taskId, data); }
  deleteTask(taskId: string) { return repo08.deleteTask(taskId); }
  getAllTasks(options?: { status?: string; assignedTo?: string }) { return repo08.getAllTasks(options); }
  getRelationsByMember(memberEmail: string) { return repo08.getRelationsByMember(memberEmail); }
  getAllRelations() { return repo08.getAllRelations(); }
  createRelation(relation: InsertMemberRelation) { return repo08.createRelation(relation); }
  deleteRelation(relationId: string) { return repo08.deleteRelation(relationId); }
  getMemberContacts(memberEmail: string) { return repo08.getMemberContacts(memberEmail); }
  createMemberContact(contact: InsertMemberContact) { return repo08.createMemberContact(contact); }
  updateMemberContact(id: string, data: Partial<InsertMemberContact>) { return repo08.updateMemberContact(id, data); }
  deleteMemberContact(id: string) { return repo08.deleteMemberContact(id); }
  getMemberOwnershipHistory(memberEmail: string) { return repo08.getMemberOwnershipHistory(memberEmail); }
  createOwnershipHistoryEntry(entry: { memberEmail: string; action: string; adminEmail: string; fromEmail?: string; toEmail: string; note?: string }) { return repo08.createOwnershipHistoryEntry(entry); }
  assignMember(memberEmail: string, toEmail: string, adminEmail: string, note?: string) { return repo08.assignMember(memberEmail, toEmail, adminEmail, note); }
  getBrandingConfig() { return repo08.getBrandingConfig(); }
  updateBrandingConfig(configStr: string, updatedBy: string) { return repo09.updateBrandingConfig(configStr, updatedBy); }
  deleteBrandingConfig() { return repo09.deleteBrandingConfig(); }
  getFeatureConfig() { return repo09.getFeatureConfig(); }
  getFeatureConfigByKey(featureKey: string) { return repo09.getFeatureConfigByKey(featureKey); }
  isFeatureEnabled(featureKey: string) { return repo09.isFeatureEnabled(this, featureKey); }
  updateFeatureConfig(featureKey: string, enabled: boolean, updatedBy: string) { return repo09.updateFeatureConfig(featureKey, enabled, updatedBy); }
  getLoanItems(options?: { page?: number; limit?: number; search?: string; status?: string }) { return repo09.getLoanItems(options); }
  getLoanItem(id: string) { return repo09.getLoanItem(id); }
  createLoanItem(item: InsertLoanItem) { return repo09.createLoanItem(item); }
  updateLoanItem(id: string, itemData: { title?: string; description?: string | null; lenderName?: string; photoUrl?: string | null }) { return repo09.updateLoanItem(this, id, itemData); }
  updateLoanItemStatus(id: string, status: string, updatedBy?: string) { return repo09.updateLoanItemStatus(this, id, status, updatedBy); }
  deleteLoanItem(id: string) { return repo09.deleteLoanItem(this, id); }
  getAllLoanItems(options?: { page?: number; limit?: number; search?: string }) { return repo10.getAllLoanItems(options); }
  getEmailConfig() { return repo10.getEmailConfig(); }
  updateEmailConfig(config: InsertEmailConfig, updatedBy: string) { return repo10.updateEmailConfig(config, updatedBy); }
  createTrackingMetric(metric: { entityType: 'member' | 'patron'; entityId: string; entityEmail: string; metricType: 'status_change' | 'engagement' | 'contact' | 'conversion' | 'activity'; metricValue?: number; metricData?: string; description?: string; recordedBy?: string }) { return repo10.createTrackingMetric(metric); }
  getTrackingMetrics(options?: { entityType?: 'member' | 'patron'; entityId?: string; entityEmail?: string; metricType?: string; startDate?: Date; endDate?: Date; limit?: number }) { return repo10.getTrackingMetrics(options); }
  getTrackingDashboard() { return repo10.getTrackingDashboard(); }
  createTrackingAlert(alert: { entityType: 'member' | 'patron'; entityId: string; entityEmail: string; alertType: 'stale' | 'high_potential' | 'needs_followup' | 'conversion_opportunity'; severity?: 'low' | 'medium' | 'high' | 'critical'; title: string; message: string; createdBy?: string; expiresAt?: Date }) { return repo10.createTrackingAlert(alert); }
  getTrackingAlerts(options?: { entityType?: 'member' | 'patron'; entityId?: string; isRead?: boolean; isResolved?: boolean; severity?: string; limit?: number }) { return repo10.getTrackingAlerts(options); }
  updateTrackingAlert(alertId: string, data: { isRead?: boolean; isResolved?: boolean; resolvedBy?: string }) { return repo10.updateTrackingAlert(alertId, data); }
  generateTrackingAlerts() { return repo11.generateTrackingAlerts(); }
  getStats() { return repo11.getStats(); }
  getFinancialKPIs() { return repo11.getFinancialKPIs(); }
  getEngagementKPIs() { return repo11.getEngagementKPIs(); }
  getAdminStats() { return repo12.getAdminStats(); }
  createBudget(budget: z.infer<typeof insertFinancialBudgetSchema>) { return repo12.createBudget(budget); }
  getBudgets(options?: { period?: string; year?: number; category?: string }) { return repo12.getBudgets(options); }
  getBudgetById(id: string) { return repo12.getBudgetById(id); }
  updateBudget(id: string, data: z.infer<typeof updateFinancialBudgetSchema>) { return repo12.updateBudget(id, data); }
  deleteBudget(id: string) { return repo12.deleteBudget(id); }
  getBudgetStats(period?: string, year?: number) { return repo12.getBudgetStats(period, year); }
  createExpense(expense: z.infer<typeof insertFinancialExpenseSchema>) { return repo12.createExpense(expense); }
  getExpenses(options?: { period?: string; year?: number; category?: string; budgetId?: string; startDate?: string; endDate?: string }) { return repo12.getExpenses(options); }
  getExpenseById(id: string) { return repo12.getExpenseById(id); }
  updateExpense(id: string, data: z.infer<typeof updateFinancialExpenseSchema>) { return repo12.updateExpense(id, data); }
  deleteExpense(id: string) { return repo12.deleteExpense(id); }
  getExpenseStats(period?: string, year?: number) { return repo12.getExpenseStats(period, year); }
  getFinancialCategories(type?: string) { return repo12.getFinancialCategories(type); }
  createCategory(category: z.infer<typeof insertFinancialCategorySchema>) { return repo13.createCategory(category); }
  updateCategory(id: string, data: z.infer<typeof updateFinancialCategorySchema>) { return repo13.updateCategory(id, data); }
  createForecast(forecast: z.infer<typeof insertFinancialForecastSchema>) { return repo13.createForecast(forecast); }
  getForecasts(options?: { period?: string; year?: number; category?: string }) { return repo13.getForecasts(options); }
  updateForecast(id: string, data: z.infer<typeof updateFinancialForecastSchema>) { return repo13.updateForecast(id, data); }
  generateForecasts(period: string, year: number) { return repo13.generateForecasts(period, year); }
  getSubscriptions(options?: { year?: number; status?: string; memberEmail?: string }) { return repo13.getSubscriptions(options); }
  getSubscriptionById(id: string) { return repo13.getSubscriptionById(id); }
  createSubscriptionRecord(subscription: z.infer<typeof insertMemberSubscriptionSchema>) { return repo13.createSubscriptionRecord(subscription); }
  updateSubscription(id: string, data: z.infer<typeof updateMemberSubscriptionSchema>) { return repo13.updateSubscription(id, data); }
  deleteSubscription(id: string) { return repo13.deleteSubscription(id); }
  getSubscriptionStats(year?: number) { return repo13.getSubscriptionStats(year); }
  getSubscriptionTypes(includeInactive: boolean) { return repo13.getSubscriptionTypes(includeInactive); }
  getSubscriptionTypeById(id: string) { return repo13.getSubscriptionTypeById(id); }
  createSubscriptionType(data: unknown) { return repo13.createSubscriptionType(data); }
  updateSubscriptionType(id: string, data: unknown) { return repo14.updateSubscriptionType(id, data); }
  deleteSubscriptionType(id: string) { return repo14.deleteSubscriptionType(id); }
  getMembersBySubscriptionType(typeId: string) { return repo14.getMembersBySubscriptionType(typeId); }
  assignSubscriptionToMember(data: unknown) { return repo14.assignSubscriptionToMember(this, data); }
  revokeSubscription(id: string) { return repo14.revokeSubscription(id); }
  renewSubscription(data: unknown) { return repo14.renewSubscription(data); }
  getRevenues(options?: { year?: number; type?: string; categoryId?: string }) { return repo14.getRevenues(options); }
  getRevenueById(id: string) { return repo14.getRevenueById(id); }
  createRevenue(revenue: z.infer<typeof insertFinancialRevenueSchema>) { return repo14.createRevenue(revenue); }
  updateRevenue(id: string, data: z.infer<typeof updateFinancialRevenueSchema>) { return repo14.updateRevenue(id, data); }
  deleteRevenue(id: string) { return repo14.deleteRevenue(id); }
  getRevenueStats(year?: number) { return repo14.getRevenueStats(year); }
  getDashboardOverview(year?: number) { return repo14.getDashboardOverview(this, year); }
  getFinancialKPIsExtended(period?: string, year?: number) { return repo15.getFinancialKPIsExtended(period, year); }
  getFinancialComparison(period1: { period: string; year: number }, period2: { period: string; year: number }) { return repo15.getFinancialComparison(period1, period2); }
  getFinancialReport(type: 'monthly' | 'quarterly' | 'yearly', period: number, year: number) { return repo16.getFinancialReport(type, period, year); }
}

export const storage = new DatabaseStorage();
