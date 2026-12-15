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

type StoredSubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userEmail: string | null;
};

type NotificationServiceLike = {
  loadSubscriptions: () => Promise<void>;
  addSubscription: (subscription: SubscriptionInput) => Promise<boolean>;
  sendToSubscription: (
    subscription: SubscriptionInput,
    payload: NotificationPayload,
  ) => Promise<boolean>;
};

type NotificationServiceInternal = NotificationServiceLike & {
  isLoaded: boolean;
  subscriptions: Map<string, SubscriptionInput>;
  getStatusCode: (error: unknown) => number | null;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceInternal;
};

type PreparedModules = {
  serviceModule: NotificationServiceModule;
  runDbQuerySpy: ReturnType<typeof vi.fn>;
  sendNotificationSpy: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const asInternal = (service: NotificationServiceInternal): NotificationServiceInternal => {
  return service;
};

const configureVapidEnv = (): void => {
  const vapidKeys = webPush.generateVAPIDKeys();
  stubEnv('VAPID_PUBLIC_KEY', vapidKeys.publicKey);
  stubEnv('VAPID_PRIVATE_KEY', vapidKeys.privateKey);
  stubEnv('VAPID_SUBJECT', 'mailto:iteration10@example.com');
};

const prepareModules = async (): Promise<PreparedModules> => {
  cjsRequire.resetModules();
  configureVapidEnv();

  const runDbQuerySpy = vi.fn(async (queryFn?: () => unknown, profile?: string): Promise<unknown> => {
    if (profile === 'background') {
      return [];
    }
    return queryFn ? queryFn() : undefined;
  });
  const sendNotificationSpy = vi.fn(async () => undefined);

  cjsRequire.mockModule('../../../server/db.js', () => ({
    runDbQuery: runDbQuerySpy,
    db: {
      select: vi.fn(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn(() => []) })) })) })),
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
    runDbQuerySpy,
    sendNotificationSpy,
  };
};

describe('server/notification-service.js - iteration 10 targeted branches', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('maps userEmail to userId (truthy and falsy) when loading subscriptions', async () => {
    const { serviceModule, runDbQuerySpy } = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    const rows: [StoredSubscriptionRow, StoredSubscriptionRow] = [
      {
        endpoint: 'https://push.example/subs/with-user',
        p256dh: 'k1',
        auth: 'a1',
        userEmail: 'owner@example.com',
      },
      {
        endpoint: 'https://push.example/subs/without-user',
        p256dh: 'k2',
        auth: 'a2',
        userEmail: '',
      },
    ];

    runDbQuerySpy.mockResolvedValueOnce(rows);

    await service.loadSubscriptions();

    expect(internal.subscriptions.get(rows[0].endpoint)?.userId).toBe(
      'owner@example.com',
    );
    expect(internal.subscriptions.get(rows[1].endpoint)?.userId).toBeUndefined();
  });

  it('handles non-Error rejection during loadSubscriptions', async () => {
    const { serviceModule, runDbQuerySpy } = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    runDbQuerySpy.mockRejectedValueOnce('db-unavailable');

    await service.loadSubscriptions();

    expect(internal.isLoaded).toBe(true);
  });

  it('adds subscription through insert path with userId omitted', async () => {
    const { serviceModule, runDbQuerySpy } = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    internal.isLoaded = true;
    runDbQuerySpy
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(undefined);

    const result = await service.addSubscription({
      endpoint: 'https://push.example/subs/new',
      p256dh: 'kn',
      auth: 'an',
    });

    expect(result).toBe(true);
    expect(internal.subscriptions.has('https://push.example/subs/new')).toBe(
      true,
    );
  });

  it('adds subscription through update path with explicit userId', async () => {
    const { serviceModule, runDbQuerySpy } = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    internal.isLoaded = true;
    runDbQuerySpy
      .mockResolvedValueOnce([{ endpoint: 'https://push.example/subs/existing' }])
      .mockResolvedValueOnce(undefined);

    const result = await service.addSubscription({
      endpoint: 'https://push.example/subs/existing',
      p256dh: 'ke',
      auth: 'ae',
      userId: 'editor@example.com',
    });

    expect(result).toBe(true);
    expect(
      internal.subscriptions.get('https://push.example/subs/existing')?.userId,
    ).toBe('editor@example.com');
  });

  it('keeps explicit icon/badge/tag/actions and handles Error rejection branch', async () => {
    const { serviceModule, sendNotificationSpy } = await prepareModules();
    const service = new serviceModule.NotificationService();

    const subscription: SubscriptionInput = {
      endpoint: 'https://push.example/subs/payload',
      p256dh: 'kp',
      auth: 'ap',
    };
    const payload: NotificationPayload = {
      title: 'Payload branch',
      body: 'Explicit values',
      icon: '/custom/icon.svg',
      badge: '/custom/badge.svg',
      tag: 'custom-tag',
      data: { scope: 'iteration-10' },
      actions: [{ action: 'open', title: 'Ouvrir' }],
    };

    const success = await service.sendToSubscription(subscription, payload);
    expect(success).toBe(true);

    const serializedPayload = getSpyArg(sendNotificationSpy.mock.calls, 0, 1);
    expect(typeof serializedPayload).toBe('string');
    if (typeof serializedPayload !== 'string') {
      throw new Error('Expected serialized JSON string payload');
    }
    const parsedPayload = asRecord(JSON.parse(serializedPayload));
    expect(parsedPayload['icon']).toBe('/custom/icon.svg');
    expect(parsedPayload['badge']).toBe('/custom/badge.svg');
    expect(parsedPayload['tag']).toBe('custom-tag');
    expect(parsedPayload['actions']).toEqual([{ action: 'open', title: 'Ouvrir' }]);

    sendNotificationSpy.mockRejectedValueOnce(new Error('push-error'));
    const failed = await service.sendToSubscription(subscription, payload);
    expect(failed).toBe(false);
  });

  it('returns null status code when error is null', async () => {
    const { serviceModule } = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    expect(internal.getStatusCode(null)).toBeNull();
  });
});
