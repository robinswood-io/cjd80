export interface Member {
  email: string;
  firstName: string;
  lastName: string;
  company?: string;
  status: string;
  engagementScore?: number;
  phone?: string;
  role?: string;
  cjdRole?: string;
  notes?: string;
  proposedBy?: string;
  prospectionStatus?:
    | 'Qualification'
    | 'R1'
    | 'R2'
    | 'Contractualisation'
    | 'Hors cible'
    | 'En réflexion'
    | 'Refusé'
    | 'Signé'
    | null;
  firstContactDate?: string | null;
  appointmentDate?: string | null;
  city?: string;
}

export interface EditMemberFormData {
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
  role: string;
  cjdRole: string;
  notes: string;
}

export interface MemberTag {
  id: string;
  name: string;
  color: string;
  description?: string;
  createdAt: string;
  _count?: {
    assignments: number;
  };
}

export interface TagFormData {
  name: string;
  color: string;
  description: string;
}

export interface AdminOption {
  email: string;
  firstName?: string;
  lastName?: string;
}

export interface SubscriptionTypeOption {
  id: string;
  name: string;
  amountInCents: number;
  durationType: string;
}

export const DEFAULT_COLORS = [
  '#3b82f6',
  '#ef4444',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
];

export const BULK_STATUS_OPTIONS = [
  { value: 'active', label: 'Actif' },
  { value: 'inactive', label: 'Inactif' },
  { value: 'proposed', label: 'Proposé' },
];

const normalizeEditableMemberValue = (value?: string) => {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
};

export const buildEditMemberPayload = (formData: EditMemberFormData) => ({
  firstName: formData.firstName.trim(),
  lastName: formData.lastName.trim(),
  company: normalizeEditableMemberValue(formData.company),
  phone: normalizeEditableMemberValue(formData.phone),
  role: normalizeEditableMemberValue(formData.role),
  cjdRole: normalizeEditableMemberValue(formData.cjdRole),
  notes: normalizeEditableMemberValue(formData.notes),
});

export function getTagAssignmentsCount(tag: MemberTag | null | undefined): number {
  if (!tag) return 0;
  const raw = new Map<string, unknown>(Object.entries(tag)).get('_count');
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'assignments' in raw &&
    typeof raw.assignments === 'number'
  ) {
    return raw.assignments;
  }
  return 0;
}

export function getUnifiedStatus(member: Member): string {
  if (member.status === 'active') return 'active';
  if (member.status === 'proposed') return 'proposed';
  if (member.status === 'inactive') return 'inactive';
  if (member.prospectionStatus) return member.prospectionStatus;
  return '';
}

export function getStatusBadgeStyles(status: string) {
  switch (status) {
    case 'active':
      return {
        bg: 'bg-success/10',
        text: 'text-success-dark',
        border: 'border-success/30',
        label: 'Actif',
      };
    case 'proposed':
      return {
        bg: 'bg-warning-light',
        text: 'text-warning-dark',
        border: 'border-warning',
        label: 'Proposé',
      };
    case 'inactive':
      return {
        bg: 'bg-muted',
        text: 'text-muted-foreground',
        border: 'border-border',
        label: 'Inactif',
      };
    case 'Qualification':
      return {
        bg: 'bg-muted',
        text: 'text-foreground',
        border: 'border-border',
        label: 'Qualification',
      };
    case 'R1':
      return {
        bg: 'bg-info-light',
        text: 'text-info-dark',
        border: 'border-info',
        label: 'R1',
      };
    case 'R2':
      return {
        bg: 'bg-warning-light',
        text: 'text-warning-dark',
        border: 'border-warning',
        label: 'R2',
      };
    case 'Contractualisation':
      return {
        bg: 'bg-success-light',
        text: 'text-success-dark',
        border: 'border-success',
        label: 'Contractualisation',
      };
    case 'Hors cible':
      return {
        bg: 'bg-muted',
        text: 'text-muted-foreground',
        border: 'border-border',
        label: 'Hors cible',
      };
    case 'En réflexion':
      return {
        bg: 'bg-primary/10',
        text: 'text-primary',
        border: 'border-primary/30',
        label: 'En réflexion',
      };
    case 'Refusé':
      return {
        bg: 'bg-error-light',
        text: 'text-error-dark',
        border: 'border-error',
        label: 'Refusé',
      };
    case 'Signé':
      return {
        bg: 'bg-success-light',
        text: 'text-success-dark',
        border: 'border-success',
        label: 'Signé',
      };
    default:
      return {
        bg: 'bg-muted',
        text: 'text-muted-foreground',
        border: 'border-border',
        label: status,
      };
  }
}
