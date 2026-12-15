import { expect, test } from '@playwright/test';

const adminEmail = process.env['E2E_ADMIN_EMAIL'];
const adminPassword = process.env['E2E_ADMIN_PASSWORD'];

type AdminFetchInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

async function adminFetch(
  page: import('@playwright/test').Page,
  targetUrl: string,
  requestInit?: AdminFetchInit,
): Promise<unknown> {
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
  }, { url: targetUrl, init: requestInit });
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Expected object for ${label}`);
  }
  return Object.fromEntries(Object.entries(value));
}

test.describe('Formulaires & sondages — E2E admin/public', () => {
  test.skip(!adminEmail || !adminPassword, 'Définir E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD pour activer cet E2E.');

  test('admin crée/publie, public répond, admin voit la réponse puis nettoie', async ({ page }) => {
    if (!adminEmail || !adminPassword) {
      test.skip(true, 'Définir E2E_ADMIN_EMAIL et E2E_ADMIN_PASSWORD pour activer cet E2E.');
      return;
    }
    const suffix = Date.now();
    const slug = `e2e-formulaire-${suffix}`;
    let formId: string | null = null;

    await page.goto('/login');
    await page.getByLabel('Email').fill(adminEmail);
    await page.getByLabel('Mot de passe').fill(adminPassword);
    await page.getByRole('button', { name: /se connecter/i }).click();
    await expect(page).toHaveURL(/\/admin|\/$/, { timeout: 20_000 });

    try {
      const createdPayload = asRecord(
        await adminFetch(page, '/api/admin/forms', {
          method: 'POST',
          body: JSON.stringify({
            title: `E2E Formulaire ${suffix}`,
            slug,
            status: 'published',
            collectRespondentInfo: true,
            allowMultipleSubmissions: true,
            requireConsent: true,
            consentText: 'J’accepte le traitement E2E de mes réponses.',
            successMessage: 'Réponse E2E bien enregistrée.',
            questions: [
              { label: 'Commentaire E2E', type: 'text', required: true, options: [] },
              { label: 'Satisfaction E2E', type: 'rating', required: true, options: [] },
            ],
          }),
        }),
        'created form',
      );
      const createdData = asRecord(createdPayload['data'], 'created form data');
      formId = String(createdData['id']);
      expect(createdData['slug']).toBe(slug);

      await page.goto(`/forms/${slug}`);
      await expect(page.getByRole('heading', { name: `E2E Formulaire ${suffix}` })).toBeVisible();
      const inputs = page.locator('input');
      await inputs.nth(0).fill('Répondant E2E');
      await inputs.nth(1).fill(`e2e-${suffix}@example.com`);
      await inputs.nth(2).fill('Réponse structurée E2E');
      await page.getByText('Note de 1 à 5').click();
      await page.getByRole('option', { name: '5' }).click();
      await page.getByText('J’accepte le traitement E2E').click();
      await page.getByRole('button', { name: /envoyer ma réponse/i }).click();
      await expect(page.getByRole('heading', { name: 'Réponse enregistrée' })).toBeVisible();
      await expect(page.getByText('Réponse E2E bien enregistrée.')).toBeVisible();

      const responsesPayload = asRecord(await adminFetch(page, `/api/admin/forms/${formId}/responses`), 'responses');
      const responsesData = asRecord(responsesPayload['data'], 'responses data');
      const rows = Array.isArray(responsesData['rows']) ? responsesData['rows'] : [];
      expect(rows.length).toBeGreaterThanOrEqual(1);
      expect(JSON.stringify(rows)).toContain('Réponse structurée E2E');

      const statsPayload = asRecord(await adminFetch(page, `/api/admin/forms/${formId}/stats`), 'stats');
      const statsData = asRecord(statsPayload['data'], 'stats data');
      expect(Number(statsData['totalResponses'])).toBeGreaterThanOrEqual(1);
    } finally {
      if (formId) {
        await adminFetch(page, `/api/admin/forms/${formId}`, { method: 'DELETE' }).catch(() => null);
      }
    }
  });
});
