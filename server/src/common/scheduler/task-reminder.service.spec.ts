import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';
import * as schema from '../../../../shared/schema';
import { asRecord, expectRejection, getSpyArg, patchMethod, restorePatchedMethods } from '../../../../test/utils/bun-test-compat';
import type { DrizzleDb } from '../database/types';
import { EmailService } from '../email/email.service';
import { TaskReminderService } from './task-reminder.service';

type ReminderTaskRow = {
  id: string;
  memberEmail: string;
  memberFirstName: string | null;
  memberLastName: string | null;
  title: string;
  taskType: string;
  dueDate: Date | null;
  assignedTo: string | null;
};

type AdminRow = {
  email: string;
  notificationEmail: string | null;
};

function createSelectChain(result: unknown[] | Error) {
  const whereMock = vi.fn();
  if (result instanceof Error) {
    whereMock.mockRejectedValue(result);
  } else {
    whereMock.mockResolvedValue(result);
  }
  const leftJoinMock = vi.fn().mockReturnValue({ where: whereMock });
  const fromMock = vi.fn().mockReturnValue({ leftJoin: leftJoinMock, where: whereMock });
  return { from: fromMock };
}

function createTriggerDb(params: {
  dueTasksResult: ReminderTaskRow[] | Error;
  adminRowsResult?: AdminRow[] | Error;
}): { db: DrizzleDb; selectSpy: ReturnType<typeof vi.fn> } {
  const pool = new PgPool({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:5432/komuno' });
  const db: DrizzleDb = drizzle(pool, { schema });

  const dueSelectChain = createSelectChain(params.dueTasksResult);
  const adminSelectChain = createSelectChain(params.adminRowsResult ?? []);

  const selectSpy = vi.fn().mockReturnValueOnce(dueSelectChain).mockReturnValue(adminSelectChain);
  patchMethod(db, 'select', selectSpy);

  return { db, selectSpy };
}

describe('TaskReminderService', () => {
  let configService: ConfigService;
  let defaultDb: DrizzleDb;
  let emailService: EmailService;
  let sendMailSpy: Mock<EmailService['sendMail']>;

  beforeEach(() => {
    const pool = new PgPool({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:5432/komuno' });
    defaultDb = drizzle(pool, { schema });
    configService = new ConfigService({ APP_URL: 'https://komuno.example' });
    emailService = new EmailService(configService, defaultDb);
    sendMailSpy = spyOn(emailService, 'sendMail').mockResolvedValue(undefined);
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.restoreAllMocks();
  });

  it('sendDailyReminders délègue à triggerManually', async () => {
    const dbContext = createTriggerDb({ dueTasksResult: [] });
    const service = new TaskReminderService(dbContext.db, emailService, configService);

    const triggerSpy = spyOn(service, 'triggerManually').mockResolvedValue({ tasksFound: 0 });

    await service.sendDailyReminders();

    expect(triggerSpy).toHaveBeenCalledTimes(1);
  });

  it('retourne 0 si la requête des tâches dues échoue (erreur DB)', async () => {
    const dbContext = createTriggerDb({
      dueTasksResult: new Error('db unavailable'),
    });

    const service = new TaskReminderService(dbContext.db, emailService, configService);

    const result = await service.triggerManually();

    expect(result).toEqual({ tasksFound: 0 });
    expect(sendMailSpy).not.toHaveBeenCalled();
  });

  it('retourne 0 et n’envoie aucun email quand aucune tâche n’est due', async () => {
    const dbContext = createTriggerDb({ dueTasksResult: [] });

    const service = new TaskReminderService(dbContext.db, emailService, configService);

    const result = await service.triggerManually();

    expect(result).toEqual({ tasksFound: 0 });
    expect(sendMailSpy).not.toHaveBeenCalled();
    expect(dbContext.selectSpy).toHaveBeenCalledTimes(1);
  });

  it('groupe les tâches par email de notification admin et ignore les tâches sans assigné', async () => {
    const today = new Date();
    const dueTasks: ReminderTaskRow[] = [
      {
        id: 't1',
        memberEmail: 'member-one@example.com',
        memberFirstName: 'Alice',
        memberLastName: 'Martin',
        title: 'Appeler le membre',
        taskType: 'call',
        dueDate: today,
        assignedTo: 'admin-one@example.com',
      },
      {
        id: 't2',
        memberEmail: 'member-two@example.com',
        memberFirstName: null,
        memberLastName: null,
        title: 'Relance personnalisée',
        taskType: 'custom',
        dueDate: today,
        assignedTo: 'admin-one@example.com',
      },
      {
        id: 't3',
        memberEmail: 'member-three@example.com',
        memberFirstName: 'Bruno',
        memberLastName: 'Durand',
        title: 'Type non mappé',
        taskType: 'other_type',
        dueDate: today,
        assignedTo: 'admin-two@example.com',
      },
      {
        id: 't4',
        memberEmail: 'member-four@example.com',
        memberFirstName: 'Clara',
        memberLastName: 'Petit',
        title: 'Sans assigné',
        taskType: 'email',
        dueDate: today,
        assignedTo: null,
      },
    ];

    const adminRows: AdminRow[] = [
      {
        email: 'admin-one@example.com',
        notificationEmail: 'notifications-team@example.com',
      },
      {
        email: 'admin-two@example.com',
        notificationEmail: null,
      },
    ];

    const dbContext = createTriggerDb({
      dueTasksResult: dueTasks,
      adminRowsResult: adminRows,
    });

    const service = new TaskReminderService(dbContext.db, emailService, configService);

    const result = await service.triggerManually();

    expect(result).toEqual({ tasksFound: 4 });
    expect(sendMailSpy).toHaveBeenCalledTimes(2);

    const call0 = asRecord(getSpyArg(sendMailSpy.mock.calls, 0, 0));
    expect(call0['to']).toBe('notifications-team@example.com');
    expect(call0['subject']).toContain('2 tâche(s)');
    expect(call0['html']).toContain('Alice Martin');
    expect(call0['html']).toContain('member-two@example.com');
    expect(call0['html']).toContain('Appel');
    expect(call0['html']).toContain('Personnalisé');
    expect(call0['html']).toContain('https://komuno.example/admin/members/tasks');

    const call1 = asRecord(getSpyArg(sendMailSpy.mock.calls, 1, 0));
    expect(call1['to']).toBe('admin-two@example.com');
    expect(call1['subject']).toContain('1 tâche(s)');
    expect(call1['html']).toContain('other_type');

    const allPayloads = [call0, call1]
      .map((payload) => (typeof payload['html'] === 'string' ? payload['html'] : ''))
      .join('\n');
    expect(allPayloads).not.toContain('Sans assigné');
  });

  it('continue les envois si un email échoue (erreur mock email)', async () => {
    const dueTasks: ReminderTaskRow[] = [
      {
        id: 'a1',
        memberEmail: 'm1@example.com',
        memberFirstName: 'Nina',
        memberLastName: 'Roux',
        title: 'Task A',
        taskType: 'email',
        dueDate: new Date(),
        assignedTo: 'admin-a@example.com',
      },
      {
        id: 'b1',
        memberEmail: 'm2@example.com',
        memberFirstName: 'Leo',
        memberLastName: 'Nadal',
        title: 'Task B',
        taskType: 'meeting',
        dueDate: new Date(),
        assignedTo: 'admin-b@example.com',
      },
    ];

    const dbContext = createTriggerDb({
      dueTasksResult: dueTasks,
      adminRowsResult: [
        { email: 'admin-a@example.com', notificationEmail: null },
        { email: 'admin-b@example.com', notificationEmail: null },
      ],
    });

    sendMailSpy
      .mockRejectedValueOnce(new Error('smtp failure'))
      .mockResolvedValueOnce(undefined);

    const service = new TaskReminderService(dbContext.db, emailService, configService);

    const result = await service.triggerManually();

    expect(result).toEqual({ tasksFound: 2 });
    expect(sendMailSpy).toHaveBeenCalledTimes(2);
  });

  it('propage une erreur si la résolution des admins échoue (erreur DB mock)', async () => {
    const dueTasks: ReminderTaskRow[] = [
      {
        id: 't1',
        memberEmail: 'member@example.com',
        memberFirstName: 'Iris',
        memberLastName: 'Noir',
        title: 'Task',
        taskType: 'email',
        dueDate: new Date(),
        assignedTo: 'admin@example.com',
      },
    ];

    const dbContext = createTriggerDb({
      dueTasksResult: dueTasks,
      adminRowsResult: new Error('admin select failed'),
    });

    const service = new TaskReminderService(dbContext.db, emailService, configService);

    await expectRejection(service.triggerManually(), 'admin select failed');
    expect(sendMailSpy).not.toHaveBeenCalled();
  });

  it('utilise l’URL par défaut si APP_URL est absente', async () => {
    const emptyConfigService = new ConfigService({});

    const dueTasks: ReminderTaskRow[] = [
      {
        id: 't1',
        memberEmail: 'member@example.com',
        memberFirstName: 'Iris',
        memberLastName: 'Noir',
        title: 'Task',
        taskType: 'call',
        dueDate: new Date(),
        assignedTo: 'admin@example.com',
      },
    ];

    const dbContext = createTriggerDb({
      dueTasksResult: dueTasks,
      adminRowsResult: [
        { email: 'admin@example.com', notificationEmail: null },
      ],
    });

    const service = new TaskReminderService(dbContext.db, emailService, emptyConfigService);

    await service.triggerManually();

    expect(sendMailSpy).toHaveBeenCalledTimes(1);
    const call0 = asRecord(getSpyArg(sendMailSpy.mock.calls, 0, 0));
    expect(call0['html']).toContain('https://repicardie.fr/admin/members/tasks');
  });
});
