import { afterEach, describe, it, expect, vi, beforeEach } from 'bun:test';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type HomePageType from '@/app/(public)/page';
import {
  createIsolatedRequire,
  loadIsolatedModule,
  stubGlobal,
  unstubAllGlobals,
} from '../../../utils/bun-test-compat';

const pushMock = vi.fn();

const cjsRequire = createIsolatedRequire(import.meta.url, {
  'next/navigation': () => ({
    useRouter: () => ({
      push: pushMock,
    }),
  }),
  '@/components/ideas-section': () => ({
    default: ({ onNavigateToPropose }: { onNavigateToPropose: () => void }) => (
      <button onClick={onNavigateToPropose}>Proposer une idée</button>
    ),
  }),
  '@/components/events-section': () => ({
    default: () => <div>Events section</div>,
  }),
  '@/contexts/BrandingContext': () => ({
    useBranding: () => ({
      branding: {
        app: { shortName: 'Komuno' },
        organization: { fullName: 'Organisation Test' },
      },
    }),
  }),
  '@/contexts/FeatureConfigContext': () => ({
    useFeatureConfig: () => ({
      isFeatureEnabled: (_feature: string) => true,
    }),
  }),
});

const { default: HomePage } = loadIsolatedModule<{ default: typeof HomePageType }>(
  cjsRequire,
  '@/app/(public)/page',
  ['default'],
);

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          json: () => Promise.resolve({ version: '1.2.3' }),
        })
      )
    );
  });

  afterEach(() => {
    unstubAllGlobals();
  });

  it('navigates to admin when clicking Administration label', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    await user.click(screen.getByTestId('link-admin'));

    expect(pushMock).toHaveBeenCalledWith('/admin');
  });

  it('shows version tag when version endpoint returns a version', async () => {
    render(<HomePage />);

    await waitFor(() => {
      const versionTag = screen.getByTestId('version-tag');
      expect(versionTag.textContent).toContain('Version 1.2.3');
    });
  });

  it('falls back to /api/version when /version.json fails', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('version file missing'))
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ version: '9.9.9' }),
      });
    stubGlobal('fetch', fetchMock);

    render(<HomePage />);

    await waitFor(() => {
      expect(screen.getByTestId('version-tag').textContent).toContain('Version 9.9.9');
    });

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/version.json', { cache: 'no-store' });
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/version');
  });

  it('navigates to /propose from ideas section callback', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    await user.click(screen.getByRole('button', { name: 'Proposer une idée' }));

    expect(pushMock).toHaveBeenCalledWith('/propose');
  });
});
