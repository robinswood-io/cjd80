import { afterEach, beforeEach, describe, expect, it, spyOn, vi, type Mock } from 'bun:test';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';
import * as schema from '../../../../shared/schema';
import { expectRejection } from '../../../../test/utils/bun-test-compat';
import { EmailService } from '../email/email.service';
import { SchedulerController } from './scheduler.controller';
import { TaskReminderService } from './task-reminder.service';

describe('SchedulerController', () => {
  let controller: SchedulerController;
  let triggerManuallySpy: Mock<TaskReminderService['triggerManually']>;

  beforeEach(() => {
    const pool = new PgPool({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:5432/komuno' });
    const db = drizzle(pool, { schema });
    const config = new ConfigService({});
    const emailService = new EmailService(config, db);
    const taskReminderService = new TaskReminderService(db, emailService, config);
    triggerManuallySpy = spyOn(taskReminderService, 'triggerManually');
    controller = new SchedulerController(taskReminderService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('triggerReminders', () => {
    it('should return success with tasksFound from service', async () => {
      triggerManuallySpy.mockResolvedValueOnce({ tasksFound: 4 });

      const result = await controller.triggerReminders();

      expect(result).toEqual({ success: true, tasksFound: 4 });
      expect(triggerManuallySpy).toHaveBeenCalledTimes(1);
    });

    it('should propagate service errors', async () => {
      const error = new Error('scheduler trigger failed');
      triggerManuallySpy.mockRejectedValueOnce(error);

      await expectRejection(controller.triggerReminders(), 'scheduler trigger failed');
      expect(triggerManuallySpy).toHaveBeenCalledTimes(1);
    });
  });
});
