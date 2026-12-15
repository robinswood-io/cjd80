import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { asRecord, createIsolatedRequire, loadIsolatedModule } from '../../utils/bun-test-compat';

type BrandingCore = {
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
  };
  colors: Record<string, string>;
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
};

type BrandingCoreModule = {
  brandingCore: BrandingCore;
  getBrandColor: (colorName: string) => string | undefined;
  getAppName: () => string;
  getShortAppName: () => string;
  getOrgName: () => string;
  getSuccessColor: () => string;
  getWarningColor: () => string;
  getErrorColor: () => string;
  getInfoColor: () => string;
};

const cjsRequire = createIsolatedRequire(import.meta.url);
const brandingCorePath = cjsRequire.resolve('../../../lib/config/branding-core.js');
const branding = loadIsolatedModule<BrandingCoreModule>(
  cjsRequire,
  brandingCorePath,
  ['brandingCore', 'getBrandColor', 'getAppName', 'getShortAppName', 'getOrgName'],
);

let initialSnapshot = '';

describe('lib/config/branding-core.js - iteration1', () => {
  beforeEach(() => {
    initialSnapshot = JSON.stringify(branding.brandingCore);
  });

  afterEach(() => {
    const restored = asRecord(JSON.parse(initialSnapshot));

    for (const key of Object.keys(branding.brandingCore)) {
      Reflect.deleteProperty(branding.brandingCore, key);
    }
    Object.assign(branding.brandingCore, restored);
  });

  it('returns base app and organization names through exported helpers', () => {
    expect(branding.getAppName()).toBe(branding.brandingCore.app.name);
    expect(branding.getShortAppName()).toBe(branding.brandingCore.app.shortName);
    expect(branding.getOrgName()).toBe(branding.brandingCore.organization.name);
  });

  it('returns configured primary color and semantic colors', () => {
    const primary: unknown = branding.brandingCore.colors['primary'];
    const success: unknown = branding.brandingCore.colors['success'];
    const warning: unknown = branding.brandingCore.colors['warning'];
    const error: unknown = branding.brandingCore.colors['error'];
    const info: unknown = branding.brandingCore.colors['info'];
    expect(branding.getBrandColor('primary')).toBe(typeof primary === 'string' ? primary : '');
    expect(branding.getSuccessColor()).toBe(typeof success === 'string' ? success : '');
    expect(branding.getWarningColor()).toBe(typeof warning === 'string' ? warning : '');
    expect(branding.getErrorColor()).toBe(typeof error === 'string' ? error : '');
    expect(branding.getInfoColor()).toBe(typeof info === 'string' ? info : '');
  });

  it('returns undefined for unknown or case-mismatched color keys', () => {
    expect(branding.getBrandColor('doesNotExist')).toBeUndefined();
    expect(branding.getBrandColor('PRIMARY')).toBeUndefined();
  });

  it('uses latest runtime value when a semantic color is overridden', () => {
    branding.brandingCore.colors['success'] = '#10b981';
    expect(branding.getSuccessColor()).toBe('#10b981');
  });

  it('reads dynamic runtime updates for app and organization names', () => {
    branding.brandingCore.app.name = 'Komuno X';
    branding.brandingCore.app.shortName = 'KMX';
    branding.brandingCore.organization.name = 'Acme Org';

    expect(branding.getAppName()).toBe('Komuno X');
    expect(branding.getShortAppName()).toBe('KMX');
    expect(branding.getOrgName()).toBe('Acme Org');
  });

  it('keeps core sections populated for theme and metadata usage', () => {
    expect(branding.brandingCore.fonts.primary.length).toBeGreaterThan(0);
    expect(branding.brandingCore.fonts.weights.length).toBeGreaterThan(0);
    expect(branding.brandingCore.pwa.categories.length).toBeGreaterThan(0);
    expect(branding.brandingCore.social.ogType).toBe('website');
    expect(branding.brandingCore.links.website).toBe('');
  });

  it('allows retrieving dynamically injected color tokens via generic helper', () => {
    branding.brandingCore.colors['customAnalytics'] = '#123456';
    expect(branding.getBrandColor('customAnalytics')).toBe('#123456');
  });
});
