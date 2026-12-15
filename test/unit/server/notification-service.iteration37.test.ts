import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import {
  asRecord,
  createIsolatedRequire,
  expectAny,
  expectObjectContaining,
  getSpyArg,
  loadIsolatedModule,
  stubEnv,
  toUnknownArray,
  unstubAllEnvs,
} from '../../utils/bun-test-compat';

type NotificationPayload = {
  title: string;
  body: string;
  icon?: unknown;
  badge?: unknown;
  tag?: unknown;
  data?: unknown;
  actions?: unknown;
};

type PushSubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
};

type NotificationServiceLike = {
  addSubscription: (subscription: PushSubscriptionInput) => Promise<boolean>;
  sendToSubscription: (subscription: PushSubscriptionInput, payload: NotificationPayload) => Promise<boolean>;
  getStats: () => { totalSubscriptions: number; activeSubscriptions: number };
};

type NotificationServiceInternal = NotificationServiceLike & {
  isLoaded: boolean;
  subscriptions: Map<string, PushSubscriptionInput>;
  batchSize: number;
  resolveBatchSize: (rawBatchSize?: string) => number;
  getStatusCode: (error: unknown) => number | null;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceInternal;
};

type RunDbQueryImpl = (queryFn: () => unknown, profile: string) => Promise<unknown>;

type PreparedDeps = {
  runDbQueryMock: ReturnType<typeof vi.fn<RunDbQueryImpl>>;
  sendNotificationMock: ReturnType<typeof vi.fn>;
  insertValuesMock: ReturnType<typeof vi.fn>;
  updateSetMock: ReturnType<typeof vi.fn>;
};

const cjsRequire = createIsolatedRequire(import.meta.url);
const notificationModulePath = cjsRequire.resolve('../../../server/notification-service.js');
const dbModulePath = cjsRequire.resolve('../../../server/db.js');
const loggerModulePath = cjsRequire.resolve('../../../server/lib/logger.js');
const webPushModulePath = cjsRequire.resolve('web-push');

const asInternal = (service: NotificationServiceInternal): NotificationServiceInternal =>
  service;

function setupDependencies(options?: { runDbQueryImpl?: RunDbQueryImpl; selectResults?: unknown[] }): PreparedDeps {
  cjsRequire.resetModules();

  stubEnv('VAPID_PUBLIC_KEY', 'iteration37-public-key');
  stubEnv('VAPID_PRIVATE_KEY', 'iteration37-private-key');
  stubEnv('VAPID_SUBJECT', 'mailto:iteration37@example.com');

  const runDbQueryMock = vi.fn<RunDbQueryImpl>(
    async (queryFn: () => unknown, profile: string): Promise<unknown> => {
      if (options?.runDbQueryImpl) {
        return options.runDbQueryImpl(queryFn, profile);
      }
      if (profile === 'background') {
        return [];
      }
      return queryFn();
    },
  );

  const selectResultsQueue = [...(options?.selectResults ?? [])];

  const selectLimitMock = vi.fn(() => {
    const next = selectResultsQueue.shift();
    return toUnknownArray(next);
  });
  const selectWhereMock = vi.fn(() => ({ limit: selectLimitMock }));
  const selectFromMock = vi.fn(() => ({ where: selectWhereMock }));
  const selectMock = vi.fn(() => ({ from: selectFromMock }));

  const insertValuesMock = vi.fn(async () => undefined);
  const insertMock = vi.fn(() => ({ values: insertValuesMock }));

  const updateWhereMock = vi.fn(async () => undefined);
  const updateSetMock = vi.fn(() => ({ where: updateWhereMock }));
  const updateMock = vi.fn(() => ({ set: updateSetMock }));

  cjsRequire.mockModule(dbModulePath, () => ({
    runDbQuery: runDbQueryMock,
    db: {
      select: selectMock,
      insert: insertMock,
      update: updateMock,
      delete: vi.fn(() => ({
        where: vi.fn(async () => undefined),
      })),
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

  const sendNotificationMock = vi.fn(async () => undefined);
  cjsRequire.mockModule(webPushModulePath, () => ({
    default: {
      setVapidDetails: vi.fn(),
      sendNotification: sendNotificationMock,
      generateVAPIDKeys: vi.fn(() => ({
        publicKey: 'generated-public',
        privateKey: 'generated-private',
      })),
    },
  }));

  return {
    runDbQueryMock,
    sendNotificationMock,
    insertValuesMock,
    updateSetMock,
  };
}

function loadNotificationModule(): NotificationServiceModule {
  return loadIsolatedModule<NotificationServiceModule>(
    cjsRequire,
    notificationModulePath,
    ['NotificationService'],
  );
}

describe('server/notification-service.js iteration37 - uncovered tails and db branch callbacks', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
    stubEnv('PUSH_BATCH_SIZE', undefined);
    stubEnv('VAPID_PUBLIC_KEY', undefined);
    stubEnv('VAPID_PRIVATE_KEY', undefined);
    stubEnv('VAPID_SUBJECT', undefined);
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('executes addSubscription insert and update callbacks to raise db-side function coverage', async () => {
    const deps = setupDependencies({
      selectResults: [[], [{ endpoint: 'https://push.example/sub-37' }]],
    });
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();
    const internal = asInternal(service);
    internal.isLoaded = true;

    const insertResult = await service.addSubscription({
      endpoint: 'https://push.example/sub-37',
      p256dh: 'k-37',
      auth: 'a-37',
    });
    const updateResult = await service.addSubscription({
      endpoint: 'https://push.example/sub-37',
      p256dh: 'k-37-upd',
      auth: 'a-37-upd',
      userId: 'member37@example.com',
    });

    expect(insertResult).toBe(true);
    expect(updateResult).toBe(true);

    expect(deps.insertValuesMock).toHaveBeenCalledWith(
      expectObjectContaining({
        endpoint: 'https://push.example/sub-37',
        userEmail: null,
        createdAt: expectAny(Date),
        updatedAt: expectAny(Date),
      }),
    );
    expect(deps.updateSetMock).toHaveBeenCalledWith(
      expectObjectContaining({
        p256dh: 'k-37-upd',
        auth: 'a-37-upd',
        userEmail: 'member37@example.com',
        updatedAt: expectAny(Date),
      }),
    );

    expect(deps.runDbQueryMock.mock.calls.filter((call) => call[1] === 'normal').length).toBe(2);
    expect(deps.runDbQueryMock.mock.calls.filter((call) => call[1] === 'complex').length).toBe(2);
  });

  it('covers tail helpers getStats, resolveBatchSize and getStatusCode object branch', () => {
    stubEnv('PUSH_BATCH_SIZE', '25');
    setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();
    const internal = asInternal(service);

    internal.subscriptions.set('https://push.example/s1', {
      endpoint: 'https://push.example/s1',
      p256dh: 'k1',
      auth: 'a1',
    });
    internal.subscriptions.set('https://push.example/s2', {
      endpoint: 'https://push.example/s2',
      p256dh: 'k2',
      auth: 'a2',
    });

    expect(internal.batchSize).toBe(25);
    expect(internal.resolveBatchSize('abc')).toBe(10);
    expect(internal.resolveBatchSize('101')).toBe(100);
    expect(internal.getStatusCode({ statusCode: false })).toBeNull();
    expect(internal.getStatusCode({ statusCode: '503' })).toBe(503);
    expect(service.getStats()).toEqual({
      totalSubscriptions: 2,
      activeSubscriptions: 2,
    });
  });

  it('keeps explicit icon/badge/tag/data/actions when payload is valid', async () => {
    const deps = setupDependencies();
    const { NotificationService } = loadNotificationModule();
    const service = new NotificationService();

    const ok = await service.sendToSubscription(
      {
        endpoint: 'https://push.example/subscription-37',
        p256dh: 'k-sub',
        auth: 'a-sub',
      },
      {
        title: 'Iteration 37 payload',
        body: 'Valid object values',
        icon: '/icons/custom.svg',
        badge: '/icons/badge.svg',
        tag: 'custom-tag-37',
        data: { section: 'ops', id: '37' },
        actions: [{ action: 'open', title: 'Ouvrir' }],
      },
    );

    expect(ok).toBe(true);
    const payload = getSpyArg(deps.sendNotificationMock.mock.calls, 0, 1);
    expect(typeof payload).toBe('string');
    if (typeof payload !== 'string') {
      throw new Error('Expected serialized JSON string payload');
    }
    const parsedPayload = asRecord(JSON.parse(payload));

    expect(parsedPayload['icon']).toBe('/icons/custom.svg');
    expect(parsedPayload['badge']).toBe('/icons/badge.svg');
    expect(parsedPayload['tag']).toBe('custom-tag-37');
    expect(parsedPayload['data']).toEqual({ section: 'ops', id: '37' });
    expect(parsedPayload['actions']).toEqual([{ action: 'open', title: 'Ouvrir' }]);
  });
});
