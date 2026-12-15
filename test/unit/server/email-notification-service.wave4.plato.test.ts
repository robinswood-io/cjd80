import { beforeEach, describe, expect, it } from 'bun:test';
import { createIsolatedRequire, loadIsolatedModule } from '../../utils/bun-test-compat';

type SendEmailResult = { success: boolean; data?: unknown; error?: Error };

type EmailServiceLike = {
  sendEmail: (emailData: { to: string[]; subject: string; html: string; text?: string }) => Promise<SendEmailResult>;
};

type EmailServiceModule = { emailService: EmailServiceLike };

const cjsRequire = createIsolatedRequire(import.meta.url);
const modulePath = cjsRequire.resolve('../../../server/email-service.js');

function loadServiceModule(): EmailServiceModule {
  delete cjsRequire.cache[modulePath];
  return loadIsolatedModule<EmailServiceModule>(cjsRequire, modulePath, ['emailService']);
}

beforeEach(() => {
  process.env['SMTP_USER'] = '';
  process.env['SMTP_PASSWORD'] = '';
});

describe('server/email-service.js wave4 plato', () => {
  it('sendEmail rejects when all recipients normalize to empty values', async () => {
    const { emailService } = loadServiceModule();

    Reflect.set(emailService, 'transporter', {
      sendMail: async () => ({
        messageId: 'wave4-message-id',
        accepted: ['ok@example.com'],
        rejected: [],
        response: '250 OK',
      }),
      verify: async () => undefined,
    });
    Reflect.set(emailService, 'config', {
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      auth: { user: 'noreply@example.com', pass: 'secret' },
      fromName: 'Komuno',
      fromEmail: 'noreply@example.com',
    });

    const result = await emailService.sendEmail({
      to: ['   ', '\n\t', ''],
      subject: 'Wave 4',
      html: '<p>Message de test</p>',
    });

    expect(result.success).toBe(false);
    if (result.error instanceof Error) {
      expect(result.error.message).toBe('Aucun destinataire valide fourni');
    } else {
      throw new Error('Expected an Error instance in result.error');
    }
  });
});
