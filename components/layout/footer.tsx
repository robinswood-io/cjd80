'use client';

import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBranding } from '@/contexts/BrandingContext';

interface VersionPayload {
  version: string;
  summary?: string;
  changelogUrl?: string;
}

function parseVersionPayload(value: unknown): VersionPayload | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const version: unknown = 'version' in value ? value.version : undefined;
  if (typeof version !== 'string' || !version) return null;
  const summary: unknown = 'summary' in value ? value.summary : undefined;
  const changelogUrl: unknown = 'changelogUrl' in value ? value.changelogUrl : undefined;
  return {
    version,
    ...(typeof summary === 'string' ? { summary } : {}),
    ...(typeof changelogUrl === 'string' ? { changelogUrl } : {}),
  };
}

export default function Footer() {
  const { branding } = useBranding();
  const [versionInfo, setVersionInfo] = useState<VersionPayload | null>(null);
  const [currentYear] = useState(() => new Date().getFullYear());

  useEffect(() => {
    let mounted = true;

    const loadVersion = async () => {
      try {
        const res = await fetch('/version.json', { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const raw: unknown = await res.json();
        const data = parseVersionPayload(raw);
        if (mounted && data) {
          setVersionInfo(data);
        }
      } catch {
        try {
          const response = await fetch('/api/version', { cache: 'no-store' });
          if (!response.ok) return;
          const rawFallback: unknown = await response.json();
          const fallback = parseVersionPayload(rawFallback);
          if (mounted && fallback) {
            setVersionInfo({
              version: fallback.version,
              changelogUrl: '/changelog',
            });
          }
        } catch {
          // Sans impact: footer garde son affichage standard.
        }
      }
    };

    void loadVersion();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <footer className="bg-muted border-t border-border mt-auto">
      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left text-muted-foreground text-sm">
            <p>© {currentYear} {branding?.app?.name || 'Komuno'}</p>
            <p className="mt-1">
              Application collaborative pour {branding?.organization?.name || 'votre organisation'}
            </p>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-muted-foreground hover:text-primary bg-card border border-border rounded-lg hover:border-primary transition-colors duration-200"
          >
            <LogIn className="w-4 h-4" />
            Espace Administration
          </Link>
        </div>

        <div className="mt-4 pt-4 border-t border-border text-center text-xs text-muted-foreground space-y-2">
          <p>
            Propulsé par{' '}
            <a
              href="https://robinswood.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline font-medium"
            >
              Robinswood
            </a>
          </p>
          {versionInfo?.version && (
            <p className="text-muted-foreground">
              Version {versionInfo.version}
              {' · '}
              <Link
                href={versionInfo.changelogUrl || '/changelog'}
                className="text-primary hover:underline"
              >
                Notes de version
              </Link>
              {versionInfo.summary ? ` · ${versionInfo.summary}` : ''}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
