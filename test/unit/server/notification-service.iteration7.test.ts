import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import webPush from 'web-push';
import {
  createIsolatedRequire,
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

type IdeaStatusPayload = {
  title: string;
  status: string;
};

type NotificationServiceLike = {
  loadSubscriptions: () => Promise<void>;
  sendToSubscription: (
    subscription: SubscriptionInput,
    payload: NotificationPayload,
  ) => Promise<boolean>;
  sendToAll: (payload: NotificationPayload) => Promise<{ sent: number; failed: number }>;
  notifyIdeaStatusChange: (idea: IdeaStatusPayload) => Promise<void>;
  removeSubscription: (endpoint: string) => Promise<boolean>;
};

type NotificationServiceInternals = NotificationServiceLike & {
  isLoaded: boolean;
  loadingPromise: Promise<void> | null;
  subscriptions: Map<string, SubscriptionInput>;
  getEndpointPreview: (endpoint: string) => string;
  getStatusCode: (error: unknown) => number | null;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceInternals;
  notificationService?: {
    loadingPromise?: Promise<unknown> | null;
  };
};

type PreparedModules = {
  serviceModule: NotificationServiceModule;
  sendNotificationSpy: ReturnType<typeof vi.fn>;
  runDbQuerySpy: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const baseSubscription: SubscriptionInput = {
  endpoint: 'https://push.example/subscription/iteration7',
  p256dh: 'p256dh-key',
  auth: 'auth-key',
  userId: 'iteration7@example.com',
};

const basePayload: NotificationPayload = {
  title: 'Iteration 7',
  body: 'Notification body',
  data: { type: 'iteration-7' },
};

const asInternals = (service: NotificationServiceInternals): NotificationServiceInternals => {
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
  stubEnv('VAPID_SUBJECT', 'mailto:iteration7@example.com');
};

const prepareModules = async (vapidEnabled = true): Promise<PreparedModules> => {
  cjsRequire.resetModules();
  configureVapidEnv(vapidEnabled);

  const sendNotificationSpy = vi.fn(async () => undefined);
  const runDbQuerySpy = vi.fn(async () => []);

  cjsRequire.mockModule('../../../server/db.js', () => ({
    runDbQuery: runDbQuerySpy,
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

  // Stabilise les tests: le module démarre un chargement async via singleton exporté.
  if (serviceModule.notificationService?.loadingPromise) {
    await serviceModule.notificationService.loadingPromise.catch(() => undefined);
  }

  return { serviceModule, sendNotificationSpy, runDbQuerySpy };
};

describe('server/notification-service.js - iteration 7 targeted branches', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('returns existing loadingPromise when one is already in progress', async () => {
    const { serviceModule } = await prepareModules(true);

    const service = new serviceModule.NotificationService();
    const internal = asInternals(service);

    const pendingPromise = Promise.resolve();
    internal.loadingPromise = pendingPromise;

    const secondLoadPromise = service.loadSubscriptions();
    expect(internal.loadingPromise).toBe(pendingPromise);

    await secondLoadPromise;
  });

  it('falls back to degraded mode when DB loader throws a non-Error value', async () => {
    const { serviceModule, runDbQuerySpy } = await prepareModules(true);
    runDbQuerySpy.mockRejectedValueOnce('database-unavailable');
    const service = new serviceModule.NotificationService();
    const internal = asInternals(service);

    await service.loadSubscriptions();

    expect(internal.isLoaded).toBe(true);
    expect(internal.loadingPromise).toBeNull();
    expect(internal.subscriptions.size).toBe(0);
  });

  it('returns false without removing subscription when push error has no statusCode', async () => {
    const { serviceModule, sendNotificationSpy } = await prepareModules(true);
    const service = new serviceModule.NotificationService();

    sendNotificationSpy.mockRejectedValueOnce({ message: 'temporary transport failure' });
    const removeSpy = vi.spyOn(service, 'removeSubscription').mockResolvedValue(true);

    const result = await service.sendToSubscription(baseSubscription, basePayload);

    expect(result).toBe(false);
    expect(removeSpy).not.toHaveBeenCalled();
  });

  it('uses mapped and fallback titles for idea status change notifications', async () => {
    const { serviceModule } = await prepareModules(true);
    const service = new serviceModule.NotificationService();

    const sendToAllSpy = vi.spyOn(service, 'sendToAll').mockResolvedValue({ sent: 0, failed: 0 });

    await service.notifyIdeaStatusChange({ title: 'Idée A', status: 'approuvée' });
    await service.notifyIdeaStatusChange({ title: 'Idée B', status: 'statut-inconnu' });

    expect(sendToAllSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ title: '✅ Votre idée a été approuvée' }),
    );
    expect(sendToAllSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ title: 'Statut de votre idée mis à jour' }),
    );
  });

  it('returns truncated endpoint preview and null status code for object without statusCode', async () => {
    const { serviceModule } = await prepareModules(true);
    const service = new serviceModule.NotificationService();
    const internal = asInternals(service);

    const longEndpoint = `https://push.example/${'x'.repeat(120)}`;
    const preview = internal.getEndpointPreview(longEndpoint);
    const statusCode = internal.getStatusCode({ message: 'missing-status-code' });

    expect(preview.endsWith('...')).toBe(true);
    expect(preview.length).toBe(63);
    expect(statusCode).toBeNull();
  });
});
