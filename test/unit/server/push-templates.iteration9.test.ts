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

type SubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userId?: string;
};

type NotificationServiceLike = {
  notifyIdeaStatusChange: (idea: IdeaStatusPayload) => Promise<void>;
  sendToAll: (payload: NotificationPayload) => Promise<{ sent: number; failed: number }>;
  sendToSubscription: (
    subscription: SubscriptionInput,
    payload: NotificationPayload,
  ) => Promise<boolean>;
};

type NotificationServiceModule = {
  NotificationService: new () => NotificationServiceLike;
};

const cjsRequire = createIsolatedRequire(import.meta.url);

const configureVapidEnv = (): void => {
  const vapidKeys = webPush.generateVAPIDKeys();
  stubEnv('VAPID_PUBLIC_KEY', vapidKeys.publicKey);
  stubEnv('VAPID_PRIVATE_KEY', vapidKeys.privateKey);
  stubEnv('VAPID_SUBJECT', 'mailto:iteration9@example.com');
};

type PreparedService = {
  service: NotificationServiceLike;
  sendNotificationSpy: ReturnType<typeof vi.fn>;
};

const prepareService = async (): Promise<PreparedService> => {
  cjsRequire.resetModules();
  configureVapidEnv();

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
    service: new serviceModule.NotificationService(),
    sendNotificationSpy,
  };
};

describe('server push templates iteration 9', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    unstubAllEnvs();
  });

  afterEach(() => {
    unstubAllEnvs();
    cjsRequire.resetModules();
  });

  it('maps all known idea statuses to dedicated titles', async () => {
    const { service } = await prepareService();
    const sendToAllSpy = vi.spyOn(service, 'sendToAll').mockResolvedValue({ sent: 0, failed: 0 });

    const cases: Array<{ status: string; expectedTitle: string }> = [
      { status: 'approuvée', expectedTitle: '✅ Votre idée a été approuvée' },
      { status: 'rejetée', expectedTitle: '❌ Votre idée a été rejetée' },
      { status: 'en_cours_etude', expectedTitle: '🔍 Votre idée est en cours d\'étude' },
      { status: 'reportée', expectedTitle: '⏳ Votre idée a été reportée' },
      { status: 'réalisée', expectedTitle: '🎉 Votre idée a été réalisée' },
    ];

    for (const testCase of cases) {
      await service.notifyIdeaStatusChange({
        title: 'Idée test',
        status: testCase.status,
      });
    }

    expect(sendToAllSpy).toHaveBeenCalledTimes(cases.length);
    cases.forEach((testCase, index) => {
      expect(sendToAllSpy).toHaveBeenNthCalledWith(
        index + 1,
        expect.objectContaining({
          title: testCase.expectedTitle,
          body: '"Idée test"',
          tag: 'idea-status-change',
          data: { type: 'idea_status_change', status: testCase.status },
        }),
      );
    });
  });

  it('uses fallback title for unknown idea status', async () => {
    const { service } = await prepareService();
    const sendToAllSpy = vi.spyOn(service, 'sendToAll').mockResolvedValue({ sent: 0, failed: 0 });

    await service.notifyIdeaStatusChange({
      title: 'Idée fallback',
      status: 'inconnu',
    });

    expect(sendToAllSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Statut de votre idée mis à jour',
        body: '"Idée fallback"',
      }),
    );
  });

  it('preserves explicit push payload fields when sending to one subscription', async () => {
    const { service, sendNotificationSpy } = await prepareService();

    const subscription: SubscriptionInput = {
      endpoint: 'https://push.example/subscription/iteration9',
      p256dh: 'p256dh-key',
      auth: 'auth-key',
      userId: 'iteration9@example.com',
    };

    const payload: NotificationPayload = {
      title: 'Title preserved',
      body: 'Body preserved',
      icon: '/custom-icon.svg',
      badge: '/custom-badge.svg',
      tag: 'custom-tag',
      data: { scope: 'iteration-9' },
      actions: [{ action: 'open', title: 'Open' }],
    };

    const result = await service.sendToSubscription(subscription, payload);

    expect(result).toBe(true);
    const rawPayload = getSpyArg(sendNotificationSpy.mock.calls, 0, 1);
    expect(typeof rawPayload).toBe('string');
    if (typeof rawPayload !== 'string') {
      throw new Error('Expected serialized JSON string payload');
    }

    const parsed = asRecord(JSON.parse(rawPayload));

    expect(parsed['icon']).toBe('/custom-icon.svg');
    expect(parsed['badge']).toBe('/custom-badge.svg');
    expect(parsed['tag']).toBe('custom-tag');
    expect(parsed['data']).toEqual({ scope: 'iteration-9' });
    expect(parsed['actions']).toEqual([{ action: 'open', title: 'Open' }]);
  });
});
