// @rbw-module komuno:server/storage/repo-02
// @rbw-role Sous-module repository DatabaseStorage (lot 2/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  DuplicateError,
  type Event,
  type Inscription,
  type InsertEvent,
  type InsertInscription,
  type InsertUnsubscription,
  NotFoundError,
  type Result,
  type Unsubscription,
  ValidationError,
  type Vote,
  events,
  inscriptions,
  unsubscriptions,
  votes,
} from "../../shared/schema";
import { db } from "../db";
import { eq, desc, and, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";
import { type IStorage } from "./storage.interface";

export async function getEvent(id: string) : Promise<Result<Event | null>> {
  try {
    const [event] = await db.select().from(events).where(eq(events.id, id));
    return { success: true, data: event || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de l'événement: ${errMsg(error)}`) };
  }
}

export async function isDuplicateEvent(title: string, date: Date) : Promise<boolean> {
  try {
    const [existing] = await db
      .select({ id: events.id })
      .from(events)
      .where(and(
        eq(events.title, title),
        eq(events.date, sql`${date.toISOString()}::timestamp`)
      ))
      .limit(1);
    return !!existing;
  } catch (error) {
    logger.error('Duplicate event check failed', { title, date, error });
    return false; // Fail safe - allow creation
  }
}

export async function createEvent(storageCtx: IStorage, event: InsertEvent) : Promise<Result<Event>> {
  try {
    // Convert date string to Date object
    const eventDate = new Date(event.date);
    
    // Business validation: Check for duplicate event (same title and date)
    if (await storageCtx.isDuplicateEvent(event.title, eventDate)) {
      return { success: false, error: new DuplicateError("Un événement avec ce titre et cette date existe déjà") };
    }

    // Validate date is in the future
    if (eventDate <= new Date()) {
      return { success: false, error: new ValidationError("La date de l'événement doit être dans le futur") };
    }

    // Prepare data with proper date conversion
    const eventData = {
      ...event,
      date: eventDate
    };

    const result = await db.transaction(async (tx) => {
      const [newEvent] = await tx
        .insert(events)
        .values([eventData])
        .returning();
      if (!newEvent) {
        throw new DatabaseError("Erreur lors de la création de l'événement: ligne non retournée");
      }
      
      logger.info('Event created', { eventId: newEvent.id, title: newEvent.title, date: newEvent.date });
      return newEvent;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'événement: ${errMsg(error)}`) };
  }
}

export async function createEventWithInscriptions(storageCtx: IStorage, 
  event: InsertEvent, 
  initialInscriptions: Omit<InsertInscription, 'eventId'>[]
) : Promise<Result<{ event: Event; inscriptions: Inscription[] }>> {
  try {
    // Convert date string to Date object
    const eventDate = new Date(event.date);
    
    // Business validation: Check for duplicate event (same title and date)
    if (await storageCtx.isDuplicateEvent(event.title, eventDate)) {
      return { success: false, error: new DuplicateError("Un événement avec ce titre et cette date existe déjà") };
    }

    // Validate date is in the future
    if (eventDate <= new Date()) {
      return { success: false, error: new ValidationError("La date de l'événement doit être dans le futur") };
    }

    // Validate max participants limit if set
    if (event.maxParticipants && initialInscriptions.length > event.maxParticipants) {
      return { 
        success: false, 
        error: new ValidationError(`Le nombre d'inscriptions initiales (${initialInscriptions.length}) dépasse la limite de participants (${event.maxParticipants})`) 
      };
    }

    // Check for duplicate emails in initial inscriptions
    const emails = initialInscriptions.map(i => i.email.toLowerCase());
    const uniqueEmails = new Set(emails);
    if (emails.length !== uniqueEmails.size) {
      return { 
        success: false, 
        error: new ValidationError("Les inscriptions initiales contiennent des emails en double") 
      };
    }

    // Prepare data with proper date conversion
    const eventData = {
      ...event,
      date: eventDate
    };

    // Transaction for atomic operation - either all succeeds or all fails
    const result = await db.transaction(async (tx) => {
      // 1. Create the event
      const [newEvent] = await tx
        .insert(events)
        .values([eventData])
        .returning();
      if (!newEvent) {
        throw new DatabaseError("Erreur lors de la création de l'événement: ligne non retournée");
      }
      
      logger.info('Event created with transaction', { eventId: newEvent.id, title: newEvent.title });

      // 2. Create all initial inscriptions
      const createdInscriptions: Inscription[] = [];
      
      if (initialInscriptions.length > 0) {
        // Add eventId to each inscription
        const inscriptionsWithEventId = initialInscriptions.map(inscription => ({
          ...inscription,
          eventId: newEvent.id
        }));

        const newInscriptions = await tx
          .insert(inscriptions)
          .values(inscriptionsWithEventId)
          .returning();
        
        createdInscriptions.push(...newInscriptions);
        
        logger.info('Initial inscriptions created', { 
          eventId: newEvent.id, 
          count: newInscriptions.length 
        });
      }

      return { event: newEvent, inscriptions: createdInscriptions };
    });

    logger.info('Event with inscriptions created successfully', { 
      eventId: result.event.id, 
      inscriptionsCount: result.inscriptions.length 
    });

    return { success: true, data: result };
  } catch (error) {
    logger.error('Event with inscriptions creation failed', { error });
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'événement avec inscriptions: ${errMsg(error)}`) };
  }
}

export async function updateEvent(storageCtx: IStorage, id: string, eventData: Partial<InsertEvent>) : Promise<Result<Event>> {
  try {
    logger.info('UpdateEvent called', { id, eventData });
    
    // Check if event exists
    const eventResult = await storageCtx.getEvent(id);
    if (!eventResult.success) {
      logger.error('UpdateEvent: getEvent failed', { error: eventResult.error });
      return { success: false, error: eventResult.error };
    }
    if (!eventResult.data) {
      logger.error('UpdateEvent: event not found', { id });
      return { success: false, error: new NotFoundError("Événement introuvable") };
    }

    // Validate date if being updated
    if (eventData.date && new Date(eventData.date) <= new Date()) {
      logger.error('UpdateEvent: date validation failed', { date: eventData.date });
      return { success: false, error: new ValidationError("La date de l'événement doit être dans le futur") };
    }

    const result = await db.transaction(async (tx) => {
      const { date: rawDate, ...restEventData } = eventData;
      const formattedData: Partial<typeof events.$inferInsert> = {
        ...restEventData,
        updatedAt: new Date(),
        updatedBy: "admin",
        ...(rawDate ? { date: new Date(rawDate) } : {}),
      };
      
      logger.info('UpdateEvent: executing update', { id, formattedData });
      
      const [updatedEvent] = await tx
        .update(events)
        .set(formattedData)
        .where(eq(events.id, id))
        .returning();
      
      logger.info('UpdateEvent: update returned', { updatedEvent });
      
      if (!updatedEvent) {
        throw new Error("Aucune ligne mise à jour");
      }
      
      return updatedEvent;
    });

    logger.info('Event updated successfully', { eventId: id, updates: Object.keys(eventData) });
    return { success: true, data: result };
  } catch (error) {
    logger.error('UpdateEvent failed with exception', { error, message: String(error) });
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de l'événement: ${errMsg(error)}`) };
  }
}

export async function deleteEvent(storageCtx: IStorage, id: string) : Promise<Result<void>> {
  try {
    // Check if event exists
    const eventResult = await storageCtx.getEvent(id);
    if (!eventResult.success) {
      return { success: false, error: eventResult.error };
    }
    if (!eventResult.data) {
      return { success: false, error: new NotFoundError("Événement introuvable") };
    }

    // Transaction for atomic deletion (cascade will handle inscriptions)
    await db.transaction(async (tx) => {
      await tx.delete(events).where(eq(events.id, id));
      logger.info('Event deleted', { eventId: id });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de l'événement: ${errMsg(error)}`) };
  }
}

export async function getEventInscriptions(eventId: string) : Promise<Result<Inscription[]>> {
  try {
    const inscriptionsList = await db.select().from(inscriptions)
      .where(eq(inscriptions.eventId, eventId))
      .orderBy(desc(inscriptions.createdAt));
    return { success: true, data: inscriptionsList };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des inscriptions: ${errMsg(error)}`) };
  }
}

export async function getIdeaVotes(ideaId: string) : Promise<Result<Vote[]>> {
  try {
    const votesList = await db.select().from(votes)
      .where(eq(votes.ideaId, ideaId))
      .orderBy(desc(votes.createdAt));
    return { success: true, data: votesList };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des votes: ${errMsg(error)}`) };
  }
}

export async function createInscription(storageCtx: IStorage, inscription: InsertInscription) : Promise<Result<Inscription>> {
  try {
    // Business validation: Check for duplicate registration
    if (await storageCtx.hasUserRegistered(inscription.eventId, inscription.email)) {
      return { success: false, error: new DuplicateError("Vous êtes déjà inscrit à cet événement") };
    }

    // Check if event exists
    const eventResult = await storageCtx.getEvent(inscription.eventId);
    if (!eventResult.success) {
      return { success: false, error: eventResult.error };
    }
    if (!eventResult.data) {
      return { success: false, error: new NotFoundError("Événement introuvable") };
    }

    // Check participant limit if set
    if (eventResult.data.maxParticipants) {
      const currentInscriptionsResult = await storageCtx.getEventInscriptions(inscription.eventId);
      if (currentInscriptionsResult.success) {
        const currentCount = currentInscriptionsResult.data.length;
        if (currentCount >= eventResult.data.maxParticipants) {
          return { 
            success: false, 
            error: new ValidationError(`L'événement est complet (${eventResult.data.maxParticipants} participants maximum)`) 
          };
        }
      }
    }

    const result = await db.transaction(async (tx) => {
      const [newInscription] = await tx
        .insert(inscriptions)
        .values([inscription])
        .returning();
      if (!newInscription) {
        throw new DatabaseError("Erreur lors de la création de l'inscription: ligne non retournée");
      }
      
      logger.info('Event registration created', { inscriptionId: newInscription.id, eventId: inscription.eventId, name: inscription.name });
      return newInscription;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'inscription: ${errMsg(error)}`) };
  }
}

export async function hasUserRegistered(eventId: string, email: string) : Promise<boolean> {
  const [existingInscription] = await db
    .select()
    .from(inscriptions)
    .where(and(eq(inscriptions.eventId, eventId), eq(inscriptions.email, email)));
  return !!existingInscription;
}

export async function unsubscribeFromEvent(eventId: string, name: string, email: string) : Promise<Result<void>> {
  try {
    // Check if user is registered for this event with exact name and email
    const [inscription] = await db
      .select()
      .from(inscriptions)
      .where(and(
        eq(inscriptions.eventId, eventId), 
        eq(inscriptions.email, email),
        eq(inscriptions.name, name)
      ));

    if (!inscription) {
      return { success: false, error: new NotFoundError("Inscription introuvable avec ce nom et cet email") };
    }

    await db.transaction(async (tx) => {
      await tx
        .delete(inscriptions)
        .where(and(
          eq(inscriptions.eventId, eventId), 
          eq(inscriptions.email, email),
          eq(inscriptions.name, name)
        ));
      logger.info('Event unregistration', { eventId, name, email });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la désinscription: ${errMsg(error)}`) };
  }
}

export async function deleteInscription(inscriptionId: string) : Promise<Result<void>> {
  try {
    // Check if inscription exists
    const [inscription] = await db
      .select()
      .from(inscriptions)
      .where(eq(inscriptions.id, inscriptionId));

    if (!inscription) {
      return { success: false, error: new NotFoundError("Inscription introuvable") };
    }

    await db.transaction(async (tx) => {
      await tx.delete(inscriptions).where(eq(inscriptions.id, inscriptionId));
      logger.info('Event registration deleted', { inscriptionId });
    });

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de l'inscription: ${errMsg(error)}`) };
  }
}

export async function getEventUnsubscriptions(eventId: string) : Promise<Result<Unsubscription[]>> {
  try {
    const result = await db
      .select()
      .from(unsubscriptions)
      .where(eq(unsubscriptions.eventId, eventId))
      .orderBy(desc(unsubscriptions.createdAt));

    logger.debug('Event unsubscriptions retrieved', { eventId, count: result.length });
    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des absences: ${errMsg(error)}`) };
  }
}

export async function createUnsubscription(storageCtx: IStorage, unsubscription: InsertUnsubscription) : Promise<Result<Unsubscription>> {
  try {
    // Check if user has already declared absence for this event
    const [existingUnsubscription] = await db
      .select()
      .from(unsubscriptions)
      .where(and(eq(unsubscriptions.eventId, unsubscription.eventId), eq(unsubscriptions.email, unsubscription.email)));

    if (existingUnsubscription) {
      return { success: false, error: new DuplicateError("Vous avez déjà déclaré votre absence pour cet événement") };
    }

    // Check if event exists
    const eventResult = await storageCtx.getEvent(unsubscription.eventId);
    if (!eventResult.success) {
      return { success: false, error: eventResult.error };
    }
    if (!eventResult.data) {
      return { success: false, error: new NotFoundError("Événement introuvable") };
    }

    const result = await db.transaction(async (tx) => {
      const [newUnsubscription] = await tx
        .insert(unsubscriptions)
        .values([unsubscription])
        .returning();
      if (!newUnsubscription) {
        throw new DatabaseError("Erreur lors de la déclaration d'absence: ligne non retournée");
      }
      
      logger.info('Event unsubscription created', { unsubscriptionId: newUnsubscription.id, eventId: unsubscription.eventId, name: unsubscription.name });
      return newUnsubscription;
    });

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la déclaration d'absence: ${errMsg(error)}`) };
  }
}
