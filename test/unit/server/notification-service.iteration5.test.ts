import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import webPush from 'web-push';
import {
  asRecord,
  createIsolatedRequire,
  getSpyArg,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../utils/bun-test-compat';

type SubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
};

type NotificationPayload = {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  actions?: Array<{ action: string; title: string }>;
};

type RuntimeNotificationPayload = Omit<NotificationPayload, 'data' | 'actions'> & {
  data?: unknown;
  actions?: unknown;
};

type PushSubscriptionInternal = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
  createdAt?: Date;
};

type NotificationServiceLike = {
  sendToSubscription: (
    subscription: SubscriptionInput,
    payload: RuntimeNotificationPayload,
  ) => Promise<boolean>;
  sendToAll: (payload: NotificationPayload) => Promise<{ sent: number; failed: number }>;
  removeSubscription: (endpoint: string) => Promise<boolean>;
};

type NotificationServiceInternal = NotificationServiceLike & {
  subscriptions: Map<string, PushSubscriptionInternal>;
  isLoaded: boolean;
  batchSize: number;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceInternal;
};

type PreparedModules = {
  serviceModule: NotificationServiceModule;
  sendNotificationSpy: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const baseSubscription: SubscriptionInput = {
  endpoint: 'https://push.example/subscription/123',
  p256dh: 'p256dh-key',
  auth: 'auth-key',
  userId: 'user@example.com',
};

const basePayload: NotificationPayload = {
  title: 'Test notification',
  body: 'Body',
  data: { type: 'test' },
};

const asInternal = (service: NotificationServiceInternal): NotificationServiceInternal => {
  return service;
};

const configureVapidEnv = (enabled: boolean): void => {
  if (!enabled) {
    stubEnv('VAPID_PUBLIC_KEY', undefined);
    stubEnv('VAPID_PRIVATE_KEY', undefined);
    stubEnv('VAPID_SUBJECT', undefined);
    return;
  }

  const vapidKeys = webPush.generateVAPIDKeys();
  stubEnv('VAPID_PUBLIC_KEY', vapidKeys.publicKey);
  stubEnv('VAPID_PRIVATE_KEY', vapidKeys.privateKey);
  stubEnv('VAPID_SUBJECT', 'mailto:test@example.com');
};

const prepareModules = async (
  vapidEnabled: boolean,
  batchSize?: string,
): Promise<PreparedModules> => {
  cjsRequire.resetModules();
  configureVapidEnv(vapidEnabled);
  stubEnv('PUSH_BATCH_SIZE', batchSize);

  const sendNotificationSpy = vi.fn(async () => undefined);

  cjsRequire.mockModule('../../../server/db.js', () => ({
    runDbQuery: vi.fn(async () => []),
    db: {
      select: vi.fn(() => ({ from: vi.fn(() => []) })),
      insert: vi.fn(() => ({ values: vi.fn(async () => undefined) })),
      update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn(async () => undefined) })) })),
      delete: vi.fn(() => ({ where: vi.fn(async () => undefined) })),
    },
  }));
  cjsRequire.mockModule('../../../server/lib/logger.js', () => ({
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    },
  }));
  cjsRequire.mockModule('web-push', () => ({
    default: {
      setVapidDetails: vi.fn(),
      sendNotification: sendNotificationSpy,
      generateVAPIDKeys: webPush.generateVAPIDKeys,
    },
  }));

  const serviceModule = loadIsolatedModule<NotificationServiceModule>(
    cjsRequire,
    '../../../server/notification-service.js',
    ['NotificationService'],
  );

  return {
    serviceModule,
    sendNotificationSpy,
  };
};

describe('server/notification-service.js - iteration 5 targeted tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
    stubEnv('PUSH_BATCH_SIZE', undefined);
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('normalizes empty icon, badge, tag and invalid data/actions payloads', async () => {
    const { serviceModule, sendNotificationSpy } = await prepareModules(true);
    const service = new serviceModule.NotificationService();

    const runtimePayload: RuntimeNotificationPayload = {
      title: 'Runtime payload',
      body: 'Body',
      icon: '   ',
      badge: '',
      tag: '   ',
      data: null,
      actions: { action: 'invalid-shape' },
    };

    const result = await service.sendToSubscription(
      baseSubscription,
      runtimePayload,
    );

    expect(result).toBe(true);
    expect(sendNotificationSpy).toHaveBeenCalledTimes(1);

    const secondArg = getSpyArg(sendNotificationSpy.mock.calls, 0, 1);
    expect(typeof secondArg).toBe('string');
    if (typeof secondArg !== 'string') {
      throw new Error('Expected serialized JSON string payload');
    }
    const parsedPayload = asRecord(JSON.parse(secondArg));

    expect(parsedPayload['icon']).toBe('/icon-192.svg');
    expect(parsedPayload['badge']).toBe('/icon-192.svg');
    expect(parsedPayload['tag']).toBe('default');
    expect(parsedPayload['data']).toEqual({});
    expect(parsedPayload['actions']).toEqual([]);
  });

  it('removes subscription when statusCode is a numeric string', async () => {
    const { serviceModule, sendNotificationSpy } = await prepareModules(true);
    const service = new serviceModule.NotificationService();

    sendNotificationSpy.mockRejectedValueOnce({
      statusCode: '410',
      message: 'Gone',
    });

    const removeSpy = vi.spyOn(service, 'removeSubscription').mockResolvedValue(true);

    const result = await service.sendToSubscription(baseSubscription, basePayload);

    expect(result).toBe(false);
    expect(removeSpy).toHaveBeenCalledWith(baseSubscription.endpoint);
  });

  it('keeps subscription when statusCode is a non-numeric string', async () => {
    const { serviceModule, sendNotificationSpy } = await prepareModules(true);
    const service = new serviceModule.NotificationService();

    sendNotificationSpy.mockRejectedValueOnce({
      statusCode: 'invalid-status',
      message: 'Temporary failure',
    });

    const removeSpy = vi.spyOn(service, 'removeSubscription').mockResolvedValue(true);

    const result = await service.sendToSubscription(baseSubscription, basePayload);

    expect(result).toBe(false);
    expect(removeSpy).not.toHaveBeenCalled();
  });

  it('caps PUSH_BATCH_SIZE to 100 for large configured values', async () => {
    const { serviceModule } = await prepareModules(true, '500');
    const service = new serviceModule.NotificationService();
    const internalService = asInternal(service);

    internalService.isLoaded = true;
    for (let index = 0; index < 101; index += 1) {
      internalService.subscriptions.set(`sub-${index}`, {
        endpoint: `https://push.example/subscription/${index}`,
        p256dh: `k-${index}`,
        auth: `a-${index}`,
      });
    }

    expect(internalService.batchSize).toBe(100);

    const sendSpy = vi.spyOn(service, 'sendToSubscription').mockResolvedValue(true);
    const result = await service.sendToAll(basePayload);

    expect(result).toEqual({ sent: 101, failed: 0 });
    expect(sendSpy).toHaveBeenCalledTimes(101);
  });
});
