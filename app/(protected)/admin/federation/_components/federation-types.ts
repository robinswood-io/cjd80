export interface OrganizationNetwork {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface Organization {
  id: string;
  networkId?: string | null;
  parentOrganizationId?: string | null;
  slug: string;
  name: string;
  type: 'network' | 'region' | 'section' | 'partner' | 'external';
  domain?: string | null;
  instanceUrl?: string | null;
  networkName?: string | null;
  parentName?: string | null;
  isActive: boolean;
}

export interface OrganizationRelation {
  id: string;
  fromOrganizationId: string;
  toOrganizationId: string;
  relationType: string;
  status: string;
  permissions?: Record<string, unknown>;
  syncEnabled?: boolean;
  syncStatus?: string;
  lastSyncAt?: string | null;
  hasFederationToken?: boolean;
  hasOutboundFederationToken?: boolean;
  federationTokenFingerprint?: string | null;
  federationTokenRotatedAt?: string | null;
  federationTokenEncryptedAt?: string | null;
  fromName?: string;
  toName?: string;
  fromType?: string;
  toType?: string;
}

export interface Syndication {
  id: string;
  eventId: string;
  sourceOrganizationId: string;
  targetOrganizationId: string;
  direction: 'upward' | 'downward' | 'lateral';
  status: string;
  includeInAgenda: boolean;
  eventTitle?: string;
  eventDate?: string;
  eventLocation?: string | null;
  sourceName?: string;
  targetName?: string;
  targetInstanceUrl?: string | null;
  remoteEventId?: string | null;
  remoteSyndicationId?: string | null;
  syncStatus?: string;
  syncError?: string | null;
  lastSyncAttemptAt?: string | null;
  syncAttempts?: number;
  createdAt: string;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  location?: string;
  organizationId?: string | null;
  federationStatus?: string;
  federationVisibility?: string;
}

export interface FormItem {
  id: string;
  title: string;
  slug: string;
  status: string;
  version: number;
  organizationId?: string | null;
  responseCount?: number;
  questionCount?: number;
}

export interface FormSyndication {
  id: string;
  formId: string;
  sourceOrganizationId: string;
  targetOrganizationId: string;
  direction: 'upward' | 'downward' | 'lateral';
  status: string;
  includeResponses: boolean;
  collectResponsesLocally: boolean;
  formTitle?: string;
  formSlug?: string;
  formStatus?: string;
  formVersion?: number;
  sourceName?: string;
  targetName?: string;
  targetInstanceUrl?: string | null;
  remoteFormId?: string | null;
  syncStatus?: string;
  syncError?: string | null;
  responseCount?: number;
  lastResponseAt?: string | null;
  createdAt: string;
}

export interface OverviewPayload {
  success: boolean;
  data: {
    counts: {
      networks: number;
      organizations: number;
      relations: number;
      pendingUpward: number;
      pendingDownward: number;
      agendaItems: number;
    };
    recentSyndications: Syndication[];
  };
}

export interface NewNetworkForm {
  slug: string;
  name: string;
  description: string;
}

export interface NewOrganizationForm {
  name: string;
  slug: string;
  type: string;
  networkId: string;
  parentOrganizationId: string;
  domain: string;
  instanceUrl: string;
}

export interface NewRelationForm {
  fromOrganizationId: string;
  toOrganizationId: string;
  relationType: string;
  federationToken: string;
  syncEnabled: boolean;
}

export interface RotatedTokenInfo {
  relationId: string;
  fingerprint?: string | null | undefined;
  tokenLength?: number | undefined;
}

export const organizationTypes = [
  { value: 'region', label: 'Région' },
  { value: 'section', label: 'Section' },
  { value: 'partner', label: 'Partenaire' },
  { value: 'external', label: 'Externe' },
  { value: 'network', label: 'Réseau' },
];

export const statusLabels: Record<string, string> = {
  draft: 'Brouillon',
  proposed: 'Proposé',
  accepted: 'Accepté',
  rejected: 'Refusé',
  revoked: 'Révoqué',
  auto_accepted: 'Auto-accepté',
};

export function formatDate(value?: string): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}
