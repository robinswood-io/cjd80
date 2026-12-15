// @rbw-module komuno:server/storage/repo-04
// @rbw-role Sous-module repository DatabaseStorage (lot 4/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type DevelopmentRequest,
  DuplicateError,
  EVENT_STATUS,
  type Event,
  IDEA_STATUS,
  type InsertDevelopmentRequest,
  type InsertPatron,
  NotFoundError,
  type Patron,
  type Result,
  ValidationError,
  developmentRequests,
  events,
  ideas,
  patrons,
} from "../../shared/schema";
import { db, runDbQuery } from "../db";
import { eq, desc, and, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function transformIdeaToEvent(storageCtx: IStorage, ideaId: string) : Promise<Result<Event>> {
  try {
    // Récupérer l'idée source
    const ideaResult = await storageCtx.getIdea(ideaId);
    if (!ideaResult.success) {
      return { success: false, error: ideaResult.error };
    }
    if (!ideaResult.data) {
      return { success: false, error: new NotFoundError("Idée introuvable") };
    }

    const idea = ideaResult.data;

    // Vérifier que l'idée peut être transformée (approuvée ou réalisée)
    if (idea.status !== IDEA_STATUS.APPROVED && idea.status !== IDEA_STATUS.COMPLETED) {
      return { success: false, error: new ValidationError("Seules les idées approuvées ou réalisées peuvent être transformées en événements") };
    }

    // Créer l'événement dans une transaction
    const result = await db.transaction(async (tx) => {
      // Créer l'événement basé sur l'idée
      const eventData = {
        title: `Événement: ${idea.title}`,
        description: idea.description ? 
          `Événement créé à partir de l'idée proposée par ${idea.proposedBy}.\n\n${idea.description}` : 
          `Événement créé à partir de l'idée proposée par ${idea.proposedBy}: "${idea.title}"`,
        // Définir la date à dans 30 jours par défaut
        date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        location: "À définir",
        maxParticipants: null,
        helloAssoLink: null,
        enableExternalRedirect: false,
        externalRedirectUrl: null,
        showInscriptionsCount: true,
        showAvailableSeats: true,
        status: EVENT_STATUS.DRAFT, // Créer en brouillon pour permettre les modifications
        updatedBy: "admin"
      };

      const [newEvent] = await tx
        .insert(events)
        .values([eventData])
        .returning();
      if (!newEvent) {
        throw new DatabaseError("Erreur lors de la création de l'événement: ligne non retournée");
      }

      // Marquer l'idée comme réalisée si elle ne l'est pas déjà
      if (idea.status !== IDEA_STATUS.COMPLETED) {
        await tx
          .update(ideas)
          .set({ 
            status: IDEA_STATUS.COMPLETED,
            updatedAt: sql`NOW()`,
            updatedBy: "admin" 
          })
          .where(eq(ideas.id, ideaId));
      }

      logger.info('Idea transformed to event', { ideaId, eventId: newEvent.id, title: newEvent.title });
      return newEvent;
    });

    return { success: true, data: result };
  } catch (error) {
    logger.error('Idea to event transformation failed', { ideaId, error });
    return { success: false, error: new DatabaseError(`Erreur lors de la transformation de l'idée en événement: ${errMsg(error)}`) };
  }
}

export async function updateEventStatus(storageCtx: IStorage, id: string, status: string) : Promise<Result<void>> {
  try {
    // Check if event exists
    const eventResult = await storageCtx.getEvent(id);
    if (!eventResult.success) {
      return { success: false, error: eventResult.error };
    }
    if (!eventResult.data) {
      return { success: false, error: new NotFoundError("Événement introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(events)
        .set({ 
          status,
          updatedAt: sql`NOW()`,
          updatedBy: "admin"
        })
        .where(eq(events.id, id));
      
      logger.info('Event status updated', { eventId: id, newStatus: status });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du statut de l'événement: ${errMsg(error)}`) };
  }
}

export async function getDevelopmentRequests(filters?: { type?: 'bug' | 'feature'; status?: 'open' | 'in_progress' | 'closed' | 'cancelled' }) : Promise<Result<DevelopmentRequest[]>> {
  try {
    const conditions = [];
    if (filters?.type) {
      conditions.push(eq(developmentRequests.type, filters.type));
    }
    if (filters?.status) {
      conditions.push(eq(developmentRequests.status, filters.status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Utiliser runDbQuery avec profil 'background' - timeout 15s avec retry
    const requests = await runDbQuery(
      async () => {
        const baseQuery = db
          .select()
          .from(developmentRequests)
          .orderBy(desc(developmentRequests.createdAt));

        if (!whereClause) {
          return baseQuery;
        }

        return baseQuery.where(whereClause);
      },
      'background'
    );
    
    logger.debug('Development requests retrieved', { count: requests.length });
    return { success: true, data: requests };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des demandes de développement: ${errMsg(error)}`) };
  }
}

export async function createDevelopmentRequest(request: InsertDevelopmentRequest) : Promise<Result<DevelopmentRequest>> {
  try {
    const result = await db.transaction(async (tx) => {
      const [newRequest] = await tx
        .insert(developmentRequests)
        .values(request)
        .returning();
      if (!newRequest) {
        throw new DatabaseError("Erreur lors de la création de la demande: ligne non retournée");
      }
      
      logger.info('Development request created', { requestId: newRequest.id, title: newRequest.title, requestedBy: request.requestedBy });
      return newRequest;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la demande de développement: ${errMsg(error)}`) };
  }
}

export async function updateDevelopmentRequest(id: string, data: Partial<DevelopmentRequest>) : Promise<Result<DevelopmentRequest>> {
  try {
    // Check if request exists
    const [existingRequest] = await db
      .select()
      .from(developmentRequests)
      .where(eq(developmentRequests.id, id));

    if (!existingRequest) {
      return { success: false, error: new NotFoundError("Demande de développement introuvable") };
    }

    const result = await db.transaction(async (tx) => {
      const [updatedRequest] = await tx
        .update(developmentRequests)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(developmentRequests.id, id))
        .returning();
      if (!updatedRequest) {
        throw new NotFoundError("Demande de développement introuvable");
      }

      logger.info('Development request updated', { requestId: id, updates: Object.keys(data) });
      return updatedRequest;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la demande de développement: ${errMsg(error)}`) };
  }
}

export async function updateDevelopmentRequestStatus(id: string, status: string, adminComment: string | undefined, updatedBy: string) : Promise<Result<DevelopmentRequest>> {
  try {
    // Check if request exists
    const [existingRequest] = await db
      .select()
      .from(developmentRequests)
      .where(eq(developmentRequests.id, id));

    if (!existingRequest) {
      return { success: false, error: new NotFoundError("Demande de développement introuvable") };
    }

    const result = await db.transaction(async (tx) => {
      const [updatedRequest] = await tx
        .update(developmentRequests)
        .set({
          status,
          adminComment,
          lastStatusChangeBy: updatedBy,
          updatedAt: new Date()
        })
        .where(eq(developmentRequests.id, id))
        .returning();
      if (!updatedRequest) {
        throw new NotFoundError("Demande de développement introuvable");
      }

      logger.info('Development request status updated', { requestId: id, newStatus: status, updatedBy });
      return updatedRequest;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du statut de la demande de développement: ${errMsg(error)}`) };
  }
}

export async function deleteDevelopmentRequest(id: string) : Promise<Result<void>> {
  try {
    // Check if request exists
    const [request] = await db
      .select()
      .from(developmentRequests)
      .where(eq(developmentRequests.id, id));

    if (!request) {
      return { success: false, error: new NotFoundError("Demande de développement introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(developmentRequests).where(eq(developmentRequests.id, id));
      logger.info('Development request deleted', { requestId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la demande de développement: ${errMsg(error)}`) };
  }
}

export async function syncDevelopmentRequestWithGithub(id: string, githubData: { issueNumber: number; issueUrl: string; status: string }) : Promise<Result<DevelopmentRequest>> {
  try {
    const result = await db.transaction(async (tx) => {
      const [updatedRequest] = await tx
        .update(developmentRequests)
        .set({
          githubIssueNumber: githubData.issueNumber,
          githubIssueUrl: githubData.issueUrl,
          githubStatus: githubData.status,
          lastSyncedAt: new Date(),
          updatedAt: new Date()
        })
        .where(eq(developmentRequests.id, id))
        .returning();
      if (!updatedRequest) {
        throw new NotFoundError("Demande de développement introuvable");
      }

      logger.info('Development request synced with GitHub', { requestId: id, issueNumber: githubData.issueNumber, issueUrl: githubData.issueUrl });
      return updatedRequest;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la synchronisation avec GitHub: ${errMsg(error)}`) };
  }
}

export async function createPatron(patron: InsertPatron) : Promise<Result<Patron>> {
  try {
    const [newPatron] = await db
      .insert(patrons)
      .values(patron)
      .returning();
    if (!newPatron) {
      return { success: false, error: new DatabaseError("Erreur lors de la création du mécène: ligne non retournée") };
    }
    
    logger.info('Patron created', { patronId: newPatron.id, name: `${newPatron.firstName} ${newPatron.lastName}`, email: newPatron.email });
    return { success: true, data: newPatron };
  } catch (error: unknown) {
    const pgErr = typeof error === 'object' && error !== null ? (error as { code?: unknown; constraint?: unknown }) : {};
    if (pgErr.code === '23505' && pgErr.constraint === 'patrons_email_unique') {
      return { success: false, error: new DuplicateError("Un mécène avec cet email existe déjà") };
    }
    return { success: false, error: new DatabaseError(`Erreur lors de la création du mécène: ${errMsg(error)}`) };
  }
}

export async function proposePatron(data: InsertPatron) : Promise<Result<Patron>> {
  try {
    const existing = await db
      .select()
      .from(patrons)
      .where(eq(patrons.email, data.email))
      .limit(1);

    if (existing.length > 0) {
      logger.warn('Patron already exists', { email: data.email });
      return {
        success: false,
        error: new DuplicateError("Un mécène avec cet email existe déjà"),
      };
    }

    const [newPatron] = await db
      .insert(patrons)
      .values({
        ...data,
        status: "proposed",
      })
      .returning();
    if (!newPatron) {
      return { success: false, error: new DatabaseError("Erreur lors de la proposition du mécène: ligne non retournée") };
    }

    logger.info('Patron proposed', { patronId: newPatron.id, email: data.email });
    return { success: true, data: newPatron };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la proposition du mécène: ${errMsg(error)}`) };
  }
}
