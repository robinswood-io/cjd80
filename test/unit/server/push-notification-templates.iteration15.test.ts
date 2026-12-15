import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  stubEnv,
  unstubAllEnvs,
} from '../../utils/bun-test-compat';

type NotificationPayload = {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  actions?: Array<{ action: string; title: string }>;
};

type PushSubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
};

type NotificationServiceLike = {
  removeSubscription: (endpoint: string) => Promise<boolean>;
  sendToSubscription: (
    subscription: PushSubscriptionInput,
    payload: NotificationPayload,
  ) => Promise<boolean>;
};

type NotificationServiceInternals = NotificationServiceLike & {
  batchSize: number;
  getEndpointPreview: (endpoint: string) => string;
  getStatusCode: (error: unknown) => number | null;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceInternals;
};

type PreparedDeps = {
  sendNotificationMock: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);
const notificationModulePath = cjsRequire.resolve('../../../server/notification-service.js');
const dbModulePath = cjsRequire.resolve('../../../server/db.js');
const loggerModulePath = cjsRequire.resolve('../../../server/lib/logger.js');
const webPushModulePath = cjsRequire.resolve('web-push');

const asInternals = (service: NotificationServiceInternals): NotificationServiceInternals => {
  return service;
};

function setupDependencies(options?: { batchSize?: string }): PreparedDeps {
  cjsRequire.resetModules();

  stubEnv('VAPID_PUBLIC_KEY', 'iteration15-public');
  stubEnv('VAPID_PRIVATE_KEY', 'iteration15-private');
  stubEnv('VAPID_SUBJECT', 'mailto:iteration15@example.com');
  stubEnv('PUSH_BATCH_SIZE', options?.batchSize);

  cjsRequire.mockModule(dbModulePath, () => ({
    pool: {},
    dbResilience: {},
    QUERY_TIMEOUT_PROFILES: {},
    runDbQuery: vi.fn(async (_queryFn: () => unknown, profile: string) => {
      if (profile === 'background' || profile === 'normal') {
        return [];
      }
      return undefined;
    }),
    getPoolStats: vi.fn(),
    db: {
      select: vi.fn(() => ({ from: vi.fn(() => []) })),
      insert: vi.fn(() => ({ values: vi.fn(() => undefined) })),
      update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn(() => undefined) })) })),
      delete: vi.fn(() => ({ where: vi.fn(() => undefined) })),
    },
  }));

  cjsRequire.mockModule(loggerModulePath, () => ({
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    },
  }));

  const sendNotificationMock = vi.fn();

  cjsRequire.mockModule(webPushModulePath, () => ({
    default: {
      setVapidDetails: vi.fn(),
      sendNotification: sendNotificationMock,
      generateVAPIDKeys: vi.fn(() => ({
        publicKey: 'generated-public-key',
        privateKey: 'generated-private-key',
      })),
    },
  }));

  return { sendNotificationMock };
}

function loadNotificationModule(): NotificationServiceModule {
  return loadIsolatedModule<NotificationServiceModule>(
    cjsRequire,
    notificationModulePath,
    ['NotificationService'],
  );
}

describe('push notification templates iteration 15 (branch coverage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    unstubAllEnvs();
    stubEnv('VAPID_PUBLIC_KEY', undefined);
    stubEnv('VAPID_PRIVATE_KEY', undefined);
    stubEnv('VAPID_SUBJECT', undefined);
    stubEnv('PUSH_BATCH_SIZE', undefined);
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('sets batchSize to provided positive value under cap', async () => {
    setupDependencies({ batchSize: '42' });
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();

    expect(asInternals(service).batchSize).toBe(42);
  });

  it('getEndpointPreview returns endpoint unchanged when length <= 60', async () => {
    setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();

    const endpoint = 'https://push.example/sub/short-endpoint';
    const preview = asInternals(service).getEndpointPreview(endpoint);

    expect(preview).toBe(endpoint);
  });

  it('getEndpointPreview truncates endpoint when length > 60', async () => {
    setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();

    const endpoint = `https://push.example/sub/${'x'.repeat(90)}`;
    const preview = asInternals(service).getEndpointPreview(endpoint);

    expect(preview.endsWith('...')).toBe(true);
    expect(preview.length).toBe(63);
  });

  it('sendToSubscription parses statusCode string and removes permanent subscription', async () => {
    const { sendNotificationMock } = setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();
    const removeSpy = vi.spyOn(service, 'removeSubscription').mockResolvedValue(true);

    sendNotificationMock.mockRejectedValueOnce({ statusCode: '404', message: 'Not Found' });

    const ok = await service.sendToSubscription(
      {
        endpoint: 'https://push.example/sub/permanent-404',
        p256dh: 'p1',
        auth: 'a1',
      },
      {
        title: 'Iteration 15',
        body: 'String status code branch',
      },
    );

    expect(ok).toBe(false);
    expect(removeSpy).toHaveBeenCalledWith('https://push.example/sub/permanent-404');
  });

  it('getStatusCode returns null for non object and for object without numeric/string statusCode', async () => {
    setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();
    const internal = asInternals(service);

    expect(internal.getStatusCode('network-error')).toBeNull();
    expect(internal.getStatusCode({ message: 'missing code' })).toBeNull();
    expect(internal.getStatusCode({ statusCode: { nested: true } })).toBeNull();
  });

  it('getStatusCode returns null for non numeric statusCode string', async () => {
    setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();

    const status = asInternals(service).getStatusCode({ statusCode: 'not-a-number' });

    expect(status).toBeNull();
  });
});
