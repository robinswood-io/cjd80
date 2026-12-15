import { BadRequestException } from '@nestjs/common';
import { ZodError } from 'zod';
import { fromZodError } from 'zod-validation-error';
import type { Admin } from '../../../../shared/schema';
import { StorageService } from '../../common/storage/storage.service';
import { IdeasService } from '../../ideas/ideas.service';
import { PasswordResetService } from '../../auth/password-reset.service';

export interface AdminDeps {
  storageService: StorageService;
  ideasService: IdeasService;
  passwordResetService: PasswordResetService;
}

export function storageErr(result: { error?: Error }): Error {
  return result.error ?? new Error('Unknown error');
}

export function handleAdminZodError(error: unknown, useMessage = false): never {
  if (error instanceof ZodError) {
    const formatted = fromZodError(error);
    throw new BadRequestException(useMessage ? formatted.message : formatted.toString());
  }
  throw error;
}

export function sanitizeAdminRow(admin: Admin) {
  const { password: _password, ...sanitized } = admin;
  return sanitized;
}
