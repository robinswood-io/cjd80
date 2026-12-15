// @rbw-module komuno:server/storage/repo-01
// @rbw-role Sous-module repository DatabaseStorage (lot 1/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  type Admin,
  DatabaseError,
  DuplicateError,
  EVENT_STATUS,
  type Event,
  type Idea,
  type InsertIdea,
  type InsertUser,
  NotFoundError,
  type Result,
  type User,
  type Vote,
  admins,
  events,
  ideas,
  inscriptions,
  votes,
} from "../../shared/schema";
import { db } from "../db";
import { eq, desc, and, count, sql, or, asc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function getUser(email: string) : Promise<Result<User | null>> {
  try {
    const [user] = await db.select().from(admins).where(eq(admins.email, email));
    return { success: true, data: user || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération utilisateur: ${errMsg(error)}`) };
  }
}

export async function getUserByEmail(storageCtx: IStorage, email: string) : Promise<Result<User | null>> {
  return storageCtx.getUser(email); // Delegate to avoid duplication
}

export async function createUser(storageCtx: IStorage, insertUser: InsertUser) : Promise<Result<User>> {
  try {
    // Check for duplicate admin
    const existingUser = await storageCtx.getUser(insertUser.email);
    if (existingUser.success && existingUser.data) {
      return { success: false, error: new DuplicateError("Utilisateur déjà existant") };
    }

    const [user] = await db
      .insert(admins)
      .values(insertUser)
      .returning();
    if (!user) {
      return { success: false, error: new DatabaseError("Erreur lors de la création utilisateur: ligne non retournée") };
    }
    
    return { success: true, data: user };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création utilisateur: ${errMsg(error)}`) };
  }
}

export async function getAllAdmins() : Promise<Result<Admin[]>> {
  try {
    const adminsList = await db
      .select()
      .from(admins)
      .orderBy(desc(admins.createdAt));
    
    return { success: true, data: adminsList };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des administrateurs: ${errMsg(error)}`) };
  }
}

export async function getPendingAdmins() : Promise<Result<Admin[]>> {
  try {
    const pendingAdminsList = await db
      .select()
      .from(admins)
      .where(eq(admins.status, "pending"))
      .orderBy(desc(admins.createdAt));
    
    return { success: true, data: pendingAdminsList };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des comptes en attente: ${errMsg(error)}`) };
  }
}

export async function approveAdmin(email: string, role: string) : Promise<Result<Admin>> {
  try {
    const [updatedAdmin] = await db
      .update(admins)
      .set({ 
        status: "active",
        role,
        updatedAt: sql`NOW()` 
      })
      .where(eq(admins.email, email))
      .returning();

    if (!updatedAdmin) {
      return { success: false, error: new NotFoundError("Administrateur non trouvé") };
    }

    return { success: true, data: updatedAdmin };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de l'approbation du compte: ${errMsg(error)}`) };
  }
}

export async function updateAdminRole(email: string, role: string) : Promise<Result<Admin>> {
  try {
    const [updatedAdmin] = await db
      .update(admins)
      .set({ 
        role, 
        updatedAt: sql`NOW()` 
      })
      .where(eq(admins.email, email))
      .returning();

    if (!updatedAdmin) {
      return { success: false, error: new NotFoundError("Administrateur non trouvé") };
    }

    return { success: true, data: updatedAdmin };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du rôle: ${errMsg(error)}`) };
  }
}

export async function updateAdminStatus(email: string, isActive: boolean) : Promise<Result<Admin>> {
  try {
    const [updatedAdmin] = await db
      .update(admins)
      .set({ 
        isActive, 
        updatedAt: sql`NOW()` 
      })
      .where(eq(admins.email, email))
      .returning();

    if (!updatedAdmin) {
      return { success: false, error: new NotFoundError("Administrateur non trouvé") };
    }

    return { success: true, data: updatedAdmin };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du statut: ${errMsg(error)}`) };
  }
}

export async function updateAdminInfo(email: string, info: { firstName: string; lastName: string; notificationEmail?: string | null }) : Promise<Result<Admin>> {
  try {
    const [updatedAdmin] = await db
      .update(admins)
      .set({
        firstName: info.firstName,
        lastName: info.lastName,
        ...(info.notificationEmail !== undefined ? { notificationEmail: info.notificationEmail } : {}),
        updatedAt: sql`NOW()`
      })
      .where(eq(admins.email, email))
      .returning();

    if (!updatedAdmin) {
      return { success: false, error: new NotFoundError("Administrateur non trouvé") };
    }

    return { success: true, data: updatedAdmin };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour des informations: ${errMsg(error)}`) };
  }
}

export async function updateAdminPassword(email: string, hashedPassword: string) : Promise<Result<void>> {
  try {
    await db
      .update(admins)
      .set({ 
        password: hashedPassword, 
        updatedAt: sql`NOW()` 
      })
      .where(eq(admins.email, email));

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du mot de passe: ${errMsg(error)}`) };
  }
}

export async function deleteAdmin(email: string) : Promise<Result<void>> {
  try {
    const result = await db
      .delete(admins)
      .where(eq(admins.email, email))
      .returning();

    if (result.length === 0) {
      return { success: false, error: new NotFoundError("Administrateur introuvable") };
    }

    logger.info('Admin deleted', { email });
    return { success: true, data: undefined };
  } catch (error) {
    logger.error('Admin deletion failed', { email, error });
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de l'administrateur: ${errMsg(error)}`) };
  }
}

export async function getIdeas(options?: { page?: number; limit?: number }) : Promise<Result<{
  data: (Idea & { voteCount: number })[];
  total: number;
  page: number;
  limit: number;
}>> {
  try {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    // Count total
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(ideas)
      .where(or(eq(ideas.status, 'approved'), eq(ideas.status, 'completed')));

    // Get paginated results
    const result = await db
      .select({
        id: ideas.id,
        title: ideas.title,
        description: ideas.description,
        proposedBy: ideas.proposedBy,
        proposedByEmail: ideas.proposedByEmail,
        status: ideas.status,
        featured: ideas.featured,
        deadline: ideas.deadline,
        createdAt: ideas.createdAt,
        updatedAt: ideas.updatedAt,
        updatedBy: ideas.updatedBy,
        voteCount: count(votes.id),
      })
      .from(ideas)
      .leftJoin(votes, eq(ideas.id, votes.ideaId))
      .where(or(eq(ideas.status, 'approved'), eq(ideas.status, 'completed')))
      .groupBy(ideas.id)
      .orderBy(
        desc(ideas.featured),
        asc(sql`CASE WHEN ${ideas.status} = 'approved' THEN 0 WHEN ${ideas.status} = 'completed' THEN 1 ELSE 2 END`),
        desc(ideas.createdAt)
      )
      .limit(limit)
      .offset(offset);
    
const toCountNumber = (value: unknown): number => (typeof value === 'number' ? value : Number(value) || 0);

const formattedResult = result.map(row => ({
      ...row,
      voteCount: toCountNumber(row.voteCount),
    }));

    return { 
      success: true, 
      data: {
        data: formattedResult,
        total: countResult?.count ?? 0,
        page,
        limit
      }
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des idées: ${errMsg(error)}`) };
  }
}

export async function getIdea(id: string) : Promise<Result<Idea | null>> {
  try {
    const [idea] = await db.select().from(ideas).where(eq(ideas.id, id));
    return { success: true, data: idea || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de l'idée: ${errMsg(error)}`) };
  }
}

export async function isDuplicateIdea(title: string) : Promise<boolean> {
  try {
    const [existing] = await db
      .select({ id: ideas.id })
      .from(ideas)
      .where(eq(ideas.title, title))
      .limit(1);
    return !!existing;
  } catch (error) {
    logger.error('Duplicate idea check failed', { title, error });
    return false; // Fail safe - allow creation
  }
}

export async function createIdea(storageCtx: IStorage, idea: InsertIdea) : Promise<Result<Idea>> {
  try {
    // Business validation: Check for duplicate
    if (await storageCtx.isDuplicateIdea(idea.title)) {
      return { success: false, error: new DuplicateError("Une idée avec ce titre existe déjà") };
    }

    // Prepare data with proper date conversion
    const ideaData = {
      ...idea,
      deadline: idea.deadline ? new Date(idea.deadline) : undefined
    };

    // Transaction for atomic operation
    const result = await db.transaction(async (tx) => {
      const [newIdea] = await tx
        .insert(ideas)
        .values([ideaData])
        .returning();
      if (!newIdea) {
        throw new DatabaseError("Erreur lors de la création de l'idée: ligne non retournée");
      }
      
      // Log audit trail
      logger.info('Idea created', { ideaId: newIdea.id, proposedBy: idea.proposedBy, title: newIdea.title });
      
      return newIdea;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'idée: ${errMsg(error)}`) };
  }
}

export async function deleteIdea(storageCtx: IStorage, id: string) : Promise<Result<void>> {
  try {
    // Check if idea exists
    const ideaResult = await storageCtx.getIdea(id);
    if (!ideaResult.success) {
      return { success: false, error: ideaResult.error };
    }
    if (!ideaResult.data) {
      return { success: false, error: new NotFoundError("Idée introuvable") };
    }

    // Transaction for atomic deletion (cascade will handle votes)
    await db.transaction(async (tx) => {
      await tx.delete(ideas).where(eq(ideas.id, id));
      logger.info('Idea deleted', { ideaId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de l'idée: ${errMsg(error)}`) };
  }
}

export async function getVotesByIdea(ideaId: string) : Promise<Result<Vote[]>> {
  try {
    const votesList = await db.select().from(votes).where(eq(votes.ideaId, ideaId)).orderBy(desc(votes.createdAt));
    return { success: true, data: votesList };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des votes: ${errMsg(error)}`) };
  }
}

export async function hasUserVoted(ideaId: string, email: string) : Promise<boolean> {
  const [existingVote] = await db
    .select()
    .from(votes)
    .where(and(eq(votes.ideaId, ideaId), eq(votes.voterEmail, email)));
  return !!existingVote;
}

export async function getEvents(options?: { page?: number; limit?: number }) : Promise<Result<{
  data: (Event & { inscriptionCount: number })[];
  total: number;
  page: number;
  limit: number;
}>> {
  try {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    const publicEventsCondition = and(
      sql`${events.date} > NOW()`,
      eq(events.status, EVENT_STATUS.PUBLISHED),
      eq(events.isFederatedCopy, false),
    );

    // Count total
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(events)
      .where(publicEventsCondition);

    // Get paginated results
    const result = await db
      .select({
        id: events.id,
        title: events.title,
        description: events.description,
        date: events.date,
        location: events.location,
        maxParticipants: events.maxParticipants,
        helloAssoLink: events.helloAssoLink,
        enableExternalRedirect: events.enableExternalRedirect,
        externalRedirectUrl: events.externalRedirectUrl,
        showInscriptionsCount: events.showInscriptionsCount,
        showAvailableSeats: events.showAvailableSeats,
        allowUnsubscribe: events.allowUnsubscribe,
        redUnsubscribeButton: events.redUnsubscribeButton,
        buttonMode: events.buttonMode,
        customButtonText: events.customButtonText,
        organizationId: events.organizationId,
        originOrganizationId: events.originOrganizationId,
        sourceEventId: events.sourceEventId,
        sourceInstanceUrl: events.sourceInstanceUrl,
        federationVisibility: events.federationVisibility,
        federationStatus: events.federationStatus,
        isFederatedCopy: events.isFederatedCopy,
        canonicalEventId: events.canonicalEventId,
        status: events.status,
        createdAt: events.createdAt,
        updatedAt: events.updatedAt,
        updatedBy: events.updatedBy,
        inscriptionCount: count(inscriptions.id),
      })
      .from(events)
      .leftJoin(inscriptions, eq(events.id, inscriptions.eventId))
      .where(publicEventsCondition)
      .groupBy(events.id)
      .orderBy(events.date)
      .limit(limit)
      .offset(offset);
    
    const formattedResult = result.map(row => ({
      ...row,
      inscriptionCount: row.inscriptionCount,
    }));

    return { 
      success: true, 
      data: {
        data: formattedResult,
        total: countResult?.count ?? 0,
        page,
        limit
      }
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des événements: ${errMsg(error)}`) };
  }
}
