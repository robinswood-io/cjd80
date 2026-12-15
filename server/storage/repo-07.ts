// @rbw-module komuno:server/storage/repo-07
// @rbw-role Sous-module repository DatabaseStorage (lot 7/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  DuplicateError,
  type InsertMember,
  type InsertMemberActivity,
  type InsertMemberSubscription,
  type Member,
  type MemberActivity,
  type MemberRelation,
  type MemberSubscription,
  type MemberTag,
  type MemberTask,
  NotFoundError,
  type Result,
  ValidationError,
  financialRevenues,
  memberActivities,
  memberSubscriptions,
  memberTagAssignments,
  memberTags,
  members,
  updateMemberSchema,
} from "../../shared/schema";
import { z } from "zod";
import { db } from "../db";
import { eq, desc, and, sql, or, asc, ilike, isNull, isNotNull, lt, type SQL } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function proposeMember(memberData: Partial<InsertMember> & { email: string; firstName: string; lastName: string; proposedBy: string }) : Promise<Result<Member>> {
  try {
    const [existingMember] = await db
      .select()
      .from(members)
      .where(eq(members.email, memberData.email));
    
    if (existingMember) {
      return { success: false, error: new DuplicateError("Un membre avec cet email existe déjà") };
    }
    
    const now = new Date();
    const newMemberData = {
      email: memberData.email,
      firstName: memberData.firstName,
      lastName: memberData.lastName,
      company: memberData.company,
      phone: memberData.phone,
      role: memberData.role,
      notes: memberData.notes,
      status: 'proposed' as const,
      proposedBy: memberData.proposedBy,
      engagementScore: 0,
      firstSeenAt: now,
      lastActivityAt: now,
      activityCount: 0
    };
    
    const [newMember] = await db
      .insert(members)
      .values(newMemberData)
      .returning();
    if (!newMember) {
      return { success: false, error: new DatabaseError("Erreur lors de la proposition du membre: ligne non retournée") };
    }
    
    logger.info('Member proposed', { email: memberData.email, proposedBy: memberData.proposedBy, name: `${memberData.firstName} ${memberData.lastName}` });
    return { success: true, data: newMember };
  } catch (error) {
    logger.error('Member proposal failed', { email: memberData.email, error });
    return { success: false, error: new DatabaseError("Erreur lors de la proposition du membre") };
  }
}

export async function getMembers(options?: {
  page?: number; limit?: number; status?: string; search?: string;
  score?: 'high' | 'medium' | 'low'; activity?: 'recent' | 'inactive';
  prospectionStatus?: string; onlyProspects?: boolean; excludeProspects?: boolean;
  city?: string; department?: string; assignedTo?: string; cursor?: string;
  projection?: 'list' | 'directory' | 'kanban' | 'export';
}) : Promise<Result<{ data: Partial<Member>[]; total: number; page: number; limit: number; nextCursor: string | null }>> {
  try {
    const projection = options?.projection ?? 'list';
    const caps = { list: 100, directory: 20, kanban: 60, export: 1000 } as const;
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(caps[projection], Math.max(1, options?.limit || 20));
    const conditions: SQL[] = [];
    if (options?.status && options.status !== 'all') conditions.push(eq(members.status, options.status));
    if (options?.prospectionStatus && options.prospectionStatus !== 'all') conditions.push(eq(members.prospectionStatus, options.prospectionStatus));
    if (options?.onlyProspects) conditions.push(isNotNull(members.prospectionStatus));
    if (options?.excludeProspects) conditions.push(isNull(members.prospectionStatus));
    if (options?.city) conditions.push(ilike(members.city, `%${options.city}%`));
    if (options?.department) conditions.push(eq(members.department, options.department));
    if (options?.assignedTo) conditions.push(eq(members.assignedTo, options.assignedTo));
    if (options?.search?.trim()) {
      const term = `%${options.search.trim()}%`;
      const searchCond = or(ilike(members.firstName, term), ilike(members.lastName, term), ilike(members.email, term), ilike(members.company, term));
      if (searchCond) conditions.push(searchCond);
    }
    if (options?.score === 'high') conditions.push(sql`${members.engagementScore} >= 50`);
    if (options?.score === 'medium') conditions.push(sql`${members.engagementScore} >= 10 AND ${members.engagementScore} < 50`);
    if (options?.score === 'low') conditions.push(sql`${members.engagementScore} < 10`);
    if (options?.activity) {
      const threshold = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const actCond = options.activity === 'recent'
        ? sql`${members.lastActivityAt} >= ${threshold}`
        : or(sql`${members.lastActivityAt} < ${threshold}`, sql`${members.lastActivityAt} IS NULL`);
      if (actCond) conditions.push(actCond);
    }
    if (options?.cursor) {
      try {
        const decodedRaw: unknown = JSON.parse(Buffer.from(options.cursor, 'base64url').toString('utf8'));
        const getStrField = (obj: unknown, key: string): string => {
          if (typeof obj !== 'object' || obj === null) return '';
          const val: unknown = Reflect.get(obj, key);
          return typeof val === 'string' ? val : '';
        };
        const rawLastActivity = getStrField(decodedRaw, 'lastActivityAt');
        const decodedEmail = getStrField(decodedRaw, 'email');
        const cursorDate = new Date(rawLastActivity);
        if (!decodedEmail || Number.isNaN(cursorDate.getTime())) throw new Error('invalid');
        const cursorCond = or(lt(members.lastActivityAt, cursorDate), and(eq(members.lastActivityAt, cursorDate), sql`${members.email} > ${decodedEmail}`));
        if (cursorCond) conditions.push(cursorCond);
      } catch {
        return { success: false, error: new ValidationError('Curseur de pagination invalide') };
      }
    }
    const where = conditions.length ? and(...conditions) : undefined;
    const [countResult] = where
      ? await db.select({ count: sql<number>`count(*)::int` }).from(members).where(where)
      : await db.select({ count: sql<number>`count(*)::int` }).from(members);
    const selection = projection === 'directory'
      ? { email: members.email, firstName: members.firstName, lastName: members.lastName, company: members.company, lastActivityAt: members.lastActivityAt }
      : projection === 'kanban'
        ? { email: members.email, firstName: members.firstName, lastName: members.lastName, company: members.company, status: members.status, prospectionStatus: members.prospectionStatus, engagementScore: members.engagementScore, lastActivityAt: members.lastActivityAt }
        : undefined;
    const base = selection ? db.select(selection).from(members) : db.select().from(members);
    const ordered = base.orderBy(desc(members.lastActivityAt), asc(members.email)).limit(limit + 1);
    const rows = where ? await ordered.where(where) : await ordered.offset(options?.cursor ? 0 : (page - 1) * limit);
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit);
    const tail = data[data.length - 1] as { email?: string; lastActivityAt?: Date | string } | undefined;
    const nextCursor = hasMore && tail?.email && tail.lastActivityAt
      ? Buffer.from(JSON.stringify({ lastActivityAt: new Date(tail.lastActivityAt).toISOString(), email: tail.email })).toString('base64url')
      : null;
    return { success: true, data: { data, total: countResult?.count ?? 0, page, limit, nextCursor } };
  } catch (error) {
    logger.error('Member list query failed', { error });
    return { success: false, error: new DatabaseError('Erreur lors de la récupération des membres') };
  }
}

export async function getMemberStats() : Promise<Result<Record<string, unknown>>> {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const [summary] = await db.select({
      totalMembers: sql<number>`count(*)::int`,
      totalActive: sql<number>`count(*) filter (where ${members.status} = 'active')::int`,
      totalProspects: sql<number>`count(*) filter (where ${members.status} = 'proposed' or ${members.prospectionStatus} is not null)::int`,
      newMembersThisMonth: sql<number>`count(*) filter (where ${members.createdAt} >= ${monthStart})::int`,
      newMembersThisQuarter: sql<number>`count(*) filter (where ${members.createdAt} >= ${quarterStart})::int`,
      newMembersLastMonth: sql<number>`count(*) filter (where ${members.createdAt} >= ${lastMonthStart} and ${members.createdAt} < ${monthStart})::int`,
    }).from(members);
    const monthly = await db.select({
      month: sql<string>`to_char(date_trunc('month', ${members.createdAt}), 'Mon YY')`,
      monthDate: sql<Date>`date_trunc('month', ${members.createdAt})`,
      active: sql<number>`count(*) filter (where ${members.status} = 'active')::int`,
      prospects: sql<number>`count(*) filter (where ${members.status} = 'proposed' or ${members.prospectionStatus} is not null)::int`,
    }).from(members).where(sql`${members.createdAt} >= date_trunc('month', now()) - interval '5 months'`)
      .groupBy(sql`date_trunc('month', ${members.createdAt})`).orderBy(asc(sql`date_trunc('month', ${members.createdAt})`));
    const tagStats = await db.select({ tagName: memberTags.name, count: sql<number>`count(*)::int` })
      .from(memberTagAssignments).innerJoin(memberTags, eq(memberTagAssignments.tagId, memberTags.id))
      .groupBy(memberTags.name).orderBy(desc(sql`count(*)`)).limit(5);
    const topMembers = await db.select({ firstName: members.firstName, lastName: members.lastName, email: members.email, engagementScore: members.engagementScore })
      .from(members).where(and(eq(members.status, 'active'), sql`${members.engagementScore} > 0`))
      .orderBy(desc(members.engagementScore)).limit(10);
    const total = summary?.totalMembers ?? 0; const active = summary?.totalActive ?? 0;
    const current = summary?.newMembersThisMonth ?? 0; const previous = summary?.newMembersLastMonth ?? 0;
    return { success: true, data: {
      totalMembers: total, totalActive: active, totalProspects: summary?.totalProspects ?? 0,
      conversionRate: total ? (active / total) * 100 : 0,
      newMembersThisMonth: current, newMembersThisQuarter: summary?.newMembersThisQuarter ?? 0,
      monthlyGrowth: previous ? ((current - previous) / previous) * 100 : current ? 100 : 0,
      monthlyData: monthly.map(({ month, active: monthActive, prospects }) => ({ month, active: monthActive, prospects })),
      tagStats, topMembers: topMembers.map((member, index) => ({ rank: index + 1, ...member })),
    } };
  } catch (error) {
    logger.error('Member statistics query failed', { error });
    return { success: false, error: new DatabaseError('Erreur lors de la récupération des statistiques membres') };
  }
}

export async function anonymizeMember(email: string) : Promise<Result<{ financialRecords: number; subscriptions: number; retainedFields: string[] }>> {
  try {
    const [member] = await db.select({ email: members.email }).from(members).where(eq(members.email, email)).limit(1);
    if (!member) return { success: false, error: new NotFoundError('Membre introuvable') };
    const [financial] = await db.select({ count: sql<number>`count(*)::int` }).from(financialRevenues).where(eq(financialRevenues.memberEmail, email));
    const [subscriptions] = await db.select({ count: sql<number>`count(*)::int` }).from(memberSubscriptions).where(eq(memberSubscriptions.memberEmail, email));
    await db.update(members).set({
      firstName: 'Données', lastName: 'effacées', company: null, department: null, city: null, postalCode: null,
      phone: null, role: null, cjdRole: null, notes: null, proposedBy: null, soncasProfile: null, assignedTo: null,
      status: 'inactive', prospectionStatus: null, updatedAt: new Date(),
    }).where(eq(members.email, email));
    return { success: true, data: { financialRecords: financial?.count ?? 0, subscriptions: subscriptions?.count ?? 0, retainedFields: ['email', 'identifiants techniques', 'données financières et de cotisation liées'] } };
  } catch (error) {
    logger.error('Member erasure failed', { error });
    return { success: false, error: new DatabaseError("Erreur lors du traitement de la demande d’effacement") };
  }
}

export async function getMemberByEmail(email: string) : Promise<Result<Member | null>> {
  try {
    const [member] = await db
      .select()
      .from(members)
      .where(eq(members.email, email));

    return { success: true, data: member || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du membre: ${errMsg(error)}`) };
  }
}

export async function getMemberByCjdRole(cjdRole: string) : Promise<Result<Member | null>> {
  try {
    const [member] = await db
      .select()
      .from(members)
      .where(and(
        eq(members.cjdRole, cjdRole),
        eq(members.status, 'active')
      ))
      .limit(1);

    return { success: true, data: member || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du membre par rôle CJD: ${errMsg(error)}`) };
  }
}

export async function getMemberDetails(storageCtx: IStorage, email: string) : Promise<Result<{
  member: Member;
  activities: MemberActivity[];
  subscriptions: MemberSubscription[];
  tags: MemberTag[];
  tasks: MemberTask[];
  relations: MemberRelation[];
}>> {
  try {
    // Récupérer le membre
    const memberResult = await storageCtx.getMemberByEmail(email);
    if (!memberResult.success || !memberResult.data) {
      return { success: false, error: new NotFoundError("Membre introuvable") };
    }

    // Récupérer les activités
    const activitiesResult = await storageCtx.getMemberActivities(email);
    if (!activitiesResult.success) {
      return { success: false, error: activitiesResult.error };
    }

    // Récupérer les souscriptions avec gestion d'erreur
    let subscriptions: MemberSubscription[] = [];
    try {
      subscriptions = await storageCtx.getSubscriptionsByMember(email);
    } catch (subError) {
      // Log error but don't fail the entire request
      console.warn(`Failed to fetch subscriptions for ${email}:`, subError);
      subscriptions = [];
    }

    // Récupérer les tags avec gestion d'erreur
    let tags: MemberTag[] = [];
    try {
      const tagsResult = await storageCtx.getTagsByMember(email);
      if (tagsResult.success) {
        tags = tagsResult.data;
      }
    } catch (tagError) {
      console.warn(`Failed to fetch tags for ${email}:`, tagError);
      tags = [];
    }

    // Récupérer les tâches avec gestion d'erreur
    let tasks: MemberTask[] = [];
    try {
      const tasksResult = await storageCtx.getTasksByMember(email);
      if (tasksResult.success) {
        tasks = tasksResult.data;
      }
    } catch (taskError) {
      console.warn(`Failed to fetch tasks for ${email}:`, taskError);
      tasks = [];
    }

    // Récupérer les relations avec gestion d'erreur
    let relations: MemberRelation[] = [];
    try {
      const relationsResult = await storageCtx.getRelationsByMember(email);
      if (relationsResult.success) {
        relations = relationsResult.data;
      }
    } catch (relationError) {
      console.warn(`Failed to fetch relations for ${email}:`, relationError);
      relations = [];
    }

    return {
      success: true,
      data: {
        member: memberResult.data,
        activities: activitiesResult.data,
        subscriptions,
        tags,
        tasks,
        relations,
      }
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des détails du membre: ${errMsg(error)}`) };
  }
}

export async function updateMember(email: string, data: z.infer<typeof updateMemberSchema>) : Promise<Result<Member>> {
  try {
    const [existingMember] = await db
      .select()
      .from(members)
      .where(eq(members.email, email));

    if (!existingMember) {
      return { success: false, error: new NotFoundError("Membre introuvable") };
    }

    const { firstContactDate, meetingDate, ...restMemberUpdate } = data;
    const toDateOnly = (val: string | Date | null | undefined): string | null | undefined => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      return val instanceof Date ? val.toISOString().slice(0, 10) : val;
    };
    const [updatedMember] = await db
      .update(members)
      .set({
        ...restMemberUpdate,
        ...(firstContactDate !== undefined ? { firstContactDate: toDateOnly(firstContactDate) } : {}),
        ...(meetingDate !== undefined ? { meetingDate: toDateOnly(meetingDate) } : {}),
        updatedAt: new Date()
      })
      .where(eq(members.email, email))
      .returning();
    if (!updatedMember) {
      return { success: false, error: new NotFoundError("Membre introuvable") };
    }

    logger.info('Member updated', { email, updates: Object.keys(data) });
    return { success: true, data: updatedMember };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du membre: ${errMsg(error)}`) };
  }
}

export async function deleteMember(email: string) : Promise<Result<void>> {
  try {
    const [member] = await db
      .select()
      .from(members)
      .where(eq(members.email, email));

    if (!member) {
      return { success: false, error: new NotFoundError("Membre introuvable") };
    }

    await db
      .delete(members)
      .where(eq(members.email, email));

    logger.info('Member deleted', { email });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du membre: ${errMsg(error)}`) };
  }
}

export async function trackMemberActivity(activity: InsertMemberActivity) : Promise<Result<MemberActivity>> {
  try {
    const result = await db.transaction(async (tx) => {
      const [newActivity] = await tx
        .insert(memberActivities)
        .values(activity)
        .returning();
      if (!newActivity) {
        throw new DatabaseError("Erreur lors de l'enregistrement de l'activité: ligne non retournée");
      }
      
      await tx
        .update(members)
        .set({
          engagementScore: sql`${members.engagementScore} + ${activity.scoreImpact}`,
          lastActivityAt: newActivity.occurredAt,
          activityCount: sql`${members.activityCount} + 1`,
          updatedAt: new Date()
        })
        .where(eq(members.email, activity.memberEmail));

      logger.info('Member activity tracked', { memberEmail: activity.memberEmail, activityType: activity.activityType, scoreImpact: activity.scoreImpact, entityType: activity.entityType });
      
      return newActivity;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de l'enregistrement de l'activité: ${errMsg(error)}`) };
  }
}

export async function getMemberActivities(memberEmail: string) : Promise<Result<MemberActivity[]>> {
  try {
    const activities = await db
      .select()
      .from(memberActivities)
      .where(eq(memberActivities.memberEmail, memberEmail))
      .orderBy(desc(memberActivities.occurredAt));

    return { success: true, data: activities };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des activités du membre: ${errMsg(error)}`) };
  }
}

export async function getAllActivities() : Promise<Result<MemberActivity[]>> {
  try {
    const activities = await db
      .select()
      .from(memberActivities)
      .orderBy(desc(memberActivities.occurredAt))
      .limit(500);

    return { success: true, data: activities };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de toutes les activités: ${errMsg(error)}`) };
  }
}

export async function getSubscriptionsByMember(memberEmail: string) : Promise<MemberSubscription[]> {
  return await db.query.memberSubscriptions.findMany({
    where: eq(memberSubscriptions.memberEmail, memberEmail),
    orderBy: [desc(memberSubscriptions.startDate)],
  });
}

export async function createSubscription(subscription: InsertMemberSubscription) : Promise<MemberSubscription> {
  const [created] = await db.insert(memberSubscriptions)
    .values(subscription)
    .returning();
  if (!created) {
    throw new DatabaseError("Erreur lors de la création de la souscription: ligne non retournée");
  }
  return created;
}

export async function getAllTags() : Promise<Result<MemberTag[]>> {
  try {
    const tags = await db.select().from(memberTags).orderBy(asc(memberTags.name));
    return { success: true, data: tags };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des tags: ${errMsg(error)}`) };
  }
}
