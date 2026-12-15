'use client';

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import IdeasSection from "@/components/ideas-section";
import EventsSection from "@/components/events-section";
import { useBranding } from '@/contexts/BrandingContext';
import { SiGithub } from 'react-icons/si';
import { useFeatureConfig } from "@/contexts/FeatureConfigContext";

export default function HomePage() {
  const router = useRouter();
  const { branding } = useBranding();
  const { isFeatureEnabled } = useFeatureConfig();
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadVersion = async () => {
      try {
        const res = await fetch('/version.json', { cache: 'no-store' });
        const raw: unknown = await res.json();
        const ver: unknown =
          typeof raw === 'object' && raw !== null && !Array.isArray(raw) && 'version' in raw
            ? raw.version
            : undefined;
        if (active && typeof ver === 'string' && ver) {
          setVersion(ver);
          return;
        }
      } catch {
        // Fallback vers /api/version
      }

      try {
        const res = await fetch('/api/version');
        const raw: unknown = await res.json();
        const ver: unknown =
          typeof raw === 'object' && raw !== null && !Array.isArray(raw) && 'version' in raw
            ? raw.version
            : undefined;
        if (active && typeof ver === 'string' && ver) {
          setVersion(ver);
        }
      } catch {
        // Ignorer les erreurs silencieusement
      }
    };

    void loadVersion();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="font-lato bg-background min-h-screen">
      {/* Header would typically be in layout, but keeping it here for now if needed */}
      <main>
        <div className="container mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8">
          {isFeatureEnabled('ideas') && (
            <IdeasSection onNavigateToPropose={() => router.push("/propose")} />
          )}
          {/* Séparateur visuel entre les sections */}
          {isFeatureEnabled('events') && (
            <div className="mt-8 sm:mt-12 border-t-2 border-border pt-8">
              <EventsSection />
            </div>
          )}
        </div>

        <footer className="bg-secondary text-secondary-foreground py-6 sm:py-8 mt-12 sm:mt-16">
          <div className="container mx-auto px-3 sm:px-4">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="flex items-center space-x-3 sm:space-x-4 text-center sm:text-left">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center">
                  <span className="font-bold text-sm sm:text-base">CJD</span>
                </div>
                <div>
                  <p className="font-medium text-sm sm:text-base">{branding?.organization?.fullName || ""}</p>
                  <p className="text-xs sm:text-sm text-secondary-foreground/85">© 2025 - Tous droits réservés</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4">
                <button
                  type="button"
                  onClick={() => router.push("/admin")}
                  className="inline-flex min-h-[40px] items-center px-3 py-2 text-xs sm:text-sm text-secondary-foreground/90 hover:text-primary-foreground underline rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
                  data-testid="link-admin"
                >
                  Administration
                </button>
                <div className="text-xs sm:text-sm text-secondary-foreground/85 flex items-center gap-2 sm:gap-3">
                  <span>Créé avec ❤️ par <a href="https://robinswood.io" target="_blank" rel="noopener noreferrer" className="text-success-light underline hover:text-primary-foreground transition-colors duration-200">Thibault</a></span>
                  <span className="hidden sm:inline">•</span>
                  <div className="flex flex-col items-center gap-1">
                    <a
                      href="https://github.com/Aoleon/cjd80"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-secondary-foreground/90 hover:text-primary-foreground transition-colors duration-200"
                      data-testid="link-github"
                    >
                      <SiGithub className="w-4 h-4" />
                      <span>Open Source</span>
                    </a>
                    {version && (
                      <span className="text-xs text-secondary-foreground/80" data-testid="version-tag">
                        Version {version}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
