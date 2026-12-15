// @rbw-module komuno:server/storage/repo-06
// @rbw-role Sous-module repository DatabaseStorage (lot 6/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type EventSponsorship,
  type IdeaPatronProposal,
  type InsertEventSponsorship,
  type InsertMember,
  type Member,
  NotFoundError,
  type Result,
  eventSponsorships,
  ideaPatronProposals,
  members,
  patrons,
  updateEventSponsorshipSchema,
  updateIdeaPatronProposalSchema,
} from "../../shared/schema";
import { z } from "zod";
import { db } from "../db";
import { eq, desc, and, sql, or } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg, toDateOnly } from "./storage-helpers";
import { type PublicEventSponsorship } from "./storage.interface";

export async function getPatronProposals(patronId: string) : Promise<Result<IdeaPatronProposal[]>> {
  try {
    logger.debug('Patron proposals retrieved', { patronId });
    const proposals = await db
      .select()
      .from(ideaPatronProposals)
      .where(eq(ideaPatronProposals.patronId, patronId))
      .orderBy(desc(ideaPatronProposals.proposedAt));
    
    return { success: true, data: proposals };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des propositions du mécène: ${errMsg(error)}`) };
  }
}

export async function updateIdeaPatronProposal(id: string, data: z.infer<typeof updateIdeaPatronProposalSchema>) : Promise<Result<IdeaPatronProposal>> {
  try {
    const [existingProposal] = await db
      .select()
      .from(ideaPatronProposals)
      .where(eq(ideaPatronProposals.id, id));

    if (!existingProposal) {
      return { success: false, error: new NotFoundError("Proposition introuvable") };
    }

    const [updatedProposal] = await db
      .update(ideaPatronProposals)
      .set({ 
        ...data,
        updatedAt: new Date() 
      })
      .where(eq(ideaPatronProposals.id, id))
      .returning();
    if (!updatedProposal) {
      return { success: false, error: new NotFoundError("Proposition introuvable") };
    }

    logger.info('Idea-patron proposal updated', { proposalId: id, newStatus: data.status || 'unchanged', updates: Object.keys(data) });
    return { success: true, data: updatedProposal };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la proposition: ${errMsg(error)}`) };
  }
}

export async function deleteIdeaPatronProposal(id: string) : Promise<Result<void>> {
  try {
    const [proposal] = await db
      .select()
      .from(ideaPatronProposals)
      .where(eq(ideaPatronProposals.id, id));

    if (!proposal) {
      return { success: false, error: new NotFoundError("Proposition introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(ideaPatronProposals).where(eq(ideaPatronProposals.id, id));
      logger.info('Idea-patron proposal deleted', { proposalId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la proposition: ${errMsg(error)}`) };
  }
}

export async function createEventSponsorship(sponsorship: InsertEventSponsorship) : Promise<Result<EventSponsorship>> {
  try {
    // Build sponsorshipData without undefined/null fields
    const sponsorshipData: typeof eventSponsorships.$inferInsert = {
      eventId: sponsorship.eventId,
      patronId: sponsorship.patronId,
      level: sponsorship.level,
      amount: sponsorship.amount,
      proposedByAdminEmail: sponsorship.proposedByAdminEmail,
    };

    // Add optional fields only if they're provided and not null
    if (sponsorship.benefits) {
      sponsorshipData.benefits = sponsorship.benefits;
    }
    if (sponsorship.isPubliclyVisible !== undefined) {
      sponsorshipData.isPubliclyVisible = sponsorship.isPubliclyVisible;
    }
    if (sponsorship.status) {
      sponsorshipData.status = sponsorship.status;
    }
    if (sponsorship.logoUrl) {
      sponsorshipData.logoUrl = sponsorship.logoUrl;
    }
    if (sponsorship.websiteUrl) {
      sponsorshipData.websiteUrl = sponsorship.websiteUrl;
    }
    if (sponsorship.confirmedAt) {
      sponsorshipData.confirmedAt = new Date(sponsorship.confirmedAt);
    }

    const [newSponsorship] = await db
      .insert(eventSponsorships)
      .values(sponsorshipData)
      .returning();
    if (!newSponsorship) {
      return { success: false, error: new DatabaseError("Erreur lors de la création du sponsoring: ligne non retournée") };
    }

    logger.info('Event sponsorship created', {
      sponsorshipId: newSponsorship.id,
      eventId: newSponsorship.eventId,
      patronId: newSponsorship.patronId,
      level: newSponsorship.level,
      amount: newSponsorship.amount
    });
    return { success: true, data: newSponsorship };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création du sponsoring: ${errMsg(error)}`) };
  }
}

export async function getEventSponsorships(eventId: string) : Promise<Result<EventSponsorship[]>> {
  try {
    const sponsorships = await db
      .select()
      .from(eventSponsorships)
      .where(eq(eventSponsorships.eventId, eventId))
      .orderBy(desc(eventSponsorships.createdAt));
    
    logger.debug('Event sponsorships retrieved', { eventId, count: sponsorships.length });
    return { success: true, data: sponsorships };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des sponsorings de l'événement: ${errMsg(error)}`) };
  }
}

export async function getPublicEventSponsorships(eventId: string) : Promise<Result<PublicEventSponsorship[]>> {
  try {
    const sponsorships = await db
      .select({
        id: eventSponsorships.id,
        eventId: eventSponsorships.eventId,
        patronId: eventSponsorships.patronId,
        level: eventSponsorships.level,
        amount: eventSponsorships.amount,
        benefits: eventSponsorships.benefits,
        isPubliclyVisible: eventSponsorships.isPubliclyVisible,
        status: eventSponsorships.status,
        logoUrl: eventSponsorships.logoUrl,
        websiteUrl: eventSponsorships.websiteUrl,
        proposedByAdminEmail: eventSponsorships.proposedByAdminEmail,
        confirmedAt: eventSponsorships.confirmedAt,
        createdAt: eventSponsorships.createdAt,
        updatedAt: eventSponsorships.updatedAt,
        patronFirstName: patrons.firstName,
        patronLastName: patrons.lastName,
        patronCompany: patrons.company,
      })
      .from(eventSponsorships)
      .innerJoin(patrons, eq(eventSponsorships.patronId, patrons.id))
      .where(
        and(
          eq(eventSponsorships.eventId, eventId),
          eq(eventSponsorships.isPubliclyVisible, true),
          or(
            eq(eventSponsorships.status, 'confirmed'),
            eq(eventSponsorships.status, 'completed')
          )
        )
      )
      .orderBy(
        sql`CASE ${eventSponsorships.level}
          WHEN 'platinum' THEN 1
          WHEN 'gold' THEN 2
          WHEN 'silver' THEN 3
          WHEN 'bronze' THEN 4
          WHEN 'partner' THEN 5
          ELSE 6
        END`
      );
    
    logger.debug('Public event sponsorships retrieved', { eventId, count: sponsorships.length });
    return { success: true, data: sponsorships };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des sponsorings publics de l'événement: ${errMsg(error)}`) };
  }
}

export async function getPatronSponsorships(patronId: string) : Promise<Result<EventSponsorship[]>> {
  try {
    const sponsorships = await db
      .select()
      .from(eventSponsorships)
      .where(eq(eventSponsorships.patronId, patronId))
      .orderBy(desc(eventSponsorships.createdAt));
    
    logger.debug('Patron sponsorships retrieved', { patronId, count: sponsorships.length });
    return { success: true, data: sponsorships };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des sponsorings du mécène: ${errMsg(error)}`) };
  }
}

export async function getAllSponsorships() : Promise<Result<EventSponsorship[]>> {
  try {
    const sponsorships = await db
      .select()
      .from(eventSponsorships)
      .orderBy(desc(eventSponsorships.createdAt));
    
    logger.debug('All sponsorships retrieved', { count: sponsorships.length });
    return { success: true, data: sponsorships };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des sponsorings: ${errMsg(error)}`) };
  }
}

export async function updateEventSponsorship(id: string, data: z.infer<typeof updateEventSponsorshipSchema>) : Promise<Result<EventSponsorship>> {
  try {
    const [existingSponsorship] = await db
      .select()
      .from(eventSponsorships)
      .where(eq(eventSponsorships.id, id));

    if (!existingSponsorship) {
      return { success: false, error: new NotFoundError("Sponsoring introuvable") };
    }

    const updateData: Partial<typeof eventSponsorships.$inferInsert> = {};
    if (data.level !== undefined) updateData.level = data.level;
    if (data.amount !== undefined) updateData.amount = data.amount;
    if (data.benefits !== undefined) updateData.benefits = data.benefits;
    if (data.isPubliclyVisible !== undefined) updateData.isPubliclyVisible = data.isPubliclyVisible;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.logoUrl !== undefined) updateData.logoUrl = data.logoUrl;
    if (data.websiteUrl !== undefined) updateData.websiteUrl = data.websiteUrl;
    if (data.confirmedAt !== undefined) {
      updateData.confirmedAt = data.confirmedAt ? new Date(data.confirmedAt) : null;
    }

    const [updatedSponsorship] = await db
      .update(eventSponsorships)
      .set(updateData)
      .where(eq(eventSponsorships.id, id))
      .returning();
    if (!updatedSponsorship) {
      return { success: false, error: new NotFoundError("Sponsoring introuvable") };
    }

    logger.info('Event sponsorship updated', { sponsorshipId: id, updates: Object.keys(data) });
    return { success: true, data: updatedSponsorship };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du sponsoring: ${errMsg(error)}`) };
  }
}

export async function deleteEventSponsorship(id: string) : Promise<Result<void>> {
  try {
    const [sponsorship] = await db
      .select()
      .from(eventSponsorships)
      .where(eq(eventSponsorships.id, id));

    if (!sponsorship) {
      return { success: false, error: new NotFoundError("Sponsoring introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(eventSponsorships).where(eq(eventSponsorships.id, id));
      logger.info('Event sponsorship deleted', { sponsorshipId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du sponsoring: ${errMsg(error)}`) };
  }
}

export async function getSponsorshipStats() : Promise<Result<{
  totalSponsorships: number;
  totalAmount: number;
  sponsorshipsByLevel: { level: string; count: number; totalAmount: number }[];
  sponsorshipsByStatus: { status: string; count: number }[];
}>> {
  try {
    const allSponsorships = await db
      .select()
      .from(eventSponsorships);

    const totalSponsorships = allSponsorships.length;
    const totalAmount = allSponsorships.reduce((sum, s) => sum + s.amount, 0);

    // Group by level
    const levelMap = new Map<string, { count: number; totalAmount: number }>();
    allSponsorships.forEach(s => {
      const current = levelMap.get(s.level) || { count: 0, totalAmount: 0 };
      levelMap.set(s.level, {
        count: current.count + 1,
        totalAmount: current.totalAmount + s.amount
      });
    });
    const sponsorshipsByLevel = Array.from(levelMap.entries()).map(([level, stats]) => ({
      level,
      ...stats
    }));

    // Group by status
    const statusMap = new Map<string, number>();
    allSponsorships.forEach(s => {
      statusMap.set(s.status, (statusMap.get(s.status) || 0) + 1);
    });
    const sponsorshipsByStatus = Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count
    }));

    logger.debug('Sponsorship stats calculated', { totalSponsorships, totalAmount });
    return {
      success: true,
      data: {
        totalSponsorships,
        totalAmount,
        sponsorshipsByLevel,
        sponsorshipsByStatus
      }
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des statistiques de sponsoring: ${errMsg(error)}`) };
  }
}

export async function createOrUpdateMember(memberData: Partial<InsertMember> & { email: string; createdBy?: string; assignedTo?: string }) : Promise<Result<Member>> {
  try {
    const [existingMember] = await db
      .select()
      .from(members)
      .where(eq(members.email, memberData.email));

    const now = new Date();

    if (existingMember) {
      const updateData: Partial<typeof members.$inferInsert> = {
        lastActivityAt: now,
        updatedAt: now
      };

      if (memberData.firstName !== undefined) updateData.firstName = memberData.firstName;
      if (memberData.lastName !== undefined) updateData.lastName = memberData.lastName;
      if (memberData.company !== undefined) updateData.company = memberData.company;
      if (memberData.department !== undefined) updateData.department = memberData.department;
      if (memberData.city !== undefined) updateData.city = memberData.city;
      if (memberData.postalCode !== undefined) updateData.postalCode = memberData.postalCode;
      if (memberData.prospectionStatus !== undefined) updateData.prospectionStatus = memberData.prospectionStatus;
      if (memberData.soncasProfile !== undefined) updateData.soncasProfile = memberData.soncasProfile;
      if (memberData.assignedTo !== undefined) updateData.assignedTo = memberData.assignedTo;
      if (memberData.firstContactDate !== undefined) updateData.firstContactDate = toDateOnly(memberData.firstContactDate);
      if (memberData.meetingDate !== undefined) updateData.meetingDate = toDateOnly(memberData.meetingDate);
      if (memberData.sector !== undefined) updateData.sector = memberData.sector;
      if (memberData.phone !== undefined) updateData.phone = memberData.phone;
      if (memberData.role !== undefined) updateData.role = memberData.role;
      if (memberData.cjdRole !== undefined) updateData.cjdRole = memberData.cjdRole;

      const [updatedMember] = await db
        .update(members)
        .set(updateData)
        .where(eq(members.email, memberData.email))
        .returning();
      if (!updatedMember) {
        return { success: false, error: new NotFoundError("Membre introuvable") };
      }

      logger.info('Member updated', { email: memberData.email, updates: Object.keys(memberData) });
      return { success: true, data: updatedMember };
    } else {
      const newMemberData = {
        email: memberData.email,
        firstName: memberData.firstName || '',
        lastName: memberData.lastName || '',
        company: memberData.company,
        department: memberData.department,
        city: memberData.city,
        postalCode: memberData.postalCode,
        status: memberData.status || 'active',
        prospectionStatus: memberData.prospectionStatus,
        soncasProfile: memberData.soncasProfile,
        createdBy: memberData.createdBy,
        assignedTo: memberData.assignedTo ?? memberData.createdBy,
        firstContactDate: toDateOnly(memberData.firstContactDate),
        meetingDate: toDateOnly(memberData.meetingDate),
        sector: memberData.sector,
        phone: memberData.phone,
        role: memberData.role,
        cjdRole: memberData.cjdRole,
        notes: memberData.notes,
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
        return { success: false, error: new DatabaseError("Erreur lors de la création du membre: ligne non retournée") };
      }

      logger.info('Member created', { email: memberData.email, name: `${memberData.firstName ?? ''} ${memberData.lastName ?? ''}` });
      return { success: true, data: newMember };
    }
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création/mise à jour du membre: ${errMsg(error)}`) };
  }
}
