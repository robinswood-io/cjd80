// @rbw-module komuno:server/storage/repo-08
// @rbw-role Sous-module repository DatabaseStorage (lot 8/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  type BrandingConfig,
  DatabaseError,
  DuplicateError,
  type InsertMemberContact,
  type InsertMemberRelation,
  type InsertMemberTag,
  type InsertMemberTagAssignment,
  type InsertMemberTask,
  type MemberContact,
  type MemberOwnershipHistory,
  type MemberRelation,
  type MemberTag,
  type MemberTagAssignment,
  type MemberTask,
  NotFoundError,
  type Result,
  brandingConfig,
  memberContacts,
  memberOwnershipHistory,
  memberRelations,
  memberTagAssignments,
  memberTags,
  memberTasks,
  members,
} from "../../shared/schema";
import { db, runDbQuery } from "../db";
import { eq, desc, and, sql, or, asc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { errMsg } from "./storage-helpers";

export async function createTag(tag: InsertMemberTag) : Promise<Result<MemberTag>> {
  try {
    const [created] = await db.insert(memberTags)
      .values(tag)
      .returning();
    if (!created) {
      return { success: false, error: new DatabaseError('Erreur lors de la création du tag: ligne non retournée') };
    }
    logger.info('Tag créé', { tagId: created.id, name: created.name });
    return { success: true, data: created };
  } catch (error) {
    if (error instanceof Error && error.message.includes('unique')) {
      return { success: false, error: new DuplicateError('Un tag avec ce nom existe déjà') };
    }
    return { success: false, error: new DatabaseError(`Erreur lors de la création du tag: ${errMsg(error)}`) };
  }
}

export async function updateTag(tagId: string, data: Partial<InsertMemberTag>) : Promise<Result<MemberTag>> {
  try {
    const [updated] = await db.update(memberTags)
      .set(data)
      .where(eq(memberTags.id, tagId))
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError('Tag non trouvé') };
    }
    
    logger.info('Tag mis à jour', { tagId, updates: Object.keys(data) });
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du tag: ${errMsg(error)}`) };
  }
}

export async function deleteTag(tagId: string) : Promise<Result<void>> {
  try {
    await db.delete(memberTags).where(eq(memberTags.id, tagId));
    logger.info('Tag supprimé', { tagId });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du tag: ${errMsg(error)}`) };
  }
}

export async function getTagsByMember(memberEmail: string) : Promise<Result<MemberTag[]>> {
  try {
    const tags = await db.select({
      id: memberTags.id,
      name: memberTags.name,
      color: memberTags.color,
      description: memberTags.description,
      createdAt: memberTags.createdAt,
    })
      .from(memberTags)
      .innerJoin(memberTagAssignments, eq(memberTags.id, memberTagAssignments.tagId))
      .where(eq(memberTagAssignments.memberEmail, memberEmail))
      .orderBy(asc(memberTags.name));
    
    return { success: true, data: tags };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des tags du membre: ${errMsg(error)}`) };
  }
}

export async function assignTagToMember(assignment: InsertMemberTagAssignment) : Promise<Result<MemberTagAssignment>> {
  try {
    // Vérifier si l'association existe déjà
    const existing = await db.select()
      .from(memberTagAssignments)
      .where(
        and(
          eq(memberTagAssignments.memberEmail, assignment.memberEmail),
          eq(memberTagAssignments.tagId, assignment.tagId)
        )
      )
      .limit(1);
    
    const [firstExisting] = existing;
    if (firstExisting) {
      return { success: true, data: firstExisting };
    }
    
    const [created] = await db.insert(memberTagAssignments)
      .values(assignment)
      .returning();
    if (!created) {
      return { success: false, error: new DatabaseError("Erreur lors de l'assignation du tag: ligne non retournée") };
    }
    
    logger.info('Tag assigné au membre', { memberEmail: assignment.memberEmail, tagId: assignment.tagId });
    return { success: true, data: created };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de l'assignation du tag: ${errMsg(error)}`) };
  }
}

export async function removeTagFromMember(memberEmail: string, tagId: string) : Promise<Result<void>> {
  try {
    await db.delete(memberTagAssignments)
      .where(
        and(
          eq(memberTagAssignments.memberEmail, memberEmail),
          eq(memberTagAssignments.tagId, tagId)
        )
      );
    
    logger.info('Tag retiré du membre', { memberEmail, tagId });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du tag: ${errMsg(error)}`) };
  }
}

export async function getTasksByMember(memberEmail: string) : Promise<Result<MemberTask[]>> {
  try {
    const tasks = await db.select()
      .from(memberTasks)
      .where(eq(memberTasks.memberEmail, memberEmail))
      .orderBy(desc(memberTasks.createdAt));
    
    return { success: true, data: tasks };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des tâches: ${errMsg(error)}`) };
  }
}

export async function createTask(task: InsertMemberTask) : Promise<Result<MemberTask>> {
  try {
    const taskData = {
      ...task,
      dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
    };
    
    const [created] = await db.insert(memberTasks)
      .values(taskData)
      .returning();
    if (!created) {
      return { success: false, error: new DatabaseError('Erreur lors de la création de la tâche: ligne non retournée') };
    }
    
    logger.info('Tâche créée', { taskId: created.id, memberEmail: task.memberEmail });
    return { success: true, data: created };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la tâche: ${errMsg(error)}`) };
  }
}

export async function updateTask(taskId: string, data: Partial<InsertMemberTask> & { completedAt?: string | null }) : Promise<Result<MemberTask>> {
  try {
    const { dueDate: rawDueDate, completedAt: rawCompletedAt, ...restTaskData } = data;
    const updateData: Partial<typeof memberTasks.$inferInsert> = {
      ...restTaskData,
      updatedAt: new Date(),
    };
    
    if (rawDueDate !== undefined) {
      updateData.dueDate = rawDueDate ? new Date(rawDueDate) : null;
    }
    
    if (data.status === 'completed' && !rawCompletedAt) {
      updateData.completedAt = new Date();
    } else if (data.status !== 'completed' && rawCompletedAt === null) {
      updateData.completedAt = null;
    }
    
    const [updated] = await db.update(memberTasks)
      .set(updateData)
      .where(eq(memberTasks.id, taskId))
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError('Tâche non trouvée') };
    }
    
    logger.info('Tâche mise à jour', { taskId, updates: Object.keys(data) });
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la tâche: ${errMsg(error)}`) };
  }
}

export async function deleteTask(taskId: string) : Promise<Result<void>> {
  try {
    await db.delete(memberTasks).where(eq(memberTasks.id, taskId));
    logger.info('Tâche supprimée', { taskId });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la tâche: ${errMsg(error)}`) };
  }
}

export async function getAllTasks(options?: { status?: string; assignedTo?: string }) : Promise<Result<MemberTask[]>> {
  try {
    if (options?.status && options?.assignedTo) {
      const tasks = await db.select()
        .from(memberTasks)
        .where(and(eq(memberTasks.status, options.status), eq(memberTasks.assignedTo, options.assignedTo)))
        .orderBy(desc(memberTasks.dueDate), desc(memberTasks.createdAt));
      return { success: true, data: tasks };
    } else if (options?.status) {
      const tasks = await db.select()
        .from(memberTasks)
        .where(eq(memberTasks.status, options.status))
        .orderBy(desc(memberTasks.dueDate), desc(memberTasks.createdAt));
      return { success: true, data: tasks };
    } else if (options?.assignedTo) {
      const tasks = await db.select()
        .from(memberTasks)
        .where(eq(memberTasks.assignedTo, options.assignedTo))
        .orderBy(desc(memberTasks.dueDate), desc(memberTasks.createdAt));
      return { success: true, data: tasks };
    } else {
      const tasks = await db.select()
        .from(memberTasks)
        .orderBy(desc(memberTasks.dueDate), desc(memberTasks.createdAt));
      return { success: true, data: tasks };
    }
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des tâches: ${errMsg(error)}`) };
  }
}

export async function getRelationsByMember(memberEmail: string) : Promise<Result<MemberRelation[]>> {
  try {
    const relations = await db.select()
      .from(memberRelations)
      .where(
        or(
          eq(memberRelations.memberEmail, memberEmail),
          eq(memberRelations.relatedMemberEmail, memberEmail)
        )
      )
      .orderBy(desc(memberRelations.createdAt));
    
    return { success: true, data: relations };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des relations: ${errMsg(error)}`) };
  }
}

export async function getAllRelations() : Promise<Result<MemberRelation[]>> {
  try {
    const relations = await db.select()
      .from(memberRelations)
      .orderBy(desc(memberRelations.createdAt));
    return { success: true, data: relations };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de toutes les relations: ${errMsg(error)}`) };
  }
}

export async function createRelation(relation: InsertMemberRelation) : Promise<Result<MemberRelation>> {
  try {
    // Vérifier que la relation n'existe pas déjà
    const existing = await db.select()
      .from(memberRelations)
      .where(
        and(
          eq(memberRelations.memberEmail, relation.memberEmail),
          eq(memberRelations.relatedMemberEmail, relation.relatedMemberEmail),
          eq(memberRelations.relationType, relation.relationType)
        )
      )
      .limit(1);
    
    const [firstExisting] = existing;
    if (firstExisting) {
      return { success: true, data: firstExisting };
    }
    
    const [created] = await db.insert(memberRelations)
      .values(relation)
      .returning();
    if (!created) {
      return { success: false, error: new DatabaseError('Erreur lors de la création de la relation: ligne non retournée') };
    }
    
    logger.info('Relation créée', { relationId: created.id, memberEmail: relation.memberEmail });
    return { success: true, data: created };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la relation: ${errMsg(error)}`) };
  }
}

export async function deleteRelation(relationId: string) : Promise<Result<void>> {
  try {
    await db.delete(memberRelations).where(eq(memberRelations.id, relationId));
    logger.info('Relation supprimée', { relationId });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la relation: ${errMsg(error)}`) };
  }
}

export async function getMemberContacts(memberEmail: string) : Promise<Result<MemberContact[]>> {
  try {
    const contacts = await db.select()
      .from(memberContacts)
      .where(eq(memberContacts.memberEmail, memberEmail))
      .orderBy(desc(memberContacts.date), desc(memberContacts.createdAt));

    return { success: true, data: contacts };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des contacts: ${errMsg(error)}`) };
  }
}

export async function createMemberContact(contact: InsertMemberContact) : Promise<Result<MemberContact>> {
  try {
    const [created] = await db.insert(memberContacts)
      .values({ ...contact, createdBy: contact.createdBy ?? 'admin' })
      .returning();
    if (!created) {
      return { success: false, error: new DatabaseError('Erreur lors de la création du contact: ligne non retournée') };
    }

    logger.info('Contact membre créé', { contactId: created.id, memberEmail: contact.memberEmail, type: contact.type });
    return { success: true, data: created };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création du contact: ${errMsg(error)}`) };
  }
}

export async function updateMemberContact(id: string, data: Partial<InsertMemberContact>) : Promise<Result<MemberContact>> {
  try {
    const [existing] = await db.select().from(memberContacts).where(eq(memberContacts.id, id));
    if (!existing) {
      return { success: false, error: new NotFoundError("Contact introuvable") };
    }

    const [updated] = await db.update(memberContacts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(memberContacts.id, id))
      .returning();
    if (!updated) {
      return { success: false, error: new NotFoundError('Contact introuvable') };
    }

    logger.info('Contact membre mis à jour', { contactId: id });
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du contact: ${errMsg(error)}`) };
  }
}

export async function deleteMemberContact(id: string) : Promise<Result<void>> {
  try {
    const [contact] = await db.select().from(memberContacts).where(eq(memberContacts.id, id));
    if (!contact) {
      return { success: false, error: new NotFoundError("Contact introuvable") };
    }

    await db.delete(memberContacts).where(eq(memberContacts.id, id));
    logger.info('Contact membre supprimé', { contactId: id });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du contact: ${errMsg(error)}`) };
  }
}

export async function getMemberOwnershipHistory(memberEmail: string) : Promise<Result<MemberOwnershipHistory[]>> {
  try {
    const history = await db
      .select()
      .from(memberOwnershipHistory)
      .where(eq(memberOwnershipHistory.memberEmail, memberEmail))
      .orderBy(desc(memberOwnershipHistory.createdAt));
    return { success: true, data: history };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de l'historique: ${errMsg(error)}`) };
  }
}

export async function createOwnershipHistoryEntry(entry: { memberEmail: string; action: string; adminEmail: string; fromEmail?: string; toEmail: string; note?: string }) : Promise<Result<MemberOwnershipHistory>> {
  try {
    const [created] = await db.insert(memberOwnershipHistory).values(entry).returning();
    if (!created) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de l'entrée d'historique: ligne non retournée") };
    }
    return { success: true, data: created };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de l'entrée d'historique: ${errMsg(error)}`) };
  }
}

export async function assignMember(memberEmail: string, toEmail: string, adminEmail: string, note?: string) : Promise<Result<void>> {
  try {
    const [member] = await db.select().from(members).where(eq(members.email, memberEmail));
    if (!member) {
      return { success: false, error: new NotFoundError("Membre introuvable") };
    }

    const fromEmail = member.assignedTo ?? undefined;
    const action = fromEmail ? 'reassigned' : 'assigned';

    await db.update(members)
      .set({ assignedTo: toEmail, updatedAt: sql`NOW()` })
      .where(eq(members.email, memberEmail));

    await db.insert(memberOwnershipHistory).values({
      memberEmail,
      action,
      adminEmail,
      fromEmail,
      toEmail,
      note,
    });

    logger.info('Member assigned', { memberEmail, from: fromEmail, to: toEmail, by: adminEmail });
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de l'attribution du membre: ${errMsg(error)}`) };
  }
}

export async function getBrandingConfig() : Promise<Result<BrandingConfig | null>> {
  try {
    // Utiliser runDbQuery avec profil 'quick' - timeout 2s, pas de retry (requête simple)
    const [config] = await runDbQuery(
      async () => db.select().from(brandingConfig).limit(1),
      'quick'
    );
    return { success: true, data: config || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la configuration: ${errMsg(error)}`) };
  }
}
