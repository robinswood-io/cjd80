import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import webPush from 'web-push';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  runAllTimersAsync,
  stubEnv,
  unstubAllEnvs,
} from '../../utils/bun-test-compat';

type SubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
};

type NotificationServiceLike = {
  ensureLoaded: () => Promise<void>;
  loadSubscriptions: () => Promise<void>;
  addSubscription: (subscription: SubscriptionInput) => Promise<boolean>;
  sendToAll: (payload: { title: string; body: string }) => Promise<{ sent: number; failed: number }>;
  startBackgroundLoad: () => void;
};

type NotificationServiceInternal = NotificationServiceLike & {
  isLoaded: boolean;
  subscriptions: Map<string, SubscriptionInput>;
  getEndpointPreview: (endpoint: string) => string;
  getStatusCode: (error: unknown) => number | null;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceInternal;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const asInternal = (service: NotificationServiceInternal): NotificationServiceInternal => {
  return service;
};

const configureVapidEnv = (): void => {
  const vapidKeys = webPush.generateVAPIDKeys();
  stubEnv('VAPID_PUBLIC_KEY', vapidKeys.publicKey);
  stubEnv('VAPID_PRIVATE_KEY', vapidKeys.privateKey);
  stubEnv('VAPID_SUBJECT', 'mailto:iteration8@example.com');
};

const prepareModules = async (): Promise<NotificationServiceModule> => {
  cjsRequire.resetModules();
  configureVapidEnv();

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
      sendNotification: vi.fn(async () => undefined),
      generateVAPIDKeys: webPush.generateVAPIDKeys,
    },
  }));

  return loadIsolatedModule<NotificationServiceModule>(
    cjsRequire,
    '../../../server/notification-service.js',
    ['NotificationService'],
  );
};

describe('server/notification-service.js - iteration 8 targeted branches', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  afterEach(async () => {
    try {
      await runAllTimersAsync();
    } catch {
      // No fake timers active for this test; nothing to flush.
    }
    vi.useRealTimers();
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('ensureLoaded triggers loadSubscriptions when service is not loaded', async () => {
    const serviceModule = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    internal.isLoaded = false;
    const loadSpy = vi.spyOn(service, 'loadSubscriptions').mockResolvedValue(undefined);

    await service.ensureLoaded();

    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('addSubscription returns false for invalid subscription payload', async () => {
    const serviceModule = await prepareModules();
    const service = new serviceModule.NotificationService();

    vi.spyOn(service, 'ensureLoaded').mockResolvedValue(undefined);

    const result = await service.addSubscription({
      endpoint: '',
      p256dh: 'p256dh-key',
      auth: 'auth-key',
    });

    expect(result).toBe(false);
  });

  it('ensureLoaded does not call loadSubscriptions when already loaded', async () => {
    const serviceModule = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    internal.isLoaded = true;
    const loadSpy = vi.spyOn(service, 'loadSubscriptions').mockResolvedValue(undefined);

    await service.ensureLoaded();

    expect(loadSpy).not.toHaveBeenCalled();
  });

  it('startBackgroundLoad catches rejected loadSubscriptions without throwing', async () => {
    const serviceModule = await prepareModules();
    const service = new serviceModule.NotificationService();

    vi.useFakeTimers();
    vi.spyOn(service, 'loadSubscriptions').mockRejectedValue(new Error('background-load-failed'));

    expect(() => service.startBackgroundLoad()).not.toThrow();
    await runAllTimersAsync();
    await Promise.resolve();
  });

  it('sendToAll returns immediately with zero counts when no subscriptions exist', async () => {
    const serviceModule = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    internal.isLoaded = true;
    internal.subscriptions.clear();

    const result = await service.sendToAll({
      title: 'No subscribers',
      body: 'No-op',
    });

    expect(result).toEqual({ sent: 0, failed: 0 });
  });

  it('covers endpoint short preview and status code parsing branches', async () => {
    const serviceModule = await prepareModules();
    const service = new serviceModule.NotificationService();
    const internal = asInternal(service);

    const shortPreview = internal.getEndpointPreview('https://push.example/sub-short');
    const numericStatus = internal.getStatusCode({ statusCode: 400 });
    const stringStatus = internal.getStatusCode({ statusCode: '404' });

    expect(shortPreview).toBe('https://push.example/sub-short');
    expect(numericStatus).toBe(400);
    expect(stringStatus).toBe(404);
  });
});
