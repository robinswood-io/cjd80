// @rbw-module komuno:server/storage/storage.interface
// @rbw-role Interface IStorage et types de façade de persistance Komuno.
// @rbw-bounds Découpé depuis server/storage.ts ; <= 500 lignes.
// @rbw-memory project:komuno
import type session from "express-session";
import {
  type Admin, type BrandingConfig, type DevelopmentRequest, type EmailConfig, type Event,
  type EventSponsorship, type FeatureConfig, type FinancialBudget, type FinancialCategory, type FinancialExpense,
  type FinancialForecast, type FinancialRevenue, type Idea, type IdeaPatronProposal, type Inscription,
  type InsertDevelopmentRequest, type InsertEmailConfig, type InsertEvent, type InsertEventSponsorship, type InsertIdea,
  type InsertIdeaPatronProposal, type InsertInscription, type InsertLoanItem, type InsertMember, type InsertMemberActivity,
  type InsertMemberContact, type InsertMemberRelation, type InsertMemberSubscription, type InsertMemberTag, type InsertMemberTagAssignment,
  type InsertMemberTask, type InsertPatron, type InsertPatronDonation, type InsertPatronUpdate, type InsertUnsubscription,
  type InsertUser, type InsertVote, type LoanItem, type Member, type MemberActivity,
  type MemberContact, type MemberOwnershipHistory, type MemberRelation, type MemberSubscription, type MemberTag,
  type MemberTagAssignment, type MemberTask, type Patron, type PatronDonation, type PatronUpdate,
  type Result, type Unsubscription, type User, type Vote, insertFinancialBudgetSchema, insertFinancialCategorySchema, insertFinancialExpenseSchema,
  insertFinancialForecastSchema, insertFinancialRevenueSchema, insertMemberSubscriptionSchema, subscriptionTypeSchema, updateEventSponsorshipSchema, updateFinancialBudgetSchema, updateFinancialCategorySchema, updateFinancialExpenseSchema,
  updateFinancialForecastSchema, updateFinancialRevenueSchema, updateIdeaPatronProposalSchema, updateMemberSchema, updateMemberSubscriptionSchema,
  updatePatronSchema,
} from "../../shared/schema";
import type { z } from "zod";

export type PublicEventSponsorship = EventSponsorship & {
  patronFirstName: string;
  patronLastName: string;
  patronCompany: string | null;
};

export interface IStorage {
  sessionStore: session.Store;
  
  // Admin users - Ultra-robust with Result pattern
  getUser(email: string): Promise<Result<User | null>>;
  getUserByEmail(email: string): Promise<Result<User | null>>;
  createUser(user: InsertUser): Promise<Result<User>>;
  
  // Admin management - Pour la gestion des administrateurs par les super-admins
  getAllAdmins(): Promise<Result<Admin[]>>;
  getPendingAdmins(): Promise<Result<Admin[]>>;
  approveAdmin(email: string, role: string): Promise<Result<Admin>>;
  updateAdminRole(email: string, role: string): Promise<Result<Admin>>;
  updateAdminStatus(email: string, isActive: boolean): Promise<Result<Admin>>;
  updateAdminPassword(email: string, hashedPassword: string): Promise<Result<void>>;
  updateAdminInfo(email: string, info: { firstName?: string; lastName?: string; notificationEmail?: string | null }): Promise<Result<Admin>>;
  deleteAdmin(email: string): Promise<Result<void>>;
  
  // Ideas - Ultra-robust with business validation
  getIdeas(options?: { page?: number; limit?: number }): Promise<Result<{
    data: (Idea & { voteCount: number })[];
    total: number;
    page: number;
    limit: number;
  }>>;
  getIdea(id: string): Promise<Result<Idea | null>>;
  createIdea(idea: InsertIdea): Promise<Result<Idea>>;
  deleteIdea(id: string): Promise<Result<void>>;
  updateIdeaStatus(id: string, status: string): Promise<Result<void>>;
  updateIdea(id: string, ideaData: { title?: string; description?: string | null; proposedBy?: string; proposedByEmail?: string }): Promise<Result<Idea>>;
  transformIdeaToEvent(ideaId: string): Promise<Result<Event>>;
  toggleIdeaFeatured(id: string): Promise<Result<boolean>>;
  isDuplicateIdea(title: string): Promise<boolean>;
  getAllIdeas(options?: { page?: number; limit?: number; status?: string; featured?: string }): Promise<Result<{
    data: (Idea & { voteCount: number })[];
    total: number;
    page: number;
    limit: number;
  }>>;

  // Votes - Ultra-robust with duplicate protection
  getVotesByIdea(ideaId: string): Promise<Result<Vote[]>>;
  getIdeaVotes(ideaId: string): Promise<Result<Vote[]>>;
  createVote(vote: InsertVote): Promise<Result<Vote>>;
  deleteVote(voteId: string): Promise<Result<void>>;
  hasUserVoted(ideaId: string, email: string): Promise<boolean>;
  
  // Events - Ultra-robust with validation
  getEvents(options?: { page?: number; limit?: number }): Promise<Result<{
    data: (Event & { inscriptionCount: number })[];
    total: number;
    page: number;
    limit: number;
  }>>;
  getEvent(id: string): Promise<Result<Event | null>>;
  createEvent(event: InsertEvent): Promise<Result<Event>>;
  createEventWithInscriptions(event: InsertEvent, initialInscriptions: Omit<InsertInscription, 'eventId'>[]): Promise<Result<{ event: Event; inscriptions: Inscription[] }>>;
  updateEvent(id: string, event: Partial<InsertEvent>): Promise<Result<Event>>;
  deleteEvent(id: string): Promise<Result<void>>;
  updateEventStatus(id: string, status: string): Promise<Result<void>>;
  isDuplicateEvent(title: string, date: Date): Promise<boolean>;
  getAllEvents(options?: { page?: number; limit?: number }): Promise<Result<{
    data: (Event & { inscriptionCount: number; unsubscriptionCount: number })[];
    total: number;
    page: number;
    limit: number;
  }>>;
  
  // Inscriptions - Ultra-robust with duplicate protection
  getEventInscriptions(eventId: string): Promise<Result<Inscription[]>>;
  createInscription(inscription: InsertInscription): Promise<Result<Inscription>>;
  deleteInscription(inscriptionId: string): Promise<Result<void>>;
  unsubscribeFromEvent(eventId: string, name: string, email: string): Promise<Result<void>>;
  hasUserRegistered(eventId: string, email: string): Promise<boolean>;
  
  // Unsubscriptions - For declaring absence
  getEventUnsubscriptions(eventId: string): Promise<Result<Unsubscription[]>>;
  createUnsubscription(unsubscription: InsertUnsubscription): Promise<Result<Unsubscription>>;
  deleteUnsubscription(id: string): Promise<Result<void>>;
  updateUnsubscription(id: string, data: Partial<InsertUnsubscription>): Promise<Result<Unsubscription>>;
  
  // Admin stats
  getStats(): Promise<Result<{
    totalIdeas: number;
    totalVotes: number;
    upcomingEvents: number;
    totalInscriptions: number;
  }>>;
  
  getAdminStats(): Promise<Result<{
    members: { total: number; active: number; proposed: number; recentActivity: number };
    patrons: { total: number; active: number; proposed: number };
    ideas: { total: number; pending: number; approved: number };
    events: { total: number; upcoming: number };
  }>>;
  getFinancialKPIs(): Promise<Result<{
    subscriptions: {
      totalRevenue: number;
      activeSubscriptions: number;
      totalSubscriptions: number;
      averageAmount: number;
      monthlyRevenue: number;
    };
    sponsorships: {
      totalRevenue: number;
      activeSponsorships: number;
      totalSponsorships: number;
      averageAmount: number;
      byLevel: { level: string; count: number; totalAmount: number }[];
    };
    totalRevenue: number;
  }>>;
  getEngagementKPIs(): Promise<Result<{
    members: {
      total: number;
      active: number;
      averageScore: number;
      conversionRate: number;
      retentionRate: number;
      churnRate: number;
    };
    patrons: {
      total: number;
      active: number;
      conversionRate: number;
    };
    activities: {
      total: number;
      averagePerMember: number;
      byType: { type: string; count: number }[];
    };
  }>>;

  // Development requests
  getDevelopmentRequests(filters?: { type?: 'bug' | 'feature'; status?: 'open' | 'in_progress' | 'closed' | 'cancelled' }): Promise<Result<DevelopmentRequest[]>>;
  createDevelopmentRequest(request: InsertDevelopmentRequest): Promise<Result<DevelopmentRequest>>;
  updateDevelopmentRequest(id: string, data: Partial<DevelopmentRequest>): Promise<Result<DevelopmentRequest>>;
  updateDevelopmentRequestStatus(id: string, status: string, adminComment: string | undefined, updatedBy: string): Promise<Result<DevelopmentRequest>>;
  deleteDevelopmentRequest(id: string): Promise<Result<void>>;
  syncDevelopmentRequestWithGithub(id: string, githubData: { issueNumber: number; issueUrl: string; status: string }): Promise<Result<DevelopmentRequest>>;
  
  // Gestion des mécènes
  createPatron(patron: InsertPatron): Promise<Result<Patron>>;
  proposePatron(data: InsertPatron): Promise<Result<Patron>>;
  getPatrons(options?: { 
    page?: number; 
    limit?: number;
    status?: string;
    search?: string;
    projection?: 'list' | 'directory';
  }): Promise<Result<{
    data: Partial<Patron>[];
    total: number;
    page: number;
    limit: number;
  }>>;
  getPatronById(id: string): Promise<Result<Patron | null>>;
  getPatronByEmail(email: string): Promise<Result<Patron | null>>;
  updatePatron(id: string, data: z.infer<typeof updatePatronSchema>): Promise<Result<Patron>>;
  deletePatron(id: string): Promise<Result<void>>;
  
  // Gestion des dons
  createPatronDonation(donation: InsertPatronDonation): Promise<Result<PatronDonation>>;
  getPatronDonations(patronId: string): Promise<Result<PatronDonation[]>>;
  getAllDonations(): Promise<Result<PatronDonation[]>>;
  updatePatronDonation(id: string, data: Partial<InsertPatronDonation>): Promise<Result<PatronDonation>>;
  deletePatronDonation(id: string): Promise<Result<void>>;
  
  // Gestion des actualités mécènes
  createPatronUpdate(update: InsertPatronUpdate): Promise<Result<PatronUpdate>>;
  getPatronUpdates(patronId: string): Promise<Result<PatronUpdate[]>>;
  updatePatronUpdate(id: string, data: Partial<InsertPatronUpdate>): Promise<Result<PatronUpdate>>;
  deletePatronUpdate(id: string): Promise<Result<void>>;
  
  // Gestion des propositions mécène-idée
  createIdeaPatronProposal(proposal: InsertIdeaPatronProposal): Promise<Result<IdeaPatronProposal>>;
  getIdeaPatronProposals(ideaId: string): Promise<Result<IdeaPatronProposal[]>>;
  getPatronProposals(patronId: string): Promise<Result<IdeaPatronProposal[]>>;
  updateIdeaPatronProposal(id: string, data: z.infer<typeof updateIdeaPatronProposalSchema>): Promise<Result<IdeaPatronProposal>>;
  deleteIdeaPatronProposal(id: string): Promise<Result<void>>;
  
  // Gestion des sponsorings événements
  createEventSponsorship(sponsorship: InsertEventSponsorship): Promise<Result<EventSponsorship>>;
  getEventSponsorships(eventId: string): Promise<Result<EventSponsorship[]>>;
  getPublicEventSponsorships(eventId: string): Promise<Result<PublicEventSponsorship[]>>;
  getPatronSponsorships(patronId: string): Promise<Result<EventSponsorship[]>>;
  getAllSponsorships(): Promise<Result<EventSponsorship[]>>;
  updateEventSponsorship(id: string, data: z.infer<typeof updateEventSponsorshipSchema>): Promise<Result<EventSponsorship>>;
  deleteEventSponsorship(id: string): Promise<Result<void>>;
  getSponsorshipStats(): Promise<Result<{
    totalSponsorships: number;
    totalAmount: number;
    sponsorshipsByLevel: { level: string; count: number; totalAmount: number }[];
    sponsorshipsByStatus: { status: string; count: number }[];
  }>>;
  
  // Gestion des membres
  createOrUpdateMember(memberData: Partial<InsertMember> & { email: string; createdBy?: string; assignedTo?: string }): Promise<Result<Member>>;
  proposeMember(memberData: Partial<InsertMember> & { email: string; firstName: string; lastName: string; proposedBy: string }): Promise<Result<Member>>;
  getMembers(options?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    score?: 'high' | 'medium' | 'low';
    activity?: 'recent' | 'inactive';
    prospectionStatus?: string;
    onlyProspects?: boolean;
    excludeProspects?: boolean;
    city?: string;
    department?: string;
    assignedTo?: string;
    cursor?: string;
    projection?: 'list' | 'directory' | 'kanban' | 'export';
  }): Promise<Result<{
    data: Partial<Member>[];
    total: number;
    page: number;
    limit: number;
    nextCursor: string | null;
  }>>;
  getMemberStats(): Promise<Result<Record<string, unknown>>>;
  anonymizeMember(email: string): Promise<Result<{ financialRecords: number; subscriptions: number; retainedFields: string[] }>>;
  getMemberDetails(email: string): Promise<Result<{
    member: Member;
    activities: MemberActivity[];
    subscriptions: MemberSubscription[];
  }>>;
  getMemberByEmail(email: string): Promise<Result<Member | null>>;
  getMemberByCjdRole(cjdRole: string): Promise<Result<Member | null>>;
  updateMember(email: string, data: z.infer<typeof updateMemberSchema>): Promise<Result<Member>>;
  deleteMember(email: string): Promise<Result<void>>;

  // Loan items - Matériel disponible au prêt
  getLoanItems(options?: { page?: number; limit?: number; search?: string; status?: string }): Promise<Result<{
    data: LoanItem[];
    total: number;
    page: number;
    limit: number;
  }>>;
  getLoanItem(id: string): Promise<Result<LoanItem | null>>;
  createLoanItem(item: InsertLoanItem): Promise<Result<LoanItem>>;
  updateLoanItem(id: string, itemData: { title?: string; description?: string | null; lenderName?: string; photoUrl?: string | null }): Promise<Result<LoanItem>>;
  updateLoanItemStatus(id: string, status: string, updatedBy?: string): Promise<Result<void>>;
  deleteLoanItem(id: string): Promise<Result<void>>;
  getAllLoanItems(options?: { page?: number; limit?: number; search?: string }): Promise<Result<{
    data: LoanItem[];
    total: number;
    page: number;
    limit: number;
  }>>;

  // Gestion des activités membres
  trackMemberActivity(activity: InsertMemberActivity): Promise<Result<MemberActivity>>;
  getMemberActivities(memberEmail: string): Promise<Result<MemberActivity[]>>;
  getAllActivities(): Promise<Result<MemberActivity[]>>;
  
  // Member Subscriptions
  getSubscriptionsByMember(memberEmail: string): Promise<MemberSubscription[]>;
  createSubscription(subscription: InsertMemberSubscription): Promise<MemberSubscription>;
  
  // Member Tags
  getAllTags(): Promise<Result<MemberTag[]>>;
  createTag(tag: InsertMemberTag): Promise<Result<MemberTag>>;
  updateTag(tagId: string, data: Partial<InsertMemberTag>): Promise<Result<MemberTag>>;
  deleteTag(tagId: string): Promise<Result<void>>;
  getTagsByMember(memberEmail: string): Promise<Result<MemberTag[]>>;
  assignTagToMember(assignment: InsertMemberTagAssignment): Promise<Result<MemberTagAssignment>>;
  removeTagFromMember(memberEmail: string, tagId: string): Promise<Result<void>>;
  
  // Member Tasks
  getTasksByMember(memberEmail: string): Promise<Result<MemberTask[]>>;
  createTask(task: InsertMemberTask): Promise<Result<MemberTask>>;
  updateTask(taskId: string, data: Partial<InsertMemberTask>): Promise<Result<MemberTask>>;
  deleteTask(taskId: string): Promise<Result<void>>;
  getAllTasks(options?: { status?: string; assignedTo?: string }): Promise<Result<MemberTask[]>>;
  
  // Member Relations
  getRelationsByMember(memberEmail: string): Promise<Result<MemberRelation[]>>;
  getAllRelations(): Promise<Result<MemberRelation[]>>;
  createRelation(relation: InsertMemberRelation): Promise<Result<MemberRelation>>;
  deleteRelation(relationId: string): Promise<Result<void>>;

  // Member Contacts (historique d'interactions)
  getMemberContacts(memberEmail: string): Promise<Result<MemberContact[]>>;
  createMemberContact(contact: InsertMemberContact): Promise<Result<MemberContact>>;
  updateMemberContact(id: string, data: Partial<InsertMemberContact>): Promise<Result<MemberContact>>;
  deleteMemberContact(id: string): Promise<Result<void>>;
  getMemberOwnershipHistory(memberEmail: string): Promise<Result<MemberOwnershipHistory[]>>;
  createOwnershipHistoryEntry(entry: { memberEmail: string; action: string; adminEmail: string; fromEmail?: string; toEmail: string; note?: string }): Promise<Result<MemberOwnershipHistory>>;
  assignMember(memberEmail: string, toEmail: string, adminEmail: string, note?: string): Promise<Result<void>>;

  // Branding configuration
  getBrandingConfig(): Promise<Result<BrandingConfig | null>>;
  updateBrandingConfig(config: string, updatedBy: string): Promise<Result<BrandingConfig>>;
  deleteBrandingConfig(): Promise<Result<void>>;
  
  // Email configuration
  getEmailConfig(): Promise<Result<EmailConfig | null>>;
  updateEmailConfig(config: InsertEmailConfig, updatedBy: string): Promise<Result<EmailConfig>>;
  
  // Feature configuration
  getFeatureConfig(): Promise<Result<FeatureConfig[]>>;
  getFeatureConfigByKey(featureKey: string): Promise<Result<FeatureConfig | null>>;
  isFeatureEnabled(featureKey: string): Promise<Result<boolean>>;
  updateFeatureConfig(featureKey: string, enabled: boolean, updatedBy: string): Promise<Result<FeatureConfig>>;
  
  // Tracking transversal - Suivi des membres potentiels et mécènes
  createTrackingMetric(metric: { entityType: 'member' | 'patron'; entityId: string; entityEmail: string; metricType: 'status_change' | 'engagement' | 'contact' | 'conversion' | 'activity'; metricValue?: number; metricData?: string; description?: string; recordedBy?: string }): Promise<Result<unknown>>;
  getTrackingMetrics(options?: { entityType?: 'member' | 'patron'; entityId?: string; entityEmail?: string; metricType?: string; startDate?: Date; endDate?: Date; limit?: number }): Promise<Result<unknown[]>>;
  getTrackingDashboard(): Promise<Result<{
    members: { total: number; proposed: number; active: number; highPotential: number; stale: number };
    patrons: { total: number; proposed: number; active: number; highPotential: number; stale: number };
    recentActivity: unknown[];
    conversionRate: { members: number; patrons: number };
    engagementTrends: { date: string; members: number; patrons: number }[];
  }>>;
  createTrackingAlert(alert: { entityType: 'member' | 'patron'; entityId: string; entityEmail: string; alertType: 'stale' | 'high_potential' | 'needs_followup' | 'conversion_opportunity'; severity?: 'low' | 'medium' | 'high' | 'critical'; title: string; message: string; createdBy?: string; expiresAt?: Date }): Promise<Result<unknown>>;
  getTrackingAlerts(options?: { entityType?: 'member' | 'patron'; entityId?: string; isRead?: boolean; isResolved?: boolean; severity?: string; limit?: number }): Promise<Result<unknown[]>>;
  updateTrackingAlert(alertId: string, data: { isRead?: boolean; isResolved?: boolean; resolvedBy?: string }): Promise<Result<unknown>>;
  generateTrackingAlerts(): Promise<Result<{ created: number; errors: number }>>;

  // Financial budgets
  createBudget(budget: z.infer<typeof insertFinancialBudgetSchema>): Promise<Result<FinancialBudget>>;
  getBudgets(options?: { period?: string; year?: number; category?: string }): Promise<Result<FinancialBudget[]>>;
  getBudgetById(id: string): Promise<Result<FinancialBudget | null>>;
  updateBudget(id: string, data: z.infer<typeof updateFinancialBudgetSchema>): Promise<Result<FinancialBudget>>;
  deleteBudget(id: string): Promise<Result<void>>;
  getBudgetStats(period?: string, year?: number): Promise<Result<{
    totalBudgets: number;
    totalAmount: number;
    byCategory: { category: string; count: number; totalAmount: number }[];
    byPeriod: { period: string; count: number; totalAmount: number }[];
  }>>;

  // Financial expenses
  createExpense(expense: z.infer<typeof insertFinancialExpenseSchema>): Promise<Result<FinancialExpense>>;
  getExpenses(options?: { period?: string; year?: number; category?: string; budgetId?: string; startDate?: string; endDate?: string }): Promise<Result<FinancialExpense[]>>;
  getExpenseById(id: string): Promise<Result<FinancialExpense | null>>;
  updateExpense(id: string, data: z.infer<typeof updateFinancialExpenseSchema>): Promise<Result<FinancialExpense>>;
  deleteExpense(id: string): Promise<Result<void>>;
  getExpenseStats(period?: string, year?: number): Promise<Result<{
    totalExpenses: number;
    totalAmount: number;
    byCategory: { category: string; count: number; totalAmount: number }[];
    byPeriod: { period: string; count: number; totalAmount: number }[];
  }>>;

  // Financial categories
  getFinancialCategories(type?: string): Promise<Result<FinancialCategory[]>>;
  createCategory(category: z.infer<typeof insertFinancialCategorySchema>): Promise<Result<FinancialCategory>>;
  updateCategory(id: string, data: z.infer<typeof updateFinancialCategorySchema>): Promise<Result<FinancialCategory>>;

  // Financial forecasts
  createForecast(forecast: z.infer<typeof insertFinancialForecastSchema>): Promise<Result<FinancialForecast>>;
  getForecasts(options?: { period?: string; year?: number; category?: string }): Promise<Result<FinancialForecast[]>>;
  updateForecast(id: string, data: z.infer<typeof updateFinancialForecastSchema>): Promise<Result<FinancialForecast>>;
  generateForecasts(period: string, year: number): Promise<Result<FinancialForecast[]>>;

  // Member subscriptions (cotisations)
  getSubscriptions(options?: { year?: number; status?: string; memberEmail?: string }): Promise<Result<MemberSubscription[]>>;
  getSubscriptionById(id: string): Promise<Result<MemberSubscription | null>>;
  createSubscriptionRecord(subscription: z.infer<typeof insertMemberSubscriptionSchema>): Promise<Result<MemberSubscription>>;
  updateSubscription(id: string, data: z.infer<typeof updateMemberSubscriptionSchema>): Promise<Result<MemberSubscription>>;
  deleteSubscription(id: string): Promise<Result<void>>;
  getSubscriptionStats(year?: number): Promise<Result<{
    totalAmount: number;
    activeMembers: number;
    expiringMembersCount: number;
    renewalRate: number;
    byType: Array<{ type: string; count: number; total: number }>;
  }>>;

  // Subscription Types - Gestion des types de cotisations
  getSubscriptionTypes(includeInactive: boolean): Promise<Result<z.infer<typeof subscriptionTypeSchema>[]>>;
  getSubscriptionTypeById(id: string): Promise<Result<z.infer<typeof subscriptionTypeSchema> | null>>;
  createSubscriptionType(data: unknown): Promise<Result<z.infer<typeof subscriptionTypeSchema>>>;
  updateSubscriptionType(id: string, data: unknown): Promise<Result<z.infer<typeof subscriptionTypeSchema>>>;
  deleteSubscriptionType(id: string): Promise<Result<void>>;
  getMembersBySubscriptionType(typeId: string): Promise<Result<MemberSubscription[]>>;

  // Subscription Assignment - Attribution et gestion des cotisations
  assignSubscriptionToMember(data: unknown): Promise<Result<MemberSubscription>>;
  revokeSubscription(id: string): Promise<Result<void>>;
  renewSubscription(data: unknown): Promise<Result<MemberSubscription>>;

  // Financial revenues (dons, subventions, parrainages)
  getRevenues(options?: { year?: number; type?: string; categoryId?: string }): Promise<Result<FinancialRevenue[]>>;
  getRevenueById(id: string): Promise<Result<FinancialRevenue | null>>;
  createRevenue(revenue: z.infer<typeof insertFinancialRevenueSchema>): Promise<Result<FinancialRevenue>>;
  updateRevenue(id: string, data: z.infer<typeof updateFinancialRevenueSchema>): Promise<Result<FinancialRevenue>>;
  deleteRevenue(id: string): Promise<Result<void>>;
  getRevenueStats(year?: number): Promise<Result<{
    totalAmount: number;
    countByType: Array<{ type: string; count: number; total: number }>;
    topDonors: Array<{ name: string; total: number }>;
  }>>;

  // Financial dashboard
  getDashboardOverview(year?: number): Promise<Result<{
    subscriptions: { total: number; activeMembers: number };
    revenues: { total: number; byType: { donations: number; grants: number; sponsorships: number } };
    expenses: { total: number; count: number };
    treasury: { balance: number; trend: 'up' | 'down' | 'stable' };
  }>>;

  // Extended KPIs and Reports
  getFinancialKPIsExtended(period?: string, year?: number): Promise<Result<{
    revenues: {
      actual: number;
      forecasted: number;
      variance: number;
      variancePercent: number;
    };
    expenses: {
      actual: number;
      budgeted: number;
      variance: number;
      variancePercent: number;
    };
    balance: {
      actual: number;
      forecasted: number;
      variance: number;
    };
    realizationRate: number;
  }>>;
  getFinancialComparison(period1: { period: string; year: number }, period2: { period: string; year: number }): Promise<Result<{
    revenues: { period1: number; period2: number; change: number; changePercent: number };
    expenses: { period1: number; period2: number; change: number; changePercent: number };
    balance: { period1: number; period2: number; change: number; changePercent: number };
  }>>;
  getFinancialReport(type: 'monthly' | 'quarterly' | 'yearly', period: number, year: number): Promise<Result<{
    period: string;
    revenues: {
      subscriptions: number;
      sponsorships: number;
      other: number;
      total: number;
    };
    expenses: {
      byCategory: { category: string; amount: number }[];
      total: number;
    };
    budgets: {
      byCategory: { category: string; amount: number }[];
      total: number;
    };
    variances: {
      revenues: number;
      expenses: number;
      balance: number;
    };
    forecasts: {
      nextPeriod: number;
      confidence: string;
    };
  }>>;
}
