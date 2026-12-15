// @rbw-module komuno:server/storage/repo-05
// @rbw-role Sous-module repository DatabaseStorage (lot 5/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  DuplicateError,
  type IdeaPatronProposal,
  type InsertIdeaPatronProposal,
  type InsertPatronDonation,
  type InsertPatronUpdate,
  NotFoundError,
  type Patron,
  type PatronDonation,
  type PatronUpdate,
  type Result,
  ideaPatronProposals,
  members,
  patronDonations,
  patronUpdates,
  patrons,
  updatePatronSchema,
} from "../../shared/schema";
import { z } from "zod";
import { db } from "../db";
import { eq, desc, and, sql, or, ilike, type SQL } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function getPatrons(options?: { 
  page?: number; 
  limit?: number;
  status?: string;
  search?: string;
  projection?: 'list' | 'directory';
}) : Promise<Result<{
  data: (Partial<Patron> & { referrer?: { id: string; firstName: string; lastName: string; email: string; company: string | null } | null })[];
  total: number;
  page: number;
  limit: number;
}>> {
  try {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(options?.projection === 'directory' ? 20 : 100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    // Construire les conditions WHERE
    const conditions: SQL[] = [];

    // Filtre par statut
    if (options?.status && options.status !== 'all') {
      conditions.push(eq(patrons.status, options.status));
    }

    // Filtre de recherche textuelle
    if (options?.search && options.search.trim()) {
      const searchTerm = `%${options.search.toLowerCase()}%`;
      const searchOr = or(
        ilike(patrons.firstName, searchTerm),
        ilike(patrons.lastName, searchTerm),
        ilike(patrons.email, searchTerm),
        ilike(patrons.company, searchTerm)
      );
      if (searchOr) conditions.push(searchOr);
    }

    // Construire la clause WHERE
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Count total avec filtres
    const countQuery = db
      .select({ count: sql<number>`count(*)::int` })
      .from(patrons);
    
    const [countResult] = whereClause 
      ? await countQuery.where(whereClause)
      : await countQuery;

    logger.debug('Patrons retrieved', { limit, offset, page, filters: { status: options?.status, search: options?.search } });
    
    // La recherche réseau ne reçoit que les quatre champs utiles.
    const directoryQuery = db
      .select({
        email: patrons.email,
        firstName: patrons.firstName,
        lastName: patrons.lastName,
        company: patrons.company,
      })
      .from(patrons)
      .orderBy(desc(patrons.createdAt))
      .limit(limit)
      .offset(offset);

    const fullQuery = db
      .select({
        id: patrons.id,
        firstName: patrons.firstName,
        lastName: patrons.lastName,
        role: patrons.role,
        company: patrons.company,
        phone: patrons.phone,
        email: patrons.email,
        notes: patrons.notes,
        status: patrons.status,
        referrerId: patrons.referrerId,
        createdAt: patrons.createdAt,
        updatedAt: patrons.updatedAt,
        createdBy: patrons.createdBy,
        referrer: {
          id: members.id,
          firstName: members.firstName,
          lastName: members.lastName,
          email: members.email,
          company: members.company,
        }
      })
      .from(patrons)
      .leftJoin(members, eq(patrons.referrerId, members.id))
      .orderBy(desc(patrons.createdAt))
      .limit(limit)
      .offset(offset);

    const selectedQuery = options?.projection === 'directory' ? directoryQuery : fullQuery;
    const patronsList = whereClause
      ? await selectedQuery.where(whereClause)
      : await selectedQuery;
    
    return { 
      success: true, 
      data: {
        data: patronsList,
        total: countResult?.count ?? 0,
        page,
        limit
      }
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des mécènes: ${errMsg(error)}`) };
  }
}

export async function getPatronById(id: string) : Promise<Result<(Patron & { referrer?: { id: string; firstName: string; lastName: string; email: string; company: string | null } | null }) | null>> {
  try {
    logger.debug('Patron retrieved by ID', { patronId: id });
    const [patron] = await db
      .select({
        id: patrons.id,
        firstName: patrons.firstName,
        lastName: patrons.lastName,
        role: patrons.role,
        company: patrons.company,
        phone: patrons.phone,
        email: patrons.email,
        city: patrons.city,
        department: patrons.department,
        postalCode: patrons.postalCode,
        sector: patrons.sector,
        notes: patrons.notes,
        status: patrons.status,
        referrerId: patrons.referrerId,
        createdAt: patrons.createdAt,
        updatedAt: patrons.updatedAt,
        createdBy: patrons.createdBy,
        referrer: {
          id: members.id,
          firstName: members.firstName,
          lastName: members.lastName,
          email: members.email,
          company: members.company,
        }
      })
      .from(patrons)
      .leftJoin(members, eq(patrons.referrerId, members.id))
      .where(eq(patrons.id, id));
    
    return { success: true, data: patron || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du mécène: ${errMsg(error)}`) };
  }
}

export async function getPatronByEmail(email: string) : Promise<Result<Patron | null>> {
  try {
    logger.debug('Patron retrieved by email', { email });
    const [patron] = await db
      .select()
      .from(patrons)
      .where(sql`lower(${patrons.email}) = lower(${email})`);
    
    return { success: true, data: patron || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du mécène par email: ${errMsg(error)}`) };
  }
}

export async function updatePatron(storageCtx: IStorage, id: string, data: z.infer<typeof updatePatronSchema>) : Promise<Result<Patron>> {
  try {
    const patronResult = await storageCtx.getPatronById(id);
    if (!patronResult.success) {
      return { success: false, error: patronResult.error };
    }
    if (!patronResult.data) {
      return { success: false, error: new NotFoundError("Mécène introuvable") };
    }

    const [updatedPatron] = await db
      .update(patrons)
      .set({ 
        ...data,
        updatedAt: new Date() 
      })
      .where(eq(patrons.id, id))
      .returning();
    if (!updatedPatron) {
      return { success: false, error: new NotFoundError("Mécène introuvable") };
    }

    logger.info('Patron updated', { patronId: id, updates: Object.keys(data) });
    return { success: true, data: updatedPatron };
  } catch (error: unknown) {
    const pgErr = typeof error === 'object' && error !== null ? (error as { code?: unknown; constraint?: unknown }) : {};
    if (pgErr.code === '23505' && pgErr.constraint === 'patrons_email_unique') {
      return { success: false, error: new DuplicateError("Un mécène avec cet email existe déjà") };
    }
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du mécène: ${errMsg(error)}`) };
  }
}

export async function deletePatron(storageCtx: IStorage, id: string) : Promise<Result<void>> {
  try {
    const patronResult = await storageCtx.getPatronById(id);
    if (!patronResult.success) {
      return { success: false, error: patronResult.error };
    }
    if (!patronResult.data) {
      return { success: false, error: new NotFoundError("Mécène introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(patrons).where(eq(patrons.id, id));
      logger.info('Patron deleted with cascade', { patronId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du mécène: ${errMsg(error)}`) };
  }
}

export async function createPatronDonation(donation: InsertPatronDonation) : Promise<Result<PatronDonation>> {
  try {
    const donationData = {
      patronId: donation.patronId,
      amount: donation.amount ?? 0,
      occasion: donation.occasion ?? '',
      recordedBy: donation.recordedBy,
      donatedAt: new Date(donation.donatedAt),
    };

    const [newDonation] = await db
      .insert(patronDonations)
      .values(donationData)
      .returning();
    if (!newDonation) {
      return { success: false, error: new DatabaseError("Erreur lors de la création du don: ligne non retournée") };
    }
    
    logger.info('Patron donation created', { donationId: newDonation.id, patronId: newDonation.patronId, amount: newDonation.amount, occasion: newDonation.occasion });
    return { success: true, data: newDonation };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création du don: ${errMsg(error)}`) };
  }
}

export async function getPatronDonations(patronId: string) : Promise<Result<PatronDonation[]>> {
  try {
    logger.debug('Patron donations retrieved', { patronId });
    const donations = await db
      .select()
      .from(patronDonations)
      .where(eq(patronDonations.patronId, patronId))
      .orderBy(desc(patronDonations.donatedAt));
    
    return { success: true, data: donations };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des dons du mécène: ${errMsg(error)}`) };
  }
}

export async function getAllDonations() : Promise<Result<PatronDonation[]>> {
  try {
    logger.debug('All donations retrieved');
    const donations = await db
      .select()
      .from(patronDonations)
      .orderBy(desc(patronDonations.donatedAt));
    
    return { success: true, data: donations };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des dons: ${errMsg(error)}`) };
  }
}

export async function updatePatronDonation(id: string, data: Partial<InsertPatronDonation>) : Promise<Result<PatronDonation>> {
  try {
    const [existingDonation] = await db
      .select()
      .from(patronDonations)
      .where(eq(patronDonations.id, id));

    if (!existingDonation) {
      return { success: false, error: new NotFoundError("Don introuvable") };
    }

    const updateData: Partial<typeof patronDonations.$inferInsert> = {};
    if (data.patronId !== undefined) updateData.patronId = data.patronId;
    if (data.amount !== undefined) updateData.amount = data.amount;
    if (data.occasion !== undefined) updateData.occasion = data.occasion;
    if (data.recordedBy !== undefined) updateData.recordedBy = data.recordedBy;
    if (data.donatedAt !== undefined) updateData.donatedAt = new Date(data.donatedAt);

    const [updatedDonation] = await db
      .update(patronDonations)
      .set(updateData)
      .where(eq(patronDonations.id, id))
      .returning();
    if (!updatedDonation) {
      return { success: false, error: new NotFoundError("Don introuvable") };
    }

    logger.info('Patron donation updated', { donationId: id, updates: Object.keys(data) });
    return { success: true, data: updatedDonation };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du don: ${errMsg(error)}`) };
  }
}

export async function deletePatronDonation(id: string) : Promise<Result<void>> {
  try {
    const [donation] = await db
      .select()
      .from(patronDonations)
      .where(eq(patronDonations.id, id));

    if (!donation) {
      return { success: false, error: new NotFoundError("Don introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(patronDonations).where(eq(patronDonations.id, id));
      logger.info('Patron donation deleted', { donationId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du don: ${errMsg(error)}`) };
  }
}

export async function createPatronUpdate(update: InsertPatronUpdate) : Promise<Result<PatronUpdate>> {
  try {
    const [newUpdate] = await db
      .insert(patronUpdates)
      .values({ ...update, createdBy: update.createdBy ?? 'admin' })
      .returning();
    if (!newUpdate) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de l'actualité: ligne non retournée") };
    }
    
    logger.info('Patron update created', { updateId: newUpdate.id, patronId: newUpdate.patronId, type: newUpdate.type, subject: newUpdate.subject });
    return { success: true, data: newUpdate };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'actualité: ${errMsg(error)}`) };
  }
}

export async function getPatronUpdates(patronId: string) : Promise<Result<PatronUpdate[]>> {
  try {
    logger.debug('Patron updates retrieved', { patronId });
    const updates = await db
      .select()
      .from(patronUpdates)
      .where(eq(patronUpdates.patronId, patronId))
      .orderBy(desc(patronUpdates.date), desc(patronUpdates.createdAt));
    
    return { success: true, data: updates };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des actualités du mécène: ${errMsg(error)}`) };
  }
}

export async function updatePatronUpdate(id: string, data: Partial<InsertPatronUpdate>) : Promise<Result<PatronUpdate>> {
  try {
    const [existingUpdate] = await db
      .select()
      .from(patronUpdates)
      .where(eq(patronUpdates.id, id));

    if (!existingUpdate) {
      return { success: false, error: new NotFoundError("Actualité introuvable") };
    }

    const [updatedUpdate] = await db
      .update(patronUpdates)
      .set({ 
        ...data,
        updatedAt: new Date() 
      })
      .where(eq(patronUpdates.id, id))
      .returning();
    if (!updatedUpdate) {
      return { success: false, error: new NotFoundError("Actualité introuvable") };
    }

    logger.info('Patron update updated', { updateId: id, updates: Object.keys(data) });
    return { success: true, data: updatedUpdate };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de l'actualité: ${errMsg(error)}`) };
  }
}

export async function deletePatronUpdate(id: string) : Promise<Result<void>> {
  try {
    const [update] = await db
      .select()
      .from(patronUpdates)
      .where(eq(patronUpdates.id, id));

    if (!update) {
      return { success: false, error: new NotFoundError("Actualité introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(patronUpdates).where(eq(patronUpdates.id, id));
      logger.info('Patron update deleted', { updateId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de l'actualité: ${errMsg(error)}`) };
  }
}

export async function createIdeaPatronProposal(proposal: InsertIdeaPatronProposal) : Promise<Result<IdeaPatronProposal>> {
  try {
    const [newProposal] = await db
      .insert(ideaPatronProposals)
      .values(proposal)
      .returning();
    if (!newProposal) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de la proposition: ligne non retournée") };
    }
    
    logger.info('Idea-patron proposal created', { proposalId: newProposal.id, ideaId: newProposal.ideaId, patronId: newProposal.patronId });
    return { success: true, data: newProposal };
  } catch (error: unknown) {
    const pgErr = typeof error === 'object' && error !== null ? (error as { code?: unknown; constraint?: unknown }) : {};
    if (pgErr.code === '23505' && pgErr.constraint === 'idea_patron_proposals_idea_id_patron_id_unique') {
      return { success: false, error: new DuplicateError("Une proposition existe déjà pour ce mécène et cette idée") };
    }
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la proposition: ${errMsg(error)}`) };
  }
}

export async function getIdeaPatronProposals(ideaId: string) : Promise<Result<IdeaPatronProposal[]>> {
  try {
    logger.debug('Idea patron proposals retrieved', { ideaId });
    const proposals = await db
      .select()
      .from(ideaPatronProposals)
      .where(eq(ideaPatronProposals.ideaId, ideaId))
      .orderBy(desc(ideaPatronProposals.proposedAt));
    
    return { success: true, data: proposals };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des propositions de l'idée: ${errMsg(error)}`) };
  }
}
