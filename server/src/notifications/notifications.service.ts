import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE } from '../common/database/database.providers';
import type { DrizzleDb } from '../common/database/types';
import {
  notifications,
  type Notification,
  type InsertNotification,
  type UpdateNotification,
} from '../../../shared/schema';
import { eq, and, desc, sql } from 'drizzle-orm';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function scalarString(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  return null;
}

function formatError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? 'Erreur inconnue';
  } catch {
    return 'Erreur inconnue';
  }
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(@Inject(DATABASE) private db: DrizzleDb) {}

  private requireRow(rows: Notification[], message: string): Notification {
    const row = rows[0];
    if (!row) {
      throw new NotFoundException(message);
    }
    return row;
  }

  /**
   * Create a new notification
   */
  async createNotification(data: InsertNotification): Promise<Notification> {
    try {
      const result = await this.db
        .insert(notifications)
        .values({
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      const created = this.requireRow(result, 'Notification non créée');
      this.logger.debug(`Notification créée: ${created.id}`);
      return created;
    } catch (error) {
      this.logger.error(`Erreur création notification: ${formatError(error)}`);
      throw error;
    }
  }

  /**
   * Get all notifications for a user
   */
  async getNotificationsByUser(userId: string): Promise<Notification[]> {
    return this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  /**
   * Get notifications grouped by project
   */
  async getNotificationsByProject(
    userId: string,
    projectId: string
  ): Promise<Notification[]> {
    return this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(
            sql`metadata->>'projectId'`,
            projectId
          )
        )
      )
      .orderBy(desc(notifications.createdAt));
  }

  /**
   * Get notifications grouped by offer
   */
  async getNotificationsByOffer(
    userId: string,
    offerId: string
  ): Promise<Notification[]> {
    return this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(
            sql`metadata->>'offerId'`,
            offerId
          )
        )
      )
      .orderBy(desc(notifications.createdAt));
  }

  /**
   * Get grouped notifications (organized by entity)
   * Returns notifications grouped by project, offer, or entity
   */
  async getGroupedNotifications(
    userId: string,
    groupBy: 'project' | 'offer' | 'entity' = 'project'
  ): Promise<Record<string, Notification[]>> {
    const userNotifications = await this.getNotificationsByUser(userId);
    const grouped: Record<string, Notification[]> = {};

    for (const notif of userNotifications) {
      let groupKey = 'ungrouped';
      const metadata = isPlainRecord(notif.metadata) ? notif.metadata : {};
      const projectId = scalarString(metadata['projectId']);
      const offerId = scalarString(metadata['offerId']);

      if (groupBy === 'project' && projectId) {
        groupKey = projectId;
      } else if (groupBy === 'offer' && offerId) {
        groupKey = offerId;
      } else if (groupBy === 'entity' && notif.entityId) {
        groupKey = `${notif.entityType}:${notif.entityId}`;
      }

      const bucket = grouped[groupKey] ?? [];
      bucket.push(notif);
      grouped[groupKey] = bucket;
    }

    return grouped;
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(userId: string): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      );

    return result[0]?.count || 0;
  }

  /**
   * Get unread count by project
   */
  async getUnreadCountByProject(
    userId: string,
    projectId: string
  ): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false),
          eq(sql`metadata->>'projectId'`, projectId)
        )
      );

    return result[0]?.count || 0;
  }

  /**
   * Get unread count by offer
   */
  async getUnreadCountByOffer(
    userId: string,
    offerId: string
  ): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false),
          eq(sql`metadata->>'offerId'`, offerId)
        )
      );

    return result[0]?.count || 0;
  }

  /**
   * Mark notification as read
   */
  async markAsReadForUser(notificationId: string, userId: string): Promise<Notification> {
    const result = await this.db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning();

    return this.requireRow(result, `Notification ${notificationId} introuvable`);
  }

  async markAsRead(notificationId: string): Promise<Notification> {
    const result = await this.db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(eq(notifications.id, notificationId))
      .returning();

    return this.requireRow(result, `Notification ${notificationId} introuvable`);
  }

  /**
   * Mark multiple notifications as read
   */
  async markMultipleAsReadForUser(userId: string, notificationIds: string[]): Promise<number> {
    if (!notificationIds.length) return 0;

    const result = await this.db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(and(eq(notifications.userId, userId), sql`${notifications.id} = ANY(${notificationIds})`))
      .returning();

    return result.length;
  }

  async markMultipleAsRead(notificationIds: string[]): Promise<number> {
    if (!notificationIds.length) return 0;

    const result = await this.db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(sql`${notifications.id} = ANY(${notificationIds})`)
      .returning();

    return result.length;
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string): Promise<number> {
    const result = await this.db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      )
      .returning();

    return result.length;
  }

  /**
   * Mark all notifications as read for a project
   */
  async markProjectAsRead(userId: string, projectId: string): Promise<number> {
    const result = await this.db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false),
          eq(sql`metadata->>'projectId'`, projectId)
        )
      )
      .returning();

    return result.length;
  }

  /**
   * Update notification metadata
   */
  async updateNotificationForUser(
    notificationId: string,
    userId: string,
    data: UpdateNotification
  ): Promise<Notification> {
    const updateData: Partial<Notification> = { updatedAt: new Date() };

    if (data.isRead !== undefined) {
      updateData.isRead = data.isRead;
    }

    if (data.metadata !== undefined) {
      updateData.metadata = data.metadata;
    }

    const result = await this.db
      .update(notifications)
      .set(updateData)
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning();

    return this.requireRow(result, `Notification ${notificationId} introuvable`);
  }

  async updateNotification(
    notificationId: string,
    data: UpdateNotification
  ): Promise<Notification> {
    const updateData: Partial<Notification> = { updatedAt: new Date() };

    if (data.isRead !== undefined) {
      updateData.isRead = data.isRead;
    }

    if (data.metadata !== undefined) {
      updateData.metadata = data.metadata;
    }

    const result = await this.db
      .update(notifications)
      .set(updateData)
      .where(eq(notifications.id, notificationId))
      .returning();

    return this.requireRow(result, `Notification ${notificationId} introuvable`);
  }

  /**
   * Delete notification
   */
  async deleteNotificationForUser(notificationId: string, userId: string): Promise<boolean> {
    const result = await this.db
      .delete(notifications)
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning();

    return result.length > 0;
  }

  async deleteNotification(notificationId: string): Promise<boolean> {
    const result = await this.db
      .delete(notifications)
      .where(eq(notifications.id, notificationId))
      .returning();

    return result.length > 0;
  }

  /**
   * Delete old notifications (older than X days)
   */
  async deleteOldNotifications(days: number = 30): Promise<number> {
    const result = await this.db
      .delete(notifications)
      .where(
        sql`${notifications.createdAt} < NOW() - INTERVAL '1 day' * ${days}`
      )
      .returning();

    this.logger.log(`Suppression de ${result.length} notifications anciennes`);
    return result.length;
  }

  /**
   * Search notifications with filters
   */
  async searchNotifications(
    userId: string,
    filters: {
      type?: string;
      isRead?: boolean;
      projectId?: string;
      offerId?: string;
      entityType?: string;
      entityId?: string;
      limit?: number;
      offset?: number;
    }
  ): Promise<{ notifications: Notification[]; total: number }> {
    const conditions = [eq(notifications.userId, userId)];

    if (filters.type) {
      conditions.push(eq(notifications.type, filters.type));
    }

    if (filters.isRead !== undefined) {
      conditions.push(eq(notifications.isRead, filters.isRead));
    }

    if (filters.projectId) {
      conditions.push(eq(sql`metadata->>'projectId'`, filters.projectId));
    }

    if (filters.offerId) {
      conditions.push(eq(sql`metadata->>'offerId'`, filters.offerId));
    }

    if (filters.entityType) {
      conditions.push(eq(notifications.entityType, filters.entityType));
    }

    if (filters.entityId) {
      conditions.push(eq(notifications.entityId, filters.entityId));
    }

    // Get total count
    const countResult = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(...conditions));

    const total = countResult[0]?.count || 0;

    // Get paginated results
    const notifs = await this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(filters.limit || 20)
      .offset(filters.offset || 0);

    return { notifications: notifs, total };
  }

  /**
   * Get notification statistics
   */
  async getStatistics(): Promise<{
    total: number;
    unread: number;
    read: number;
    byType: Record<string, number>;
    byDay: Record<string, number>;
  }> {
    try {
      // Total notifications
      const totalResult = await this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications);
      const total = totalResult[0]?.count || 0;

      // Unread notifications
      const unreadResult = await this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(eq(notifications.isRead, false));
      const unread = unreadResult[0]?.count || 0;

      // Read notifications
      const read = total - unread;

      // By type
      const byTypeResult = await this.db
        .select({
          type: notifications.type,
          count: sql<number>`count(*)::int`,
        })
        .from(notifications)
        .groupBy(notifications.type);

      const byType: Record<string, number> = {};
      for (const row of byTypeResult) {
        byType[row.type] = row.count;
      }

      // By day (last 30 days)
      const byDayResult = await this.db
        .select({
          day: sql<string>`DATE(created_at)`,
          count: sql<number>`count(*)::int`,
        })
        .from(notifications)
        .where(
          sql`created_at >= NOW() - INTERVAL '30 days'`
        )
        .groupBy(sql`DATE(created_at)`)
        .orderBy(sql`DATE(created_at) DESC`);

      const byDay: Record<string, number> = {};
      for (const row of byDayResult) {
        byDay[row.day] = row.count;
      }

      return {
        total,
        unread,
        read,
        byType,
        byDay,
      };
    } catch (error) {
      this.logger.error(`Erreur récupération statistiques: ${formatError(error)}`);
      throw error;
    }
  }
}
