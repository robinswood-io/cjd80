import { expect, test, type Page, type APIRequestContext } from '@playwright/test';

const runDeepUi = process.env['E2E_DEEP_UI'] === '1';

type AdminFetchInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

function asPlainRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Expected object for ${label}`);
  }
  return Object.fromEntries(Object.entries(value));
}

function isJsonResponse(value: unknown): value is JsonResponse {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isEventSummaryArray(value: unknown): value is EventSummary[] {
  return isUnknownArray(value) && value.every((item) => typeof item === 'object' && item !== null && 'id' in item && typeof item.id === 'string');
}

type JsonResponse<T = unknown> = {
  success?: boolean;
  data?: T;
  total?: number;
};

type EventSummary = {
  id: string;
  title?: string;
};

async function expectJsonOk(request: APIRequestContext, path: string): Promise<JsonResponse> {
  const response = await request.get(path);
  expect(response.ok(), `${path} should respond ${response.status()}`).toBe(true);
  const rawPayload: unknown = await response.json();
  if (!isJsonResponse(rawPayload)) {
    throw new Error(`${path} expected JSON object`);
  }
  if ('success' in rawPayload) expect(rawPayload.success, `${path} success flag`).not.toBe(false);
  return rawPayload;
}

async function collectPageIssues(page: Page, route: string, action: () => Promise<void>) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const badResponses: string[] = [];

  const onConsole = (message: { type: () => string; text: () => string }) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  };
  const onPageError = (error: Error) => {
    const details = (error.stack || error.message || String(error)).slice(0, 1_000);
    // Reagraph may emit a non-blocking blob/worker font fetch error in headless browsers.
    // Keep all other runtime errors strict so real UI crashes (e.g. App Router error pages) fail the suite.
    if (
      details.includes('TypeError: Failed to fetch') &&
      details.includes('blob:') &&
      (details.includes('getFontsForString') || details.includes('typeset'))
    ) {
      return;
    }
    pageErrors.push(details);
  };
  const onRequestFailed = (request: { method: () => string; url: () => string; failure: () => { errorText: string } | null }) => {
    const failure = request.failure()?.errorText ?? '';
    const url = request.url();
    // Browser/router navigations routinely abort in-flight prefetch and React Query GETs.
    if (failure === 'net::ERR_ABORTED') return;
    failedRequests.push(`${request.method()} ${url} ${failure}`);
  };
  const onResponse = (response: { status: () => number; url: () => string }) => {
    const status = response.status();
    const url = response.url();
    if (status < 400) return;
    // Some browser-level assets such as favicon can legitimately be absent without breaking a workflow.
    if (url.endsWith('/favicon.ico')) return;
    badResponses.push(`${status} ${url}`);
  };

  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  page.on('requestfailed', onRequestFailed);
  page.on('response', onResponse);
  try {
    await action();
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  } finally {
    page.off('console', onConsole);
    page.off('pageerror', onPageError);
    page.off('requestfailed', onRequestFailed);
    page.off('response', onResponse);
  }

  expect.soft(consoleErrors, `${route} console errors`).toEqual([]);
  expect.soft(pageErrors, `${route} page errors`).toEqual([]);
  expect.soft(failedRequests, `${route} failed requests`).toEqual([]);
  expect.soft(badResponses, `${route} HTTP 4xx/5xx responses`).toEqual([]);
}

test.describe('Deep UI workflows — demo/smoke', () => {
  test.skip(!runDeepUi, 'Set E2E_DEEP_UI=1 to run deep UI workflow checks. Use demo.komuno.org or authenticated env.');
  test.setTimeout(180_000);

  test('critical API endpoints used by UI are healthy', async ({ request }) => {
    const events = await expectJsonOk(request, '/api/events?limit=5');
    const firstEvent = isEventSummaryArray(events.data) ? events.data[0] : undefined;

    await expectJsonOk(request, '/api/tools/categories');
    await expectJsonOk(request, '/api/tools');
    await expectJsonOk(request, '/api/tools/featured');
    await expectJsonOk(request, '/api/admin/tools/categories?includeInactive=true');
    await expectJsonOk(request, '/api/admin/tools/stats');
    await expectJsonOk(request, '/api/admin/tools?includeInactive=true');
    await expectJsonOk(request, '/api/admin/member-statuses?isActive=true');

    if (firstEvent?.id) {
      await expectJsonOk(request, `/api/public/events/${encodeURIComponent(firstEvent.id)}/sponsorships`);
      await expectJsonOk(request, `/api/admin/events/${encodeURIComponent(firstEvent.id)}/operations/summary`);
    }
  });

  test('public and admin pages render without console/network failures', async ({ page, request }) => {
    const events = await expectJsonOk(request, '/api/events?limit=1');
    const firstEvent = isEventSummaryArray(events.data) ? events.data[0] : undefined;

    const routes = [
      '/',
      '/events',
      '/ideas',
      '/propose',
      '/tools',
      '/loan',
      '/loans',
      '/statuts',
      '/changelog',
      '/admin',
      '/admin/dashboard',
      '/admin/events',
      ...(firstEvent?.id ? [`/admin/events/${encodeURIComponent(firstEvent.id)}/operations`] : []),
      '/admin/ideas',
      '/admin/members',
      '/admin/members/groups',
      '/admin/members/member-graph',
      '/admin/members/stats',
      '/admin/members/tasks',
      '/admin/forms',
      '/admin/trainings',
      '/admin/federation',
      '/admin/integrations',
      '/admin/automations',
      '/admin/features',
      '/admin/financial',
      '/admin/tracking',
      '/admin/audit',
      '/admin/development-requests',
      '/admin/settings',
      '/admin/settings/statuses',
      '/admin/tools',
      '/admin/notifications',
      '/admin/patrons',
      '/admin/prospects',
      '/admin/loans',
      '/admin/branding',
    ];

    for (const route of routes) {
      await collectPageIssues(page, route, async () => {
        const response = await page.goto(route, { waitUntil: 'domcontentloaded', timeout: 30_000 });
        expect(response?.status(), `${route} document status`).toBeLessThan(400);
        await expect(page.locator('body')).toBeVisible();
        await expect(page.locator('body')).not.toContainText(/This page couldn.t load|Application error|Internal server error|Unhandled Runtime Error/i);
      });
    }
  });

  test('public proposal tabs remain usable', async ({ page }) => {
    await collectPageIssues(page, '/propose interactions', async () => {
      await page.goto('/propose', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('Proposer / Participer')).toBeVisible();
      const trainingTab = page.getByRole('button', { name: 'Formation', exact: true });
      await expect(trainingTab).toBeEnabled();
      await trainingTab.click();
      await expect(trainingTab).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('button', { name: /manifester mon intérêt/i })).toBeVisible();

      const ideaTab = page.getByRole('button', { name: 'Idée', exact: true });
      await ideaTab.click();
      await expect(ideaTab).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByText('Titre de l’idée *')).toBeVisible();
    });
  });

  test('forms workflow: admin creates, public submits, admin reads, cleanup', async ({ page }) => {
    const suffix = Date.now();
    const slug = `deep-ui-form-${suffix}`;
    let formId: string | undefined;

    const adminFetch = async (targetPath: string, requestInit?: AdminFetchInit): Promise<unknown> => {
      return await page.evaluate(async ({ url, init }) => {
        const response = await fetch(url, {
          ...init,
          headers: {
            'Content-Type': 'application/json',
            ...(init?.headers ?? {}),
          },
        });
        const text = await response.text();
        const payload: unknown = text ? JSON.parse(text) : {};
        if (!response.ok) {
          const msg =
            typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string'
              ? payload.message
              : `${response.status} ${response.statusText}`;
          throw new Error(msg);
        }
        return payload;
      }, { url: targetPath, init: requestInit });
    };

    await page.goto('/admin/forms', { waitUntil: 'domcontentloaded' });

    try {
      const createdPayload = asPlainRecord(
        await adminFetch('/api/admin/forms', {
          method: 'POST',
          body: JSON.stringify({
            title: `Deep UI Form ${suffix}`,
            slug,
            status: 'published',
            collectRespondentInfo: true,
            allowMultipleSubmissions: true,
            requireConsent: true,
            consentText: 'J’accepte le traitement de mes réponses de test.',
            successMessage: 'Réponse Deep UI enregistrée.',
            questions: [
              { label: 'Commentaire Deep UI', type: 'text', required: true, options: [] },
              { label: 'Satisfaction Deep UI', type: 'rating', required: true, options: [] },
            ],
          }),
        }),
        'created form',
      );
      const createdData = asPlainRecord(createdPayload['data'], 'created form data');
      formId = String(createdData['id']);
      expect(createdData['slug']).toBe(slug);

      await collectPageIssues(page, `/forms/${slug}`, async () => {
        await page.goto(`/forms/${slug}`, { waitUntil: 'domcontentloaded' });
        await expect(page.getByText(`Deep UI Form ${suffix}`)).toBeVisible();
        const inputs = page.locator('input');
        await inputs.nth(0).fill('Répondant Deep UI');
        await inputs.nth(1).fill(`deep-ui-${suffix}@example.com`);
        await inputs.nth(2).fill('Réponse Deep UI structurée');
        await page.getByText('Note de 1 à 5').click();
        await page.getByRole('option', { name: '5' }).click();
        await page.getByText('J’accepte le traitement').click();
        await page.getByRole('button', { name: /envoyer ma réponse/i }).click();
        await expect(page.getByRole('heading', { name: 'Réponse enregistrée' })).toBeVisible();
      });

      const responsesPayload = asPlainRecord(await adminFetch(`/api/admin/forms/${formId}/responses`), 'responses');
      const responsesData = asPlainRecord(responsesPayload['data'], 'responses data');
      expect(JSON.stringify(responsesData['rows'])).toContain('Réponse Deep UI structurée');
    } finally {
      if (formId) {
        await adminFetch(`/api/admin/forms/${formId}`, { method: 'DELETE' }).catch(() => null);
      }
    }
  });
});
