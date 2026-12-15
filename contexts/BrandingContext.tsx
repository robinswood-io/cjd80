import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { brandingCore } from '@/lib/config/branding-core';
import type { BrandingCore } from '@/lib/config/branding-core';
import { branding as defaultBranding } from '@/lib/config/branding';

type BrandingAssets = Omit<typeof defaultBranding.assets, 'logo'> & { logo: string };

interface BrandingContextType {
  branding: BrandingCore & { assets?: BrandingAssets };
  isLoading: boolean;
  isCustomized: boolean;
  reloadBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

// Deep merge utility function
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeIntoClone(target: object, source: Record<string, unknown>): void {
  const targetEntries = new Map<string, unknown>(Object.entries(target));

  for (const [key, sourceValue] of Object.entries(source)) {
    const targetValue: unknown = targetEntries.get(key);
    if (isPlainObject(sourceValue)) {
      if (isPlainObject(targetValue)) {
        const nestedClone = structuredClone(targetValue);
        mergeIntoClone(nestedClone, sourceValue);
        Reflect.set(target, key, nestedClone);
      } else {
        Reflect.set(target, key, sourceValue);
      }
    } else if (sourceValue !== undefined && sourceValue !== null) {
      Reflect.set(target, key, sourceValue);
    }
  }
}

function deepMerge<T extends object>(target: T, source: unknown): T {
  const result = structuredClone(target);
  if (isPlainObject(source)) {
    mergeIntoClone(result, source);
  }
  return result;
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  const [brandingState, setBrandingState] = useState<BrandingCore & { assets?: BrandingAssets }>({
    ...brandingCore,
    assets: defaultBranding.assets
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isCustomized, setIsCustomized] = useState(false);

  const loadBranding = useCallback(async (signal?: AbortSignal) => {
    try {
      setIsLoading(true);
      const response = await fetch(
        '/api/admin/branding',
        signal ? { signal } : undefined,
      );
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const result: unknown = await response.json();
      const resultData = isPlainObject(result) && result['success'] && isPlainObject(result['data'])
        ? result['data']
        : null;

      if (resultData) {
        if (resultData['isDefault']) {
          // Using default values
          setBrandingState({
            ...brandingCore,
            assets: defaultBranding.assets
          });
          setIsCustomized(false);
        } else {
          // Using customized values from DB
          if (typeof resultData['config'] !== 'string') {
            throw new Error('Invalid branding config');
          }
          const customConfig: unknown = JSON.parse(resultData['config']);
          // Deep merge with defaults to preserve nested default values
          const mergedConfig = deepMerge(brandingCore, customConfig);
          
          // Prioriser logoFilename pour éviter les anciennes URLs MinIO internes
          // stockées en base (ex: localhost/172.x non accessibles depuis le navigateur).
          // Si pas de filename, n'accepter qu'une URL relative interne.
          let logoUrl: string = defaultBranding.assets.logo;
          const customRecord = isPlainObject(customConfig) ? customConfig : null;
          const logoFilename = customRecord?.['logoFilename'];
          const customLogoUrl = customRecord?.['logoUrl'];
          if (typeof logoFilename === 'string' && logoFilename.trim().length > 0) {
            logoUrl = `/api/admin/branding/logo/${encodeURIComponent(logoFilename)}`;
          } else if (
            typeof customLogoUrl === 'string' &&
            customLogoUrl.trim().startsWith('/')
          ) {
            logoUrl = customLogoUrl.trim();
          }

          setBrandingState({
            ...mergedConfig,
            assets: {
              ...defaultBranding.assets,
              logo: logoUrl
            }
          });
          setIsCustomized(true);
        }
      }
    } catch (error) {
      if (signal?.aborted) return;

      console.warn('Failed to load branding config, using defaults:', error);
      // Fallback to default values
      setBrandingState({
        ...brandingCore,
        assets: defaultBranding.assets
      });
      setIsCustomized(false);
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      void loadBranding(controller.signal);
    });
    return () => controller.abort();
  }, [loadBranding]);

  // Appliquer les couleurs au CSS quand le branding change
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const root = document.documentElement;
    const colors = brandingState.colors;

    console.log('[BrandingContext] Application des couleurs:', colors);

    const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
      const sn = s / 100;
      const ln = l / 100;
      const a = sn * Math.min(ln, 1 - ln);
      const f = (n: number) => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)));
      };
      return [f(0), f(8), f(4)];
    };

    const relativeLuminance = (rgb: [number, number, number]): number => {
      const lin = (channel: number) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
    };

    const contrastRatio = (l1: number, l2: number): number =>
      (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

    const clampPrimaryForWcagAA = (hslValue: string): string => {
      const match = /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/.exec(hslValue.trim());
      if (!match) return hslValue;
      const h = Number(match[1]);
      const s = Number(match[2]);
      let l = Number(match[3]);
      // White (#ffffff) = 1.0, card (#f7f8f8) ~ 0.935, muted (#e5e5e6) ~ 0.785
      while (
        l > 12 &&
        (contrastRatio(1.0, relativeLuminance(hslToRgb(h, s, l))) < 4.6 ||
          contrastRatio(0.785, relativeLuminance(hslToRgb(h, s, l))) < 4.6)
      ) {
        l -= 1;
      }
      return `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;
    };

    // Fonction pour convertir hex en HSL
    const hexToHSL = (hex: string): string => {
      // Enlever le # si présent
      hex = hex.replace(/^#/, '');

      // Convertir en RGB
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let h = 0, s = 0, l = (max + min) / 2;

      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

        switch (max) {
          case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
          case g: h = ((b - r) / d + 2) / 6; break;
          case b: h = ((r - g) / d + 4) / 6; break;
        }
      }

      h = Math.round(h * 360);
      s = Math.round(s * 100);
      l = Math.round(l * 100);

      return `${h} ${s}% ${l}%`;
    };

    // Appliquer les couleurs aux variables CSS (avec garantie contraste WCAG AA)
    if (colors.primary) {
      try {
        const rawPrimaryHSL = colors.primary.startsWith('#') ? hexToHSL(colors.primary) : colors.primary;
        const primaryHSL = clampPrimaryForWcagAA(rawPrimaryHSL);
        root.style.setProperty('--primary', primaryHSL);
        root.style.setProperty('--ring', primaryHSL);
        root.style.setProperty('--sidebar-primary', primaryHSL);
        root.style.setProperty('--chart-1', primaryHSL);
        // Variables CJD custom
        root.style.setProperty('--cjd-green', primaryHSL);
      } catch (error) {
        console.error('[BrandingContext] Erreur conversion primary:', error);
      }
    }

    if (colors.primaryDark) {
      try {
        const rawDarkHSL = colors.primaryDark.startsWith('#') ? hexToHSL(colors.primaryDark) : colors.primaryDark;
        const darkHSL = clampPrimaryForWcagAA(rawDarkHSL);
        root.style.setProperty('--accent-foreground', darkHSL);
        root.style.setProperty('--sidebar-accent-foreground', darkHSL);
        // Variables CJD custom
        root.style.setProperty('--cjd-green-dark', darkHSL);
      } catch (error) {
        console.error('[BrandingContext] Erreur conversion primaryDark:', error);
      }
    }

    if (colors.primaryLight) {
      try {
        const lightHSL = colors.primaryLight.startsWith('#') ? hexToHSL(colors.primaryLight) : colors.primaryLight;
        console.log('[BrandingContext] Application primaryLight:', colors.primaryLight, '->', lightHSL);
        root.style.setProperty('--accent', lightHSL);
        root.style.setProperty('--sidebar-accent', lightHSL);
        // Variables CJD custom
        root.style.setProperty('--cjd-green-light', lightHSL);
      } catch (error) {
        console.error('[BrandingContext] Erreur conversion primaryLight:', error);
      }
    }

    if (colors.secondary) {
      try {
        const secondaryHSL = colors.secondary.startsWith('#') ? hexToHSL(colors.secondary) : colors.secondary;
        console.log('[BrandingContext] Application secondary:', colors.secondary, '->', secondaryHSL);
        root.style.setProperty('--secondary', secondaryHSL);
      } catch (error) {
        console.error('[BrandingContext] Erreur conversion secondary:', error);
      }
    }
  }, [brandingState.colors]);

  return (
    <BrandingContext.Provider value={{ 
      branding: brandingState, 
      isLoading, 
      isCustomized,
      reloadBranding: loadBranding 
    }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (!context) {
    throw new Error('useBranding must be used within BrandingProvider');
  }
  return context;
}
