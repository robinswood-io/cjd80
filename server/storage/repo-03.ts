// @rbw-module komuno:server/storage/repo-03
// @rbw-role Sous-module repository DatabaseStorage (lot 3/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  DuplicateError,
  type Event,
  type Idea,
  type InsertUnsubscription,
  type InsertVote,
  NotFoundError,
  type Result,
  type Unsubscription,
  type Vote,
  events,
  ideas,
  inscriptions,
  unsubscriptions,
  votes,
} from "../../shared/schema";
import { db } from "../db";
import { eq, desc, and, count, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function deleteUnsubscription(id: string) : Promise<Result<void>> {
  try {
    // Check if unsubscription exists
    const [unsubscription] = await db
      .select()
      .from(unsubscriptions)
      .where(eq(unsubscriptions.id, id));

    if (!unsubscription) {
      return { success: false, error: new NotFoundError("Déclaration d'absence introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(unsubscriptions).where(eq(unsubscriptions.id, id));
      logger.info('Event unsubscription deleted', { unsubscriptionId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la déclaration d'absence: ${errMsg(error)}`) };
  }
}

export async function updateUnsubscription(id: string, data: Partial<InsertUnsubscription>) : Promise<Result<Unsubscription>> {
  try {
    // Check if unsubscription exists
    const [existingUnsubscription] = await db
      .select()
      .from(unsubscriptions)
      .where(eq(unsubscriptions.id, id));

    if (!existingUnsubscription) {
      return { success: false, error: new NotFoundError("Déclaration d'absence introuvable") };
    }

    const result = await db.transaction(async (tx) => {
      const [updatedUnsubscription] = await tx
        .update(unsubscriptions)
        .set(data)
        .where(eq(unsubscriptions.id, id))
        .returning();
      if (!updatedUnsubscription) {
        throw new NotFoundError("Déclaration d'absence introuvable");
      }

      logger.info('Event unsubscription updated', { unsubscriptionId: id, updates: Object.keys(data) });
      return updatedUnsubscription;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la modification de la déclaration d'absence: ${errMsg(error)}`) };
  }
}

export async function createVote(storageCtx: IStorage, vote: InsertVote) : Promise<Result<Vote>> {
  try {
    // Check for duplicate vote
    const [existingVote] = await db
      .select()
      .from(votes)
      .where(and(eq(votes.ideaId, vote.ideaId), eq(votes.voterEmail, vote.voterEmail)));

    if (existingVote) {
      return { success: false, error: new DuplicateError("Vous avez déjà voté pour cette idée") };
    }

    // Check if idea exists
    const ideaResult = await storageCtx.getIdea(vote.ideaId);
    if (!ideaResult.success) {
      return { success: false, error: ideaResult.error };
    }
    if (!ideaResult.data) {
      return { success: false, error: new NotFoundError("Idée introuvable") };
    }

    const result = await db.transaction(async (tx) => {
      const [newVote] = await tx
        .insert(votes)
        .values([vote])
        .returning();
      if (!newVote) {
        throw new DatabaseError("Erreur lors de la création du vote: ligne non retournée");
      }
      
      logger.info('Vote created', { voteId: newVote.id, ideaId: vote.ideaId, voterEmail: vote.voterEmail });
      return newVote;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création du vote: ${errMsg(error)}`) };
  }
}

export async function deleteVote(voteId: string) : Promise<Result<void>> {
  try {
    // Check if vote exists
    const [vote] = await db
      .select()
      .from(votes)
      .where(eq(votes.id, voteId));

    if (!vote) {
      return { success: false, error: new NotFoundError("Vote introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(votes).where(eq(votes.id, voteId));
      logger.info('Vote deleted', { voteId });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du vote: ${errMsg(error)}`) };
  }
}

export async function getAllIdeas(options?: { page?: number; limit?: number; status?: string; featured?: string }) : Promise<Result<{
  data: (Idea & { voteCount: number })[];
  total: number;
  page: number;
  limit: number;
}>> {
  try {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    // Build WHERE conditions
    const whereConditions = [];
    if (options?.status) {
      whereConditions.push(eq(ideas.status, options.status));
    }
    if (options?.featured !== undefined) {
      const featuredBool = options.featured === 'true';
      whereConditions.push(eq(ideas.featured, featuredBool));
    }
    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    // Count total with filters
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(ideas)
      .where(whereClause);

    // Get paginated results with filters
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
      .where(whereClause)
      .groupBy(ideas.id)
      .orderBy(desc(ideas.featured), desc(ideas.createdAt))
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
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération admin des idées: ${errMsg(error)}`) };
  }
}

export async function getAllEvents(options?: { page?: number; limit?: number }) : Promise<Result<{
  data: (Event & { inscriptionCount: number; unsubscriptionCount: number })[];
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
      .from(events);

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
        unsubscriptionCount: count(unsubscriptions.id),
      })
      .from(events)
      .leftJoin(inscriptions, eq(events.id, inscriptions.eventId))
      .leftJoin(unsubscriptions, eq(events.id, unsubscriptions.eventId))
      .groupBy(events.id)
      .orderBy(desc(events.date))
      .limit(limit)
      .offset(offset);
    
    const toCountNum = (value: unknown): number => (typeof value === 'number' ? value : Number(value) || 0);

    const formattedResult = result.map(row => ({
      ...row,
      inscriptionCount: toCountNum(row.inscriptionCount),
      unsubscriptionCount: toCountNum(row.unsubscriptionCount),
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
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération admin des événements: ${errMsg(error)}`) };
  }
}

export async function updateIdeaStatus(storageCtx: IStorage, id: string, status: string) : Promise<Result<void>> {
  try {
    // Check if idea exists
    const ideaResult = await storageCtx.getIdea(id);
    if (!ideaResult.success) {
      return { success: false, error: ideaResult.error };
    }
    if (!ideaResult.data) {
      return { success: false, error: new NotFoundError("Idée introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(ideas)
        .set({ 
          status,
          updatedAt: sql`NOW()`,
          updatedBy: "admin"
        })
        .where(eq(ideas.id, id));
      
      logger.info('Idea status updated', { ideaId: id, newStatus: status });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du statut de l'idée: ${errMsg(error)}`) };
  }
}

export async function updateIdea(storageCtx: IStorage, id: string, ideaData: { title?: string; description?: string | null; proposedBy?: string; proposedByEmail?: string; createdAt?: string }) : Promise<Result<Idea>> {
  try {
    // Check if idea exists
    const ideaResult = await storageCtx.getIdea(id);
    if (!ideaResult.success) {
      return { success: false, error: ideaResult.error };
    }
    if (!ideaResult.data) {
      return { success: false, error: new NotFoundError("Idée introuvable") };
    }

    // Check for duplicate title if title is being updated
    if (ideaData.title && ideaData.title !== ideaResult.data.title) {
      if (await storageCtx.isDuplicateIdea(ideaData.title)) {
        return { success: false, error: new DuplicateError("Une idée avec ce titre existe déjà") };
      }
    }

    const result = await db.transaction(async (tx) => {
      // Prepare update data with proper date conversion
      const { createdAt: rawCreatedAt, ...restIdeaData } = ideaData;
      const updateData: Partial<typeof ideas.$inferInsert> = {
        ...restIdeaData,
        updatedAt: new Date(),
        updatedBy: "admin",
        ...(rawCreatedAt ? { createdAt: new Date(rawCreatedAt) } : {}),
      };
      
      const [updatedIdea] = await tx
        .update(ideas)
        .set(updateData)
        .where(eq(ideas.id, id))
        .returning();
      if (!updatedIdea) {
        throw new NotFoundError("Idée introuvable");
      }
      
      logger.info('Idea updated', { ideaId: id, title: ideaData.title || 'content modified', updates: Object.keys(ideaData) });
      return updatedIdea;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de l'idée: ${errMsg(error)}`) };
  }
}

export async function toggleIdeaFeatured(storageCtx: IStorage, id: string) : Promise<Result<boolean>> {
  try {
    // Check if idea exists
    const ideaResult = await storageCtx.getIdea(id);
    if (!ideaResult.success) {
      return { success: false, error: ideaResult.error };
    }
    if (!ideaResult.data) {
      return { success: false, error: new NotFoundError("Idée introuvable") };
    }

    const newFeaturedStatus = !ideaResult.data.featured;

    await db.transaction(async (tx) => {
      await tx
        .update(ideas)
        .set({ 
          featured: newFeaturedStatus,
          updatedAt: sql`NOW()`,
          updatedBy: "admin"
        })
        .where(eq(ideas.id, id));
      
      logger.info('Idea featured status updated', { ideaId: id, featured: newFeaturedStatus });
    });

    return { success: true, data: newFeaturedStatus };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du featured de l'idée: ${errMsg(error)}`) };
  }
}
