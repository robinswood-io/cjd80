import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';
import { brandingCore } from '@/lib/config/branding-core';
import { DynamicTitle } from '@/components/dynamic-title';
import { ThemeScript } from '@/components/theme-script';


function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Next.js 16: viewport is now separate from metadata
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: brandingCore.colors.primary,
};

// Métadonnées dynamiques — fetchées server-side depuis l'API branding (public)
// cache: 'no-store' indispensable : NestJS ne tourne pas au build time,
// donc la valeur ne peut pas être pré-générée statiquement.
export async function generateMetadata(): Promise<Metadata> {
  const backendUrl = `http://localhost:${process.env['BACKEND_PORT'] || '5000'}`;

  try {
    const response = await fetch(`${backendUrl}/api/admin/branding`, {
      cache: 'no-store',
    });
    if (response.ok) {
      const result: unknown = await response.json();
      const data = isRecord(result) && isRecord(result['data']) ? result['data'] : null;
      if (data && !data['isDefault'] && typeof data['config'] === 'string' && data['config']) {
        const config: unknown = JSON.parse(data['config']);
        if (isRecord(config)) {
          const appConfig = isRecord(config['app']) ? config['app'] : null;
          const orgConfig = isRecord(config['organization']) ? config['organization'] : null;
          const rawAppName: unknown = appConfig?.['name'] || orgConfig?.['shortName'];
          const appName = typeof rawAppName === 'string' && rawAppName ? rawAppName : undefined;
          if (appName) {
            const rawDescription: unknown = appConfig?.['description'];
            const description =
              typeof rawDescription === 'string' && rawDescription
                ? rawDescription
                : brandingCore.app.description;
            return {
              title: appName,
              description,
              manifest: '/manifest.json',
              icons: { icon: '/logo-cjd.png', apple: '/apple-touch-icon.png' },
            };
          }
        }
      }
    }
  } catch {
    // Fallback silencieux vers les valeurs par défaut
  }

  return {
    title: brandingCore.app.name,
    description: brandingCore.app.description,
    manifest: '/manifest.json',
    icons: { icon: '/logo-cjd.png', apple: '/apple-touch-icon.png' },
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className="font-sans">
        <ThemeScript />
        <Providers>
          <DynamicTitle />
          {children}
        </Providers>
      </body>
    </html>
  );
}
