import { describe, it, expect, vi, beforeEach } from 'bun:test';
import { createElement } from 'react';
import * as realReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import type * as ProspectsPageModule from '@/app/(protected)/admin/prospects/page';
import { createIsolatedRequire, loadIsolatedModule } from '../../../utils/bun-test-compat';

const pushMock = vi.fn();

const cjsRequire = createIsolatedRequire(import.meta.url, {
  'next/navigation': () => ({
    useRouter: () => ({ push: pushMock }),
  }),
  '@/hooks/use-toast': () => ({
    useToast: () => ({ toast: vi.fn() }),
  }),
  '@/contexts/FeatureConfigContext': () => ({
    useFeatureConfig: () => ({
      isFeatureEnabled: () => false,
    }),
  }),
  '@tanstack/react-query': () => ({
    ...realReactQuery,
    useQueryClient: () => ({ invalidateQueries: vi.fn() }),
    useQuery: () => ({ data: undefined, isLoading: false }),
    useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  }),
});

const { default: ProspectsPage, formatDate, getStageColor, getStageConfig } = loadIsolatedModule<
  typeof ProspectsPageModule
>(cjsRequire, '@/app/(protected)/admin/prospects/page', [
  'default',
  'formatDate',
  'getStageColor',
  'getStageConfig',
]);

describe('prospects helpers', () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it('returns active stage config for known stage', () => {
    const config = getStageConfig('R1');

    expect(config?.value).toBe('R1');
    expect(config?.label).toContain('Premier RDV');
  });

  it('returns null stage config for unknown stage', () => {
    const config = getStageConfig('UNKNOWN_STAGE');

    expect(config).toBeNull();
  });

  it('returns archived color for archived statuses', () => {
    expect(getStageColor('Refusé')).toContain('bg-gray-100');
  });

  it('returns default color for empty status', () => {
    expect(getStageColor(null)).toContain('bg-gray-100');
  });

  it('formats date in fr-FR dd/mm/yyyy format', () => {
    expect(formatDate('2026-03-15T00:00:00.000Z')).toBe('15/03/2026');
  });

  it('returns em dash for missing date', () => {
    expect(formatDate(undefined)).toBe('—');
  });

  it('returns formatted archived stage color for unknown archived stage', () => {
    expect(getStageColor('Signé')).toContain('text-gray-600');
  });

  it('renders CRM disabled state and redirects to modules settings', () => {
    render(createElement(ProspectsPage));

    expect(screen.getByText('Module CRM désactivé')).toBeTruthy();
    const settingsButton = screen.getByRole('button', { name: /paramètres modules/i });
    fireEvent.click(settingsButton);
    expect(pushMock).toHaveBeenCalledWith('/admin/settings?tab=modules');
  });
});
