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

describe('server/email-service.js wave12 plato', () => {
  it('sendEmail returns an explicit configuration error when transporter is not initialized', async () => {
    const { emailService } = loadServiceModule();

    Reflect.set(emailService, 'transporter', null);
    Reflect.set(emailService, 'config', null);

    const result = await emailService.sendEmail({
      to: ['admin@example.com'],
      subject: 'Wave 12',
      html: '<p>Email de test</p>',
    });

    expect(result.success).toBe(false);
    if (result.error instanceof Error) {
      expect(result.error.message).toBe('Service email non configuré');
    } else {
      throw new Error('Expected an Error instance in result.error');
    }
  });
});
