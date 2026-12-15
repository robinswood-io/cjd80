import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  insertEventSchema,
  insertInscriptionSchema,
  insertUnsubscriptionSchema,
  updateEventStatusSchema,
  updateIdeaSchema,
} from '../../../../shared/schema';
import { logger } from '../../../lib/logger';
import { getPoolStats } from '../../../db';
import { checkDatabaseHealth } from '../../../utils/db-health';
import { type AdminDeps, handleAdminZodError, storageErr } from './admin-shared';

export async function getAllIdeasImpl(deps: AdminDeps, page = 1, limit = 20, status?: string, featured?: string) {
  const result = await deps.storageService.instance.getAllIdeas({
    page,
    limit,
    ...(status !== undefined ? { status } : {}),
    ...(featured !== undefined ? { featured } : {}),
  });
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  const totalPages = Math.ceil(result.data.total / result.data.limit);
  return {
    success: true,
    data: result.data.data,
    total: result.data.total,
    page: result.data.page,
    limit: result.data.limit,
    totalPages,
  };
}

export async function toggleIdeaFeaturedImpl(deps: AdminDeps, id: string) {
  const result = await deps.storageService.instance.toggleIdeaFeatured(id);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { featured: result.data };
}

export async function transformIdeaToEventImpl(deps: AdminDeps, ideaId: string) {
  const result = await deps.storageService.instance.transformIdeaToEvent(ideaId);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, eventId: result.data.id };
}

export async function updateIdeaImpl(deps: AdminDeps, id: string, data: unknown) {
  try {
    const validatedData = updateIdeaSchema.parse(data);
    const patch = {
      ...(validatedData.title !== undefined ? { title: validatedData.title } : {}),
      ...(validatedData.description !== undefined ? { description: validatedData.description } : {}),
      ...(validatedData.proposedBy !== undefined ? { proposedBy: validatedData.proposedBy } : {}),
      ...(validatedData.proposedByEmail !== undefined ? { proposedByEmail: validatedData.proposedByEmail } : {}),
    };
    const result = await deps.storageService.instance.updateIdea(id, patch);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data };
  } catch (error) {
    return handleAdminZodError(error, true);
  }
}

export async function getAllEventsImpl(deps: AdminDeps, page = 1, limit = 20) {
  const result = await deps.storageService.instance.getAllEvents({ page, limit });
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  const totalPages = Math.ceil(result.data.total / result.data.limit);
  return {
    success: true,
    data: result.data.data,
    total: result.data.total,
    page: result.data.page,
    limit: result.data.limit,
    totalPages,
  };
}

export async function updateEventImpl(deps: AdminDeps, id: string, data: unknown) {
  try {
    const validatedData = insertEventSchema.parse(data);
    const result = await deps.storageService.instance.updateEvent(id, validatedData);
    if (!result.success) throw new NotFoundException(storageErr(result).message);
    return { success: true, data: result.data };
  } catch (error) {
    return handleAdminZodError(error);
  }
}

export async function updateEventStatusImpl(deps: AdminDeps, id: string, status: unknown): Promise<void> {
  try {
    const validatedData = updateEventStatusSchema.parse({ status });
    const result = await deps.storageService.instance.updateEventStatus(id, validatedData.status);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
  } catch (error) {
    handleAdminZodError(error);
  }
}

export async function getEventInscriptionsImpl(deps: AdminDeps, eventId: string) {
  const result = await deps.storageService.instance.getEventInscriptions(eventId);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return result.data;
}

export async function createInscriptionImpl(deps: AdminDeps, data: unknown) {
  try {
    const validatedData = insertInscriptionSchema.parse(data);
    const result = await deps.storageService.instance.createInscription(validatedData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return result.data;
  } catch (error) {
    return handleAdminZodError(error);
  }
}

export async function deleteInscriptionImpl(deps: AdminDeps, inscriptionId: string) {
  const result = await deps.storageService.instance.deleteInscription(inscriptionId);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true };
}

export type BulkInscriptionItem = {
  name?: string | undefined;
  email?: string | undefined;
  comments?: string | undefined;
  company?: string | undefined;
  phone?: string | undefined;
};

export async function bulkCreateInscriptionsImpl(
  deps: AdminDeps,
  eventId: string,
  inscriptions: BulkInscriptionItem[],
) {
  if (!eventId || !Array.isArray(inscriptions)) {
    throw new BadRequestException('eventId et inscriptions (array) requis');
  }
  const results: unknown[] = [];
  const errors: string[] = [];
  for (const inscription of inscriptions) {
    if (!inscription.name || !inscription.email) {
      errors.push(`Inscription invalide: nom et email requis pour ${inscription.name || inscription.email || 'inscription inconnue'}`);
      continue;
    }
    const result = await deps.storageService.instance.createInscription({
      eventId,
      name: inscription.name.trim(),
      email: inscription.email.trim(),
      company: inscription.company?.trim() || undefined,
      phone: inscription.phone?.trim() || undefined,
      comments: inscription.comments?.trim() || undefined,
    });
    if (result.success) results.push(result.data);
    else errors.push(`Erreur pour ${inscription.name}: ${storageErr(result).message}`);
  }
  return {
    success: results.length > 0,
    created: results.length,
    errors: errors.length,
    errorMessages: errors,
    data: results,
  };
}

export async function deleteVoteImpl(deps: AdminDeps, voteId: string) {
  const result = await deps.storageService.instance.deleteVote(voteId);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true };
}

export async function getAdminStatsImpl(deps: AdminDeps) {
  const stats = await deps.storageService.instance.getAdminStats();
  if (!stats.success) throw new BadRequestException(storageErr(stats).message);
  return { success: true, data: stats.data };
}

export async function getDatabaseHealthImpl() {
  try {
    return await checkDatabaseHealth();
  } catch (error) {
    logger.error('Database health check failed', { error });
    throw new BadRequestException('Erreur lors de la vérification de la santé de la base de données');
  }
}

export async function getPoolStatsImpl() {
  return {
    pool: getPoolStats(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString(),
  };
}

export async function getEventUnsubscriptionsImpl(deps: AdminDeps, eventId: string) {
  const result = await deps.storageService.instance.getEventUnsubscriptions(eventId);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return result.data;
}

export async function deleteUnsubscriptionImpl(deps: AdminDeps, id: string) {
  const result = await deps.storageService.instance.deleteUnsubscription(id);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { message: 'Absence supprimée avec succès' };
}

export async function updateUnsubscriptionImpl(deps: AdminDeps, id: string, data: unknown) {
  try {
    const validatedData = insertUnsubscriptionSchema.omit({ eventId: true }).parse(data);
    const result = await deps.storageService.instance.updateUnsubscription(id, validatedData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return result.data;
  } catch (error) {
    return handleAdminZodError(error);
  }
}
