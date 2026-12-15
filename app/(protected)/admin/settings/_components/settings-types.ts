import { Calendar, FileQuestion, Lightbulb, Package, Wrench } from 'lucide-react';
import { brandingCore } from '@/lib/config/branding-core';

export interface ModuleConfig {
  enabled: boolean;
  label: string;
  description: string;
}

export interface ModulesConfig {
  events: ModuleConfig;
  ideas: ModuleConfig;
  forms: ModuleConfig;
  loans: ModuleConfig;
  tools: ModuleConfig;
}

export interface FederationSettingsPayload {
  canConfigureAutoShare: boolean;
  autoShareEventsToParent: boolean;
  reason?: string;
  relation?: {
    parentName?: string;
    childName?: string;
  };
}

export interface GeneralSettingsState {
  appName: string;
  organizationName: string;
  email: string;
  timezone: string;
  language: string;
  itemsPerPage: string;
}

export interface BrandingColorsState {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  secondary: string;
  accent: string;
  success: string;
  successDark: string;
  successLight: string;
  warning: string;
  warningDark: string;
  error: string;
  errorDark: string;
  info: string;
  infoDark: string;
}

export interface NotificationSettingsState {
  enableEmailNotifications: boolean;
  enablePushNotifications: boolean;
  notifyOnNewIdea: boolean;
  notifyOnNewEvent: boolean;
  notifyOnEventUpdate: boolean;
  notifyOnNewInscription: boolean;
  notifyOnLoanRequest: boolean;
}

export interface FederationSettingsState {
  canConfigureAutoShare: boolean;
  autoShareEventsToParent: boolean;
  relationLabel: string;
}

export interface EmailConfigState {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
}

export const MODULE_KEYS: readonly (keyof ModulesConfig)[] = [
  'events',
  'ideas',
  'forms',
  'loans',
  'tools',
];

export const MODULE_ICONS = {
  events: Calendar,
  ideas: Lightbulb,
  forms: FileQuestion,
  loans: Package,
  tools: Wrench,
};

export function createDefaultModules(): ModulesConfig {
  return {
    events: { ...brandingCore.modules.events },
    ideas: { ...brandingCore.modules.ideas },
    forms: { ...brandingCore.modules.forms },
    loans: { ...brandingCore.modules.loans },
    tools: { ...brandingCore.modules.tools },
  };
}

export function mergeModules(raw: unknown): ModulesConfig {
  const base = createDefaultModules();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return base;
  }
  const source: Partial<Record<keyof ModulesConfig, unknown>> = raw;
  for (const key of MODULE_KEYS) {
    const candidate = source[key];
    if (typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate)) {
      const current = base[key];
      const enabledVal = 'enabled' in candidate && typeof candidate.enabled === 'boolean'
        ? candidate.enabled
        : current.enabled;
      const labelVal = 'label' in candidate && typeof candidate.label === 'string'
        ? candidate.label
        : current.label;
      const descVal = 'description' in candidate && typeof candidate.description === 'string'
        ? candidate.description
        : current.description;
      base[key] = {
        enabled: enabledVal,
        label: labelVal,
        description: descVal,
      };
    }
  }
  return base;
}

export function pickString(obj: Record<string, unknown>, key: string, fallback = ''): string {
  const value = obj[key];
  return typeof value === 'string' ? value : fallback;
}

export function pickNumber(obj: Record<string, unknown>, key: string, fallback: number): number {
  const value = obj[key];
  return typeof value === 'number' ? value : fallback;
}

export function pickBoolean(obj: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = obj[key];
  return typeof value === 'boolean' ? value : fallback;
}
