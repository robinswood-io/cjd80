import { brandingCore } from '@/lib/config/branding-core';

export interface BrandingApiData {
  config?: string;
  isDefault?: boolean;
}

export interface BrandingModuleConfig {
  enabled: boolean;
  label: string;
  description: string;
}

export interface EditableBrandingConfig {
  organization: {
    name: string;
    fullName: string;
    tagline: string;
    url: string;
    email: string;
  };
  app: {
    name: string;
    shortName: string;
    description: string;
    ideaBoxName: string;
    showLogo: boolean;
  };
  modules: Record<string, BrandingModuleConfig>;
  colors: {
    primary: string;
    primaryDark: string;
    primaryLight: string;
    secondary: string;
    accent: string;
    background: string;
    success: string;
    successDark: string;
    successLight: string;
    warning: string;
    warningDark: string;
    warningLight: string;
    error: string;
    errorDark: string;
    errorLight: string;
    info: string;
    infoDark: string;
    infoLight: string;
    chart1: string;
    chart2: string;
    chart3: string;
    chart4: string;
    chart5: string;
    white: string;
    black: string;
    chartBorder: string;
    chartGrid: string;
  };
  fonts: {
    primary: string;
    googleFontsUrl: string;
    weights: number[];
  };
  pwa: {
    themeColor: string;
    backgroundColor: string;
    display: string;
    orientation: string;
    categories: string[];
    lang: string;
  };
  social: {
    ogType: string;
    twitterCard: string;
  };
  links: {
    website: string;
    support: string;
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
}

export function createDefaultConfig(): EditableBrandingConfig {
  return {
    organization: { ...brandingCore.organization },
    app: { ...brandingCore.app },
    modules: {
      events: { ...brandingCore.modules.events },
      ideas: { ...brandingCore.modules.ideas },
      forms: { ...brandingCore.modules.forms },
      loans: { ...brandingCore.modules.loans },
      tools: { ...brandingCore.modules.tools },
    },
    colors: { ...brandingCore.colors },
    fonts: {
      primary: brandingCore.fonts.primary,
      googleFontsUrl: brandingCore.fonts.googleFontsUrl,
      weights: [...brandingCore.fonts.weights],
    },
    pwa: {
      themeColor: brandingCore.pwa.themeColor,
      backgroundColor: brandingCore.pwa.backgroundColor,
      display: brandingCore.pwa.display,
      orientation: brandingCore.pwa.orientation,
      categories: [...brandingCore.pwa.categories],
      lang: brandingCore.pwa.lang,
    },
    social: { ...brandingCore.social },
    links: { ...brandingCore.links },
  };
}

export function mergeConfig(raw: unknown): EditableBrandingConfig {
  const base = createDefaultConfig();
  if (!isRecord(raw)) {
    return base;
  }

  const appRaw = raw['app'];
  if (isRecord(appRaw)) {
    base.app.name = pickString(appRaw, 'name') ?? base.app.name;
    base.app.shortName = pickString(appRaw, 'shortName') ?? base.app.shortName;
    base.app.description = pickString(appRaw, 'description') ?? base.app.description;
    base.app.ideaBoxName = pickString(appRaw, 'ideaBoxName') ?? base.app.ideaBoxName;
    if (typeof appRaw['showLogo'] === 'boolean') {
      base.app.showLogo = appRaw['showLogo'];
    }
  }

  const modulesRaw = raw['modules'];
  if (isRecord(modulesRaw)) {
    for (const [key, entry] of Object.entries(modulesRaw)) {
      if (isRecord(entry)) {
        const current = base.modules[key];
        base.modules[key] = {
          enabled: typeof entry['enabled'] === 'boolean' ? entry['enabled'] : (current?.enabled ?? true),
          label: pickString(entry, 'label') ?? current?.label ?? key,
          description: pickString(entry, 'description') ?? current?.description ?? '',
        };
      }
    }
  }

  const orgRaw = raw['organization'];
  if (isRecord(orgRaw)) {
    base.organization.name = pickString(orgRaw, 'name') ?? base.organization.name;
    base.organization.fullName = pickString(orgRaw, 'fullName') ?? base.organization.fullName;
    base.organization.tagline = pickString(orgRaw, 'tagline') ?? base.organization.tagline;
    base.organization.url = pickString(orgRaw, 'url') ?? base.organization.url;
    base.organization.email = pickString(orgRaw, 'email') ?? base.organization.email;
  }

  const colorsRaw = raw['colors'];
  if (isRecord(colorsRaw)) {
    base.colors.primary = pickString(colorsRaw, 'primary') ?? base.colors.primary;
    base.colors.primaryDark = pickString(colorsRaw, 'primaryDark') ?? base.colors.primaryDark;
    base.colors.primaryLight = pickString(colorsRaw, 'primaryLight') ?? base.colors.primaryLight;
    base.colors.secondary = pickString(colorsRaw, 'secondary') ?? base.colors.secondary;
    base.colors.accent = pickString(colorsRaw, 'accent') ?? base.colors.accent;
  }

  const pwaRaw = raw['pwa'];
  if (isRecord(pwaRaw)) {
    base.pwa.themeColor = pickString(pwaRaw, 'themeColor') ?? base.pwa.themeColor;
    base.pwa.backgroundColor = pickString(pwaRaw, 'backgroundColor') ?? base.pwa.backgroundColor;
    base.pwa.display = pickString(pwaRaw, 'display') ?? base.pwa.display;
    base.pwa.orientation = pickString(pwaRaw, 'orientation') ?? base.pwa.orientation;
    base.pwa.lang = pickString(pwaRaw, 'lang') ?? base.pwa.lang;
  }

  const linksRaw = raw['links'];
  if (isRecord(linksRaw)) {
    base.links.website = pickString(linksRaw, 'website') ?? base.links.website;
    base.links.support = pickString(linksRaw, 'support') ?? base.links.support;
  }

  return base;
}

export function isDefaultBranding(config: EditableBrandingConfig): boolean {
  const defaults = createDefaultConfig();
  return (
    config.app.name === defaults.app.name &&
    config.app.shortName === defaults.app.shortName &&
    config.app.description === defaults.app.description &&
    config.app.ideaBoxName === defaults.app.ideaBoxName &&
    config.app.showLogo === defaults.app.showLogo &&
    config.organization.name === defaults.organization.name &&
    config.organization.fullName === defaults.organization.fullName &&
    config.organization.tagline === defaults.organization.tagline &&
    config.organization.url === defaults.organization.url &&
    config.organization.email === defaults.organization.email &&
    config.colors.primary === defaults.colors.primary &&
    config.colors.primaryDark === defaults.colors.primaryDark &&
    config.colors.primaryLight === defaults.colors.primaryLight &&
    config.colors.secondary === defaults.colors.secondary &&
    config.colors.accent === defaults.colors.accent
  );
}
