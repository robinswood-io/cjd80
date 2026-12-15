import { BadRequestException, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { z, ZodError } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { db } from '../../../db';
import { AuditService } from '../../audit/audit.service';
import { AutomationsService } from '../../automations/automations.service';
import {
  TRAINING_SESSION_STATUS,
  organizations,
  trainingInterests,
  trainingPrograms,
  trainingSessions,
} from '../../../../shared/schema';

export type TrainingProgram = typeof trainingPrograms.$inferSelect;
export type TrainingSession = typeof trainingSessions.$inferSelect;
export type TrainingInterest = typeof trainingInterests.$inferSelect;
export type TrainingProgramDetails = TrainingProgram & {
  sessions: TrainingSession[];
  interestCount: number;
};

export type ListTrainingFilters = {
  status?: string | undefined;
  search?: string | undefined;
  includeArchived?: boolean | undefined;
};

export type ListInterestFilters = {
  trainingId?: string | undefined;
  sessionId?: string | undefined;
  status?: string | undefined;
  sourceOrganizationId?: string | undefined;
  limit?: number | undefined;
};

export interface TrainingRuntimeDeps {
  auditService: AuditService;
  automationsService: AutomationsService;
  logger: Logger;
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asPlainRecord(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {};
}

export function readStringField(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
}

export function unknownToText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value) ?? '';
}

export function requireTrainingRow<T>(rows: T[], notFoundMessage?: string): T {
  const row = rows[0];
  if (!row) {
    if (notFoundMessage) throw new NotFoundException(notFoundMessage);
    throw new InternalServerErrorException('Ligne formation attendue introuvable après opération DB');
  }
  return row;
}

export function slugifyTraining(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || 'formation';
}

export function csvEscape(value: unknown) {
  if (value === null || value === undefined) return '';
  const text = unknownToText(value);
  return /[";\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function zodToBadRequest(error: unknown) {
  if (error instanceof ZodError) {
    return new BadRequestException(fromZodError(error).message);
  }
  return error;
}

export function isUniqueViolation(error: unknown) {
  return isPlainRecord(error) && error['code'] === '23505';
}

export const federatedOrganizationSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(200),
  type: z.string().min(2).max(40),
  domain: z.string().max(255).optional().nullable(),
  instanceUrl: z.string().url().optional().nullable(),
});

export const federatedTrainingCatalogPayloadSchema = z.object({
  protocolVersion: z.literal(1).default(1),
  direction: z.literal('downward'),
  sourceInstanceUrl: z.string().url(),
  sentAt: z.string().datetime(),
  sourceOrganization: federatedOrganizationSchema,
  targetOrganization: federatedOrganizationSchema,
  training: z.object({
    id: z.string().uuid(),
    slug: z.string().min(3).max(140),
    title: z.string().min(3).max(220),
    description: z.string().max(5000).optional().nullable(),
    category: z.string().max(160).optional().nullable(),
    audience: z.string().max(240).optional().nullable(),
    objectives: z.array(z.string().max(240)).default([]),
    status: z.string(),
    version: z.number().int().min(1),
    sessions: z.array(z.object({
      id: z.string().uuid(),
      startsAt: z.string().datetime(),
      endsAt: z.string().datetime().optional().nullable(),
      locationName: z.string().max(240).optional().nullable(),
      locationAddress: z.string().max(500).optional().nullable(),
      city: z.string().max(160).optional().nullable(),
      capacity: z.number().int().min(1).optional().nullable(),
      status: z.string(),
    })).default([]),
  }),
});

export const federatedTrainingInterestPayloadSchema = z.object({
  protocolVersion: z.literal(1).default(1),
  direction: z.literal('upward'),
  sourceInstanceUrl: z.string().url(),
  sentAt: z.string().datetime(),
  sourceOrganization: federatedOrganizationSchema,
  targetOrganization: federatedOrganizationSchema,
  canonicalTrainingId: z.string().uuid(),
  canonicalTrainingSourceInstanceUrl: z.string().url().optional().nullable(),
  interest: z.object({
    id: z.string().uuid(),
    sessionSourceId: z.string().uuid().optional().nullable(),
    respondentName: z.string().min(2).max(200),
    respondentEmail: z.string().email().max(240),
    company: z.string().max(200).optional().nullable(),
    phone: z.string().max(80).optional().nullable(),
    memberEmail: z.string().email().optional().nullable(),
    consentAccepted: z.literal(true),
    message: z.string().max(2000).optional().nullable(),
    status: z.string(),
    createdAt: z.string().datetime(),
  }),
});

export async function recordTrainingAudit(
  deps: TrainingRuntimeDeps,
  action: string,
  actor: string | undefined,
  entityType: string,
  entityId: string,
  details: Record<string, unknown> = {},
) {
  try {
    await deps.auditService.record({
      action,
      actorEmail: actor || 'system',
      entityType,
      entityId,
      metadata: details,
    });
  } catch (error) {
    deps.logger.warn(`Audit trainings failed for ${action}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function emitTrainingAutomation(
  deps: TrainingRuntimeDeps,
  type: string,
  payload: Record<string, unknown>,
) {
  try {
    const rawId = unknownToText(payload['id']);
    await deps.automationsService.emitEvent(type, payload, {
      source: 'trainings',
      ...(rawId ? { eventId: `${type}:${rawId}` } : {}),
    });
  } catch (error) {
    deps.logger.warn(`Automation event ${type} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function getTrainingOrganizationOrThrow(id: string) {
  const [organization] = await db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
  if (!organization) throw new NotFoundException('Organisation introuvable');
  return organization;
}

export function organizationPayload(organization: typeof organizations.$inferSelect) {
  return {
    slug: organization.slug,
    name: organization.name,
    type: organization.type,
    domain: organization.domain,
    instanceUrl: organization.instanceUrl,
  };
}

export async function ensureUniqueTrainingSlug(baseSlug: string) {
  const base = slugifyTraining(baseSlug || 'formation');
  for (let index = 0; index < 50; index += 1) {
    const candidate = index === 0 ? base : `${base}-${index + 1}`;
    const [existing] = await db.select({ id: trainingPrograms.id }).from(trainingPrograms).where(eq(trainingPrograms.slug, candidate)).limit(1);
    if (!existing) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export async function ensureProgram(id: string) {
  const [program] = await db.select().from(trainingPrograms).where(eq(trainingPrograms.id, id)).limit(1);
  if (!program) throw new NotFoundException('Formation introuvable');
  return program;
}

export async function attachProgramDetails(programs: TrainingProgram[], publicOnly = false): Promise<TrainingProgramDetails[]> {
  if (programs.length === 0) return [];
  const ids = programs.map(program => program.id);
  const sessionConditions = [inArray(trainingSessions.trainingId, ids)];
  if (publicOnly) {
    sessionConditions.push(eq(trainingSessions.status, TRAINING_SESSION_STATUS.SCHEDULED));
    sessionConditions.push(sql`${trainingSessions.startsAt} >= ${new Date()}`);
  }
  const sessions = await db
    .select()
    .from(trainingSessions)
    .where(and(...sessionConditions))
    .orderBy(asc(trainingSessions.startsAt));
  const interestCounts = await db
    .select({ trainingId: trainingInterests.trainingId, count: sql<number>`count(*)::int` })
    .from(trainingInterests)
    .where(inArray(trainingInterests.trainingId, ids))
    .groupBy(trainingInterests.trainingId);

  const sessionsByTraining = new Map<string, TrainingSession[]>();
  for (const session of sessions) {
    const list = sessionsByTraining.get(session.trainingId) || [];
    list.push(session);
    sessionsByTraining.set(session.trainingId, list);
  }
  const countsByTraining = new Map(interestCounts.map(row => [row.trainingId, row.count]));
  return programs.map(program => ({
    ...program,
    sessions: sessionsByTraining.get(program.id) || [],
    interestCount: countsByTraining.get(program.id) || 0,
  }));
}
