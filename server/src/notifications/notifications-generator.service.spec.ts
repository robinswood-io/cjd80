import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';
import * as schema from '../../../shared/schema';
import type { Notification } from '../../../shared/schema';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  patchMethod,
  restorePatchedMethods,
} from '../../../test/utils/bun-test-compat';
import type { DrizzleDb } from '../common/database/types';
import type { NotificationsGeneratorService as NotificationsGeneratorServiceType } from './notifications-generator.service';
import type { NotificationsService as NotificationsServiceType } from './notifications.service';

const { events, admins } = schema;

const cjsRequire = createIsolatedRequire(import.meta.url);

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  const now = new Date();
  return {
    id: 'notif-1',
    userId: 'user-1',
    type: 'idea_update',
    title: 'Title',
    body: 'Body',
    icon: null,
    isRead: false,
    metadata: {},
    entityType: null,
    entityId: null,
    relatedProjectId: null,
    relatedOfferId: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('NotificationsGeneratorService', () => {
  let service: NotificationsGeneratorServiceType;
  let notificationsService: NotificationsServiceType;
  let createNotificationSpy: ReturnType<typeof spyOn<NotificationsServiceType, 'createNotification'>>;
  let searchNotificationsSpy: ReturnType<typeof spyOn<NotificationsServiceType, 'searchNotifications'>>;
  let mockDb: DrizzleDb;

  beforeEach(() => {
    cjsRequire.resetModules();
    cjsRequire.mockModule('../common/database/database.providers', () => ({
      DATABASE: 'DATABASE',
    }));
    cjsRequire.mockModule('../../../shared/schema', () => schema);

    const { NotificationsService } = loadIsolatedModule<{
      NotificationsService: typeof NotificationsServiceType;
    }>(cjsRequire, './notifications.service', ['NotificationsService']);
    const { NotificationsGeneratorService } = loadIsolatedModule<{
      NotificationsGeneratorService: typeof NotificationsGeneratorServiceType;
    }>(cjsRequire, './notifications-generator.service', ['NotificationsGeneratorService']);

    const pool = new PgPool({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:5432/komuno' });
    mockDb = drizzle(pool, { schema });
    patchMethod(
      mockDb,
      'select',
      vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([]),
        }),
      }),
    );

    notificationsService = new NotificationsService(mockDb);
    createNotificationSpy = spyOn(notificationsService, 'createNotification').mockResolvedValue(
      makeNotification({ id: 'notif-1' }),
    );
    searchNotificationsSpy = spyOn(notificationsService, 'searchNotifications').mockResolvedValue({
      notifications: [],
      total: 0,
    });

    service = new NotificationsGeneratorService(mockDb, notificationsService);
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('generateMemberSubscriptionReminders', () => {
    it('should create notifications for members with expiring subscriptions', async () => {
      const now = new Date();
      const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      // Mock active admins
      const mockAdmins = [
        { email: 'admin1@test.com', isActive: true },
        { email: 'admin2@test.com', isActive: true },
      ];

      // Mock members with expiring subscriptions
      const mockMembers = [
        {
          email: 'member1@test.com',
          firstName: 'John',
          lastName: 'Doe',
          status: 'active',
          subscriptionEndDate: in7Days,
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === admins ? mockAdmins : mockMembers),
          })),
        })),
      );

      const result = await service.generateMemberSubscriptionReminders();

      expect(result).toBeGreaterThan(0);
      expect(createNotificationSpy).toHaveBeenCalled();
    });

    it('should not create duplicate notifications on same day', async () => {
      const now = new Date();
      const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockMembers = [
        {
          email: 'member@test.com',
          firstName: 'John',
          lastName: 'Doe',
          status: 'active',
          subscriptionEndDate: in7Days,
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === admins ? mockAdmins : mockMembers),
          })),
        })),
      );

      // Mock existing notification from today
      searchNotificationsSpy.mockResolvedValue({
        notifications: [
          makeNotification({
            id: 'notif-1',
            createdAt: new Date(),
            entityId: 'member@test.com',
          }),
        ],
        total: 1,
      });

      const result = await service.generateMemberSubscriptionReminders();

      // Should skip creating notification because one exists from today
      expect(result).toBe(0);
    });

    it('should handle errors gracefully', async () => {
      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation(() => ({
            where: vi.fn().mockRejectedValue(new Error('DB Error')),
          })),
        })),
      );

      const result = await service.generateMemberSubscriptionReminders();

      expect(result).toBe(0);
    });

    it('should skip members without expiration date and with unsupported day thresholds', async () => {
      const now = new Date();
      const in5Days = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockMembers = [
        {
          email: 'member-no-date@test.com',
          firstName: 'No',
          lastName: 'Date',
          status: 'active',
          subscriptionEndDate: null,
        },
        {
          email: 'member-5days@test.com',
          firstName: 'Five',
          lastName: 'Days',
          status: 'active',
          subscriptionEndDate: in5Days,
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === admins ? mockAdmins : mockMembers),
          })),
        })),
      );

      const result = await service.generateMemberSubscriptionReminders();

      expect(result).toBe(0);
      expect(createNotificationSpy).not.toHaveBeenCalled();
    });

    it('should create notification when previous notification is from another day', async () => {
      const now = new Date();
      const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockMembers = [
        {
          email: 'member@test.com',
          firstName: 'John',
          lastName: 'Doe',
          status: 'active',
          subscriptionEndDate: in7Days,
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === admins ? mockAdmins : mockMembers),
          })),
        })),
      );

      searchNotificationsSpy.mockResolvedValue({
        notifications: [
          makeNotification({ id: 'notif-old', createdAt: yesterday, entityId: 'member@test.com' }),
        ],
        total: 1,
      });

      const result = await service.generateMemberSubscriptionReminders();

      expect(result).toBe(1);
      expect(createNotificationSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('generateUpcomingTaskReminders', () => {
    it('should create notifications for upcoming tasks', async () => {
      const now = new Date();
      const in2Days = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

      const mockTasks = [
        {
          id: 'task-1',
          title: 'Important Task',
          description: 'Task description',
          assignedTo: 'user@test.com',
          status: 'pending',
          dueDate: in2Days,
          priority: 'high',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockTasks),
          }),
        }),
      );

      const result = await service.generateUpcomingTaskReminders();

      expect(result).toBeGreaterThan(0);
      expect(createNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user@test.com',
          type: 'task_reminder',
          entityType: 'task',
          entityId: 'task-1',
        })
      );
    });

    it('should not create duplicate task reminders on same day', async () => {
      const now = new Date();
      const in2Days = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

      const mockTasks = [
        {
          id: 'task-1',
          title: 'Task',
          assignedTo: 'user@test.com',
          status: 'pending',
          dueDate: in2Days,
          priority: 'medium',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockTasks),
          }),
        }),
      );

      searchNotificationsSpy.mockResolvedValue({
        notifications: [
          makeNotification({
            id: 'notif-1',
            createdAt: new Date(),
            entityId: 'task-1',
          }),
        ],
        total: 1,
      });

      const result = await service.generateUpcomingTaskReminders();

      expect(result).toBe(0);
    });

    it('should skip upcoming tasks without assigned user or due date', async () => {
      const now = new Date();
      const in2Days = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

      const mockTasks = [
        {
          id: 'task-missing-assignee',
          title: 'Task without assignee',
          description: 'desc',
          assignedTo: null,
          status: 'todo',
          dueDate: in2Days,
          priority: 'low',
        },
        {
          id: 'task-missing-due',
          title: 'Task without due date',
          description: 'desc',
          assignedTo: 'user@test.com',
          status: 'todo',
          dueDate: null,
          priority: 'low',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockTasks),
          }),
        }),
      );

      const result = await service.generateUpcomingTaskReminders();

      expect(result).toBe(0);
      expect(searchNotificationsSpy).not.toHaveBeenCalled();
      expect(createNotificationSpy).not.toHaveBeenCalled();
    });

    it('should return 0 when upcoming task reminder generation fails', async () => {
      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation(() => ({
            where: vi.fn().mockRejectedValue(new Error('Upcoming tasks query failed')),
          })),
        })),
      );

      const result = await service.generateUpcomingTaskReminders();

      expect(result).toBe(0);
    });
  });

  describe('generateOverdueTaskReminders', () => {
    it('should create notifications for overdue tasks', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const mockTasks = [
        {
          id: 'task-1',
          title: 'Overdue Task',
          description: 'Task description',
          assignedTo: 'user@test.com',
          status: 'pending',
          dueDate: yesterday,
          priority: 'high',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockTasks),
          }),
        }),
      );

      const result = await service.generateOverdueTaskReminders();

      expect(result).toBeGreaterThan(0);
      expect(createNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user@test.com',
          type: 'task_reminder',
          icon: '🚨',
        })
      );
    });

    it('should skip overdue tasks without assigned user or due date', async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const mockTasks = [
        {
          id: 'overdue-missing-assignee',
          title: 'Overdue no assignee',
          description: null,
          assignedTo: null,
          status: 'todo',
          dueDate: yesterday,
          priority: 'medium',
        },
        {
          id: 'overdue-missing-due',
          title: 'Overdue no due',
          description: null,
          assignedTo: 'user@test.com',
          status: 'todo',
          dueDate: null,
          priority: 'medium',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockTasks),
          }),
        }),
      );

      const result = await service.generateOverdueTaskReminders();

      expect(result).toBe(0);
      expect(createNotificationSpy).not.toHaveBeenCalled();
    });

    it('should skip duplicate overdue reminder created the same day', async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const mockTasks = [
        {
          id: 'overdue-1',
          title: 'Overdue',
          description: 'desc',
          assignedTo: 'user@test.com',
          status: 'todo',
          dueDate: yesterday,
          priority: 'high',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockTasks),
          }),
        }),
      );

      searchNotificationsSpy.mockResolvedValue({
        notifications: [makeNotification({ id: 'today-notif', createdAt: new Date(), entityId: 'overdue-1' })],
        total: 1,
      });

      const result = await service.generateOverdueTaskReminders();

      expect(result).toBe(0);
      expect(createNotificationSpy).not.toHaveBeenCalled();
    });

    it('should return 0 when overdue task reminder generation fails', async () => {
      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation(() => ({
            where: vi.fn().mockRejectedValue(new Error('Overdue tasks query failed')),
          })),
        })),
      );

      const result = await service.generateOverdueTaskReminders();

      expect(result).toBe(0);
    });
  });

  describe('generateUpcomingEventReminders', () => {
    it('should create notifications for upcoming events', async () => {
      const now = new Date();
      const in3Days = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockEvents = [
        {
          id: 'event-1',
          title: 'Important Event',
          location: 'Conference Room',
          date: in3Days,
          status: 'published',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === events ? mockEvents : mockAdmins),
          })),
        })),
      );

      const result = await service.generateUpcomingEventReminders();

      expect(result).toBeGreaterThan(0);
      expect(createNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'admin@test.com',
          type: 'event_update',
          entityType: 'event',
          entityId: 'event-1',
        })
      );
    });

    it('should only notify on specific days before event (7, 3, 1)', async () => {
      const now = new Date();
      const in5Days = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockEvents = [
        {
          id: 'event-1',
          title: 'Event',
          location: 'Location',
          date: in5Days,
          status: 'published',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === events ? mockEvents : mockAdmins),
          })),
        })),
      );

      const result = await service.generateUpcomingEventReminders();

      // Should not create notification for 5 days (only 7, 3, 1 days)
      expect(result).toBe(0);
    });

    it('should skip duplicate event reminder created the same day', async () => {
      const now = new Date();
      const in3Days = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockEvents = [
        {
          id: 'event-same-day',
          title: 'Duplicate Event',
          location: 'HQ',
          date: in3Days,
          status: 'published',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === events ? mockEvents : mockAdmins),
          })),
        })),
      );

      searchNotificationsSpy.mockResolvedValue({
        notifications: [makeNotification({ id: 'notif-today', createdAt: new Date(), entityId: 'event-same-day' })],
        total: 1,
      });

      const result = await service.generateUpcomingEventReminders();

      expect(result).toBe(0);
      expect(createNotificationSpy).not.toHaveBeenCalled();
    });

    it('should use fallback event location when location is missing', async () => {
      const now = new Date();
      const in1Day = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      const mockAdmins = [{ email: 'admin@test.com', isActive: true }];
      const mockEvents = [
        {
          id: 'event-no-location',
          title: 'No Location Event',
          location: null,
          date: in1Day,
          status: 'published',
        },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation((table: unknown) => ({
            where: vi.fn().mockResolvedValue(table === events ? mockEvents : mockAdmins),
          })),
        })),
      );

      const result = await service.generateUpcomingEventReminders();

      expect(result).toBe(1);
      expect(createNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          body: 'No Location Event - Lieu non spécifié',
        }),
      );
    });

    it('should return 0 when event reminder generation fails', async () => {
      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation(() => ({
            where: vi.fn().mockRejectedValue(new Error('Events query failed')),
          })),
        })),
      );

      const result = await service.generateUpcomingEventReminders();

      expect(result).toBe(0);
    });
  });

  describe('notifyNewIdea', () => {
    it('should notify admins about new idea', async () => {
      const mockAdmins = [
        { email: 'admin1@test.com', role: 'super_admin', isActive: true },
        { email: 'admin2@test.com', role: 'ideas_manager', isActive: true },
      ];

      patchMethod(
        mockDb,
        'select',
        vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockAdmins),
          }),
        }),
      );

      await service.notifyNewIdea('idea-123', 'New Innovation', 'john@test.com');

      expect(createNotificationSpy).toHaveBeenCalledTimes(2);
      expect(createNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'idea_update',
          icon: '💡',
          entityType: 'idea',
          entityId: 'idea-123',
        })
      );
    });

    it('should not throw when notifyNewIdea fails', async () => {
      patchMethod(
        mockDb,
        'select',
        vi.fn().mockImplementation(() => ({
          from: vi.fn().mockImplementation(() => ({
            where: vi.fn().mockRejectedValue(new Error('Admins query failed')),
          })),
        })),
      );

      const result = await service.notifyNewIdea('idea-fail', 'Broken Idea', 'proposer@test.com');
      expect(result).toBeUndefined();
    });
  });

  describe('notifyIdeaStatusChange', () => {
    it('should notify idea proposer about status change', async () => {
      await service.notifyIdeaStatusChange(
        'idea-123',
        'My Idea',
        'pending',
        'approved',
        'proposer@test.com'
      );

      expect(createNotificationSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'proposer@test.com',
          type: 'idea_update',
          icon: '🔄',
          entityType: 'idea',
          entityId: 'idea-123',
        })
      );
    });

    it('should not throw when notifyIdeaStatusChange fails', async () => {
      createNotificationSpy.mockRejectedValue(new Error('Notification send failed'));

      const result = await service.notifyIdeaStatusChange(
        'idea-fail',
        'Failing Idea',
        'pending',
        'rejected',
        'proposer@test.com',
      );
      expect(result).toBeUndefined();
    });
  });

  describe('generateAllNotifications', () => {
    it('should call all generation methods and return totals', async () => {
      spyOn(service, 'generateMemberSubscriptionReminders').mockResolvedValue(2);
      spyOn(service, 'generateUpcomingTaskReminders').mockResolvedValue(3);
      spyOn(service, 'generateOverdueTaskReminders').mockResolvedValue(1);
      spyOn(service, 'generateUpcomingEventReminders').mockResolvedValue(4);

      const result = await service.generateAllNotifications();

      expect(result).toEqual({
        memberSubscriptions: 2,
        upcomingTasks: 3,
        overdueTasks: 1,
        upcomingEvents: 4,
        total: 10,
      });
    });
  });
});
