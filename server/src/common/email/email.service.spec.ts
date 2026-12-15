import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';
import * as schema from '../../../../shared/schema';
import {
  createIsolatedRequire,
  expectRejection,
  loadIsolatedModule,
  patchMethod,
  restorePatchedMethods,
} from '../../../../test/utils/bun-test-compat';
import type { DrizzleDb } from '../database/types';
import type { EmailService as EmailServiceType } from './email.service';

interface EmailDbConfigRow {
  host?: string | null | undefined;
  port?: number | null | undefined;
  secure?: boolean | null | undefined;
  username?: string | null | undefined;
  password?: string | null | undefined;
  fromName?: string | null | undefined;
  fromEmail?: string | null | undefined;
}

const cjsRequire = createIsolatedRequire(import.meta.url);

describe('EmailService', () => {
  let EmailServiceCtor: typeof EmailServiceType;
  let dbConfig: EmailDbConfigRow | null;
  let sendMailError: Error | null;
  let dbError: Error | null;
  let sendMailMock: ReturnType<typeof vi.fn>;
  let createTransportMock: ReturnType<typeof vi.fn>;

  const makeConfigService = (values: Record<string, string | undefined>): ConfigService =>
    new ConfigService(values);

  const makeDb = (): DrizzleDb => {
    const pool = new PgPool({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:5432/komuno' });
    const db: DrizzleDb = drizzle(pool, { schema });
    const limit = vi.fn(async () => {
      if (dbError) {
        throw dbError;
      }
      if (!dbConfig) {
        return [] as EmailDbConfigRow[];
      }
      return [dbConfig];
    });
    const from = vi.fn(() => ({ limit }));
    const select = vi.fn(() => ({ from }));
    patchMethod(db, 'select', select);
    return db;
  };

  beforeEach(() => {
    dbConfig = null;
    sendMailError = null;
    dbError = null;

    cjsRequire.resetModules();

    sendMailMock = vi.fn(async () => {
      if (sendMailError) {
        throw sendMailError;
      }
    });
    createTransportMock = vi.fn(() => ({
      sendMail: sendMailMock,
    }));

    cjsRequire.mockModule('nodemailer', () => ({
      createTransport: createTransportMock,
    }));

    EmailServiceCtor = loadIsolatedModule<{ EmailService: typeof EmailServiceType }>(
      cjsRequire,
      './email.service',
      ['EmailService'],
    ).EmailService;
  });

  afterEach(() => {
    restorePatchedMethods();
    cjsRequire.resetModules();
  });

  it('should send email successfully using SMTP config from database', async () => {
    dbConfig = {
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      username: 'smtp-user@example.com',
      password: 'smtp-secret',
      fromName: 'Komuno',
      fromEmail: 'sender@example.com',
    };

    const service = new EmailServiceCtor(makeConfigService({}), makeDb());

    await service.sendMail({
      to: 'recipient@example.com',
      subject: 'Test Subject',
      html: '<p>Hello</p>',
    });

    expect(createTransportMock).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      auth: {
        user: 'smtp-user@example.com',
        pass: 'smtp-secret',
      },
      disableFileAccess: true,
      disableUrlAccess: true,
    });

    expect(sendMailMock).toHaveBeenCalledWith({
      from: '"Komuno" <sender@example.com>',
      to: 'recipient@example.com',
      subject: 'Test Subject',
      html: '<p>Hello</p>',
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  });

  it('should propagate transporter error when sending email fails', async () => {
    dbConfig = {
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      username: 'smtp-user@example.com',
      password: 'smtp-secret',
      fromName: 'Komuno',
      fromEmail: 'sender@example.com',
    };
    sendMailError = new Error('SMTP unavailable');

    const service = new EmailServiceCtor(makeConfigService({}), makeDb());

    await expectRejection(
      service.sendMail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
      }),
      'SMTP unavailable',
    );
  });

  it('should use DB defaults when optional DB fields are missing', async () => {
    dbConfig = {
      host: undefined,
      port: undefined,
      secure: undefined,
      username: 'smtp-user@example.com',
      password: 'smtp-secret',
      fromName: undefined,
      fromEmail: undefined,
    };

    const service = new EmailServiceCtor(makeConfigService({}), makeDb());

    await service.sendMail({
      to: 'recipient@example.com',
      subject: 'Default DB',
      html: '<p>Hi</p>',
    });

    expect(createTransportMock).toHaveBeenCalledWith({
      host: 'ssl0.ovh.net',
      port: 465,
      secure: true,
      auth: {
        user: 'smtp-user@example.com',
        pass: 'smtp-secret',
      },
      disableFileAccess: true,
      disableUrlAccess: true,
    });

    expect(sendMailMock).toHaveBeenCalledWith({
      from: '"Komuno" <smtp-user@example.com>',
      to: 'recipient@example.com',
      subject: 'Default DB',
      html: '<p>Hi</p>',
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  });

  it('should fallback to env SMTP config when DB config has no credentials', async () => {
    dbConfig = {
      host: 'smtp-db.example.com',
      port: 465,
      secure: true,
      username: '',
      password: '',
    };

    const service = new EmailServiceCtor(
      makeConfigService({
        SMTP_HOST: 'smtp-env.example.com',
        SMTP_PORT: '2525',
        SMTP_SECURE: 'true',
        SMTP_USER: 'env-user',
        SMTP_PASS: 'env-pass',
        SMTP_FROM: 'env-from@example.com',
      }),
      makeDb(),
    );

    await service.sendMail({
      to: 'recipient@example.com',
      subject: 'Env fallback',
      html: '<p>Env</p>',
    });

    expect(createTransportMock).toHaveBeenCalledWith({
      host: 'smtp-env.example.com',
      port: 2525,
      secure: true,
      auth: {
        user: 'env-user',
        pass: 'env-pass',
      },
      disableFileAccess: true,
      disableUrlAccess: true,
    });

    expect(sendMailMock).toHaveBeenCalledWith({
      from: 'env-from@example.com',
      to: 'recipient@example.com',
      subject: 'Env fallback',
      html: '<p>Env</p>',
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  });

  it('should fallback to env config when DB read throws', async () => {
    dbError = new Error('db unavailable');

    const service = new EmailServiceCtor(
      makeConfigService({
        SMTP_HOST: 'smtp-env.example.com',
        SMTP_USER: 'env-user',
        SMTP_PASS: 'env-pass',
      }),
      makeDb(),
    );

    await service.sendMail({
      to: 'recipient@example.com',
      subject: 'DB error fallback',
      html: '<p>Fallback</p>',
    });

    expect(createTransportMock).toHaveBeenCalledWith({
      host: 'smtp-env.example.com',
      port: 587,
      secure: false,
      auth: {
        user: 'env-user',
        pass: 'env-pass',
      },
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  });

  it('should simulate email and skip transporter when no DB config and no SMTP_HOST', async () => {
    const service = new EmailServiceCtor(makeConfigService({}), makeDb());

    const result = await service.sendMail({
      to: 'recipient@example.com',
      subject: 'No SMTP',
      html: '<p>No SMTP</p>',
    });
    expect(result).toBeUndefined();

    expect(createTransportMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('should initialize transporter only once (lazy init cache)', async () => {
    dbConfig = {
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      username: 'smtp-user@example.com',
      password: 'smtp-secret',
      fromName: 'Komuno',
      fromEmail: 'sender@example.com',
    };

    const service = new EmailServiceCtor(makeConfigService({}), makeDb());

    await service.sendMail({
      to: 'first@example.com',
      subject: 'First',
      html: '<p>First</p>',
    });
    await service.sendMail({
      to: 'second@example.com',
      subject: 'Second',
      html: '<p>Second</p>',
    });

    expect(createTransportMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledTimes(2);
  });
});
