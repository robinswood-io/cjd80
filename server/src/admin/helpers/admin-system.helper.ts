import { BadRequestException } from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import type { Admin } from '../../../../shared/schema';
import { logger } from '../../../lib/logger';
import { emailNotificationService } from '../../../email-notification-service';
import { emailService } from '../../../email-service';
import { hasErrorCode } from '../../common/utils/error-utils';
import type { UpdateEmailConfigDto } from '../admin.dto';
import { type AdminDeps, storageErr } from './admin-shared';

export async function getErrorLogsImpl(limit: number = 100) {
  try {
    const errorLogPath = join(__dirname, '../../../../logs/error.log');
    try {
      const errorLog = await fs.readFile(errorLogPath, 'utf-8');
      const lines = errorLog.split('\n').filter((l) => l.trim());
      const recentLines = lines.slice(-limit);
      const errors = recentLines.map((line) => {
        try {
          const parsed: unknown = JSON.parse(line);
          return parsed;
        } catch {
          return { raw: line };
        }
      });
      return {
        success: true,
        data: { count: errors.length, errors: errors.reverse() },
      };
    } catch (fileError) {
      if (hasErrorCode(fileError, 'ENOENT')) {
        return {
          success: true,
          data: { count: 0, errors: [], message: 'No error log file found yet' },
        };
      }
      throw fileError;
    }
  } catch (error) {
    logger.error('Failed to read error logs', { error });
    throw new BadRequestException('Failed to retrieve error logs');
  }
}

export async function testEmailConfigurationImpl() {
  const result = await emailNotificationService.testEmailConfiguration();
  if (!result.success) {
    throw new BadRequestException(storageErr(result).message || 'Erreur lors du test email');
  }
  return { success: true, message: 'Email de test envoyé avec succès' };
}

export async function testEmailSimpleImpl(deps: AdminDeps) {
  logger.info('[Test Email] Début du test d\'envoi email simple...');
  const configResult = await deps.storageService.instance.getEmailConfig();
  let fromEmail: string | null = null;
  let smtpHost = 'N/A';
  if (configResult.success && configResult.data) {
    fromEmail = configResult.data.fromEmail || null;
    smtpHost = configResult.data.host || 'N/A';
  }

  let testEmail = fromEmail;
  if (!testEmail) {
    const adminsResult = await deps.storageService.instance.getAllAdmins();
    const activeAdmins = adminsResult.success
      ? (adminsResult.data?.filter((a: Admin) => a.isActive && a.status === 'active') || [])
      : [];
    const realAdmin = activeAdmins.find((a: Admin) => a.email.includes('.') && !a.email.endsWith('.cjd'));
    testEmail = realAdmin?.email ?? activeAdmins[0]?.email ?? null;
  }

  if (!testEmail) {
    throw new BadRequestException('Aucune adresse email valide trouvée pour le test');
  }

  logger.info('[Test Email] Envoi vers:', { email: testEmail });
  const result = await emailService.sendEmail({
    to: [testEmail],
    subject: 'Test Configuration SMTP',
    html: `
      <h2>Test de Configuration Email</h2>
      <p>Si vous recevez cet email, la configuration SMTP est correcte !</p>
      <p>Serveur: ${smtpHost}</p>
      <p>Date: ${new Date().toLocaleString('fr-FR')}</p>
    `,
  });

  logger.info('[Test Email] Résultat:', { success: result.success });
  if (!result.success) {
    const error = storageErr(result);
    logger.error('[Test Email] Erreur:', { error });
  }
  return {
    success: result.success,
    message: result.success ? `Email envoyé à ${testEmail}` : "Erreur lors de l'envoi",
    details: result,
  };
}

export async function getFeatureConfigImpl(deps: AdminDeps) {
  const result = await deps.storageService.instance.getFeatureConfig();
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, data: result.data };
}

export async function updateFeatureConfigImpl(deps: AdminDeps, featureKey: string, enabled: boolean, updatedBy: string) {
  if (typeof enabled !== 'boolean') {
    throw new BadRequestException('Le champ "enabled" doit être un booléen');
  }
  const result = await deps.storageService.instance.updateFeatureConfig(featureKey, enabled, updatedBy);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  logger.info('Feature config updated', { featureKey, enabled, updatedBy });
  return { success: true, data: result.data };
}

export async function getEmailConfigImpl(deps: AdminDeps) {
  const result = await deps.storageService.instance.getEmailConfig();
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  if (!result.data) {
    return {
      success: true,
      data: {
        host: process.env['SMTP_HOST'] || 'ssl0.ovh.net',
        port: parseInt(process.env['SMTP_PORT'] || '465', 10),
        secure: process.env['SMTP_SECURE'] !== 'false',
        username: process.env['SMTP_USER'] || '',
        fromEmail: process.env['SMTP_FROM_EMAIL'] || '',
        fromName: process.env['SMTP_FROM_NAME'] || 'CJD',
        isDefault: true,
      },
    };
  }
  return {
    success: true,
    data: {
      ...result.data,
      password: result.data.password ? '***' : '',
    },
  };
}

export async function updateEmailConfigImpl(deps: AdminDeps, config: UpdateEmailConfigDto, updatedBy: string) {
  const result = await deps.storageService.instance.updateEmailConfig({
    host: config.host,
    port: config.port,
    secure: config.secure,
    username: config.username,
    password: (config.password && config.password !== '***') ? config.password : undefined,
    fromEmail: config.fromEmail,
    fromName: config.fromName,
    provider: 'smtp' as const,
  }, updatedBy);

  if (!result.success) throw new BadRequestException(storageErr(result).message);
  try {
    await emailService.reloadConfig();
    logger.info('Email config updated and reloaded', { updatedBy });
  } catch (reloadError) {
    logger.warn('Email config updated but reload failed', { updatedBy, error: reloadError });
  }
  return {
    success: true,
    data: result.data,
    message: 'Configuration email mise à jour avec succès',
  };
}
