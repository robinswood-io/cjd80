import type { Notification } from '@/shared/schema';

export interface ParsedGroupedNotifications {
  groupId: string;
  count: number;
  unreadCount: number;
  notifications: Notification[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function toNotificationDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    return new Date(value);
  }
  return new Date();
}

export function getNotificationMetadataField(
  metadata: unknown,
  key: 'projectId' | 'offerId',
): string | undefined {
  if (!isRecord(metadata)) {
    return undefined;
  }
  const value: unknown = metadata[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function parseNotification(value: unknown): Notification | null {
  if (!isRecord(value)) return null;
  const { id, userId, type, title, body, isRead } = value;
  if (
    typeof id !== 'string' ||
    typeof type !== 'string' ||
    typeof title !== 'string' ||
    typeof body !== 'string'
  ) {
    return null;
  }
  return {
    id,
    userId: typeof userId === 'string' ? userId : '',
    type,
    title,
    body,
    icon: typeof value['icon'] === 'string' ? value['icon'] : null,
    isRead: typeof isRead === 'boolean' ? isRead : false,
    metadata: value['metadata'] ?? {},
    entityType: typeof value['entityType'] === 'string' ? value['entityType'] : null,
    entityId: typeof value['entityId'] === 'string' ? value['entityId'] : null,
    relatedProjectId: typeof value['relatedProjectId'] === 'string' ? value['relatedProjectId'] : null,
    relatedOfferId: typeof value['relatedOfferId'] === 'string' ? value['relatedOfferId'] : null,
    createdAt: toNotificationDate(value['createdAt']),
    updatedAt: toNotificationDate(value['updatedAt']),
  };
}

export function parseNotificationsPayload(value: unknown): {
  notifications: Notification[];
  total: number;
} {
  if (!isRecord(value)) {
    return { notifications: [], total: 0 };
  }
  const rawList = isUnknownArray(value['notifications']) ? value['notifications'] : [];
  const notifications = rawList
    .map(parseNotification)
    .filter((item): item is Notification => item !== null);
  const total = typeof value['total'] === 'number' ? value['total'] : notifications.length;
  return { notifications, total };
}

export function parseGroupedNotificationsPayload(value: unknown): ParsedGroupedNotifications[] {
  if (!isUnknownArray(value)) return [];
  return value.reduce<ParsedGroupedNotifications[]>((acc, item) => {
    if (!isRecord(item) || typeof item['groupId'] !== 'string') return acc;
    const rawList = isUnknownArray(item['notifications']) ? item['notifications'] : [];
    const notifications = rawList
      .map(parseNotification)
      .filter((notif): notif is Notification => notif !== null);
    acc.push({
      groupId: item['groupId'],
      count: typeof item['count'] === 'number' ? item['count'] : notifications.length,
      unreadCount: typeof item['unreadCount'] === 'number' ? item['unreadCount'] : 0,
      notifications,
    });
    return acc;
  }, []);
}

export function parseUnreadCountPayload(value: unknown): number | null {
  if (!isRecord(value) || typeof value['unreadCount'] !== 'number') {
    return null;
  }
  return value['unreadCount'];
}

export function parseMarkedCountPayload(value: unknown): number {
  if (!isRecord(value) || typeof value['marked'] !== 'number') {
    return 0;
  }
  return value['marked'];
}
