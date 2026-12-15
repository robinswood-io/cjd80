import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ZodError } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { logger } from '../../../lib/logger';
import { StorageService } from '../../common/storage/storage.service';
import { IntegrationsService } from '../../integrations/integrations.service';
import { AutomationsService } from '../../automations/automations.service';
import { AuditService } from '../../audit/audit.service';

export interface MembersDeps {
  storageService: StorageService;
  integrationsService?: IntegrationsService | undefined;
  automationsService?: AutomationsService | undefined;
  auditService?: AuditService | undefined;
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asPlainRecord(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {};
}

export function storageErr(result: { error?: Error }): Error {
  return result.error ?? new Error('Unknown error');
}

export function requireMemberRow<T>(rows: T[]): T {
  const row = rows[0];
  if (!row) {
    throw new InternalServerErrorException('Ligne membre attendue introuvable après opération DB');
  }
  return row;
}

export function unknownToMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return JSON.stringify(error) ?? 'Unknown error';
}

export function handleMembersZodError(error: unknown): never {
  if (error instanceof ZodError) {
    throw new BadRequestException(fromZodError(error).toString());
  }
  throw error;
}

export function emitOutboundEventBestEffort(
  deps: MembersDeps,
  eventType: string,
  data: Record<string, unknown>,
) {
  void deps.integrationsService?.emitOutboundEvent(eventType, data).catch((error: unknown) => {
    logger.warn('Outbound webhook emission failed', { eventType, error });
  });
}

export function emitAutomationEventBestEffort(
  deps: MembersDeps,
  eventType: string,
  data: Record<string, unknown>,
) {
  void deps.automationsService?.emitEvent(eventType, data).catch((error: unknown) => {
    logger.warn('Automation event emission failed', { eventType, error });
  });
}
