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
  createdBy?: string;
  assignedTo?: string;
  createdAt?: string;
}

export interface OwnershipHistory {
  id: string;
  memberEmail: string;
  action: string;
  adminEmail: string;
  fromEmail?: string;
  toEmail: string;
  note?: string;
  createdAt: string;
}

export interface Administrator {
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
}

export interface Activity {
  id: string;
  type: string;
  description: string;
  date: string;
}

export interface Subscription {
  id: number;
  amountInCents: number;
  startDate: string;
  endDate: string;
  subscriptionType?: string;
  status?: string;
  paymentMethod?: string;
}

export interface MemberDetailsData {
  member: Member;
  tags: Array<{ id: string; name: string; color?: string }>;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority?: string;
    dueDate?: string;
  }>;
  relations: Array<{
    id: string;
    relationType: string;
    relatedMemberEmail: string;
    relatedMemberName?: string;
  }>;
  subscriptions: Array<Subscription>;
}

export interface MemberContact {
  id: string;
  memberEmail: string;
  type: 'meeting' | 'email' | 'call' | 'lunch' | 'event';
  subject: string;
  date: string;
  duration?: number;
  description: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface InteractionFormState {
  type: MemberContact['type'];
  subject: string;
  date: string;
  duration: string;
  description: string;
  notes: string;
}

export const CONTACT_TYPES: readonly MemberContact['type'][] = [
  'meeting',
  'call',
  'email',
  'lunch',
  'event',
];

export const CONTACT_TYPE_CONFIG: Record<MemberContact['type'], { label: string; className: string }> = {
  meeting: { label: 'Réunion', className: 'bg-info-light text-info-dark' },
  call: { label: 'Appel', className: 'bg-success-light text-success-dark' },
  email: { label: 'Email', className: 'bg-muted text-muted-foreground' },
  lunch: { label: 'Déjeuner', className: 'bg-warning-light text-warning-dark' },
  event: { label: 'Événement', className: 'bg-primary/10 text-primary' },
};

export function toContactType(value: string): MemberContact['type'] {
  switch (value) {
    case 'meeting':
    case 'call':
    case 'email':
    case 'lunch':
    case 'event':
      return value;
    default:
      return 'call';
  }
}

export function getRelationTypeLabel(type: string): string {
  switch (type) {
    case 'sponsor':
      return 'Parrain/Marraine';
    case 'team':
      return 'Équipe/Collègue';
    case 'custom':
      return 'Relation personnalisée';
    default:
      return type;
  }
}
