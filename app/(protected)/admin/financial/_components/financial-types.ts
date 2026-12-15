export {
  getDurationTypeLabel,
  getStatusBadgeColor,
  getStatusLabel,
  getSubscriptionTypeLabel,
} from '../_subscriptions-handlers';

export interface BudgetStats {
  totalAllocated: number;
  totalSpent: number;
  count: number;
  balance: number;
}

export interface ExpenseStats {
  total: number;
  average: number;
  count: number;
  categoriesCount: number;
}

export interface KPIs {
  totalBudget: number;
  totalExpenses: number;
  balance: number;
  utilizationRate: number;
}

export interface Budget {
  id: string;
  name: string;
  category?: string;
  amount: number;
  spent?: number;
  period: string;
}

export interface Expense {
  id: string;
  description: string;
  category?: string;
  amount: number;
  date: string;
}

export type RevenueType = 'donation' | 'grant' | 'sponsorship' | 'other';
export type BudgetPeriod = 'month' | 'quarter' | 'year';
export type SubscriptionKind = 'adherent' | 'parrain' | 'bienfaiteur' | 'autre';
export type SubscriptionDuration = 'monthly' | 'quarterly' | 'yearly';
export type SubscriptionStatusFilter = 'all' | 'active' | 'expired' | 'pending';
export type SubscriptionTypesTab = 'members' | 'types';

export interface FinancialRevenue {
  id: string;
  revenueType: RevenueType;
  sourceName: string;
  sourceContact?: string;
  amountInCents: number;
  categoryId?: string;
  receivedDate: string;
  paymentMethod?: string;
  receiptUrl?: string;
  notes?: string;
}

export interface RevenueStats {
  totalAmount: number;
  countByType: Array<{ type: string; count: number; total: number }>;
  topDonors: Array<{ name: string; total: number }>;
}

export interface MemberSubscription {
  id: string;
  memberName: string;
  memberEmail: string;
  subscriptionType: SubscriptionKind;
  amountInCents: number;
  durationType: SubscriptionDuration;
  paymentDate: string;
  startDate: string;
  endDate: string;
  status: 'active' | 'expired' | 'pending';
  paymentMethod?: string;
  notes?: string;
}

export interface SubscriptionType {
  id: string;
  name: string;
  description?: string;
  amountInCents: number;
  durationType: SubscriptionDuration;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { subscriptions: number };
}

export interface SubscriptionStats {
  totalAmount: number;
  activeMembers: number;
  expiringMembersCount: number;
  renewalRate: number;
  byType: Array<{ type: string; count: number; total: number }>;
}

export interface DashboardOverview {
  subscriptions: {
    total: number;
    activeMembers: number;
  };
  revenues: {
    total: number;
    byType: {
      donations: number;
      grants: number;
      sponsorships: number;
    };
  };
  expenses: {
    total: number;
    count: number;
  };
  treasury: {
    balance: number;
    trend: 'up' | 'down' | 'stable';
  };
}

export interface BudgetFormState {
  name: string;
  category: string;
  amount: string;
  period: BudgetPeriod;
  year: number;
}

export interface EditBudgetFormState {
  name: string;
  category: string;
  amount: string;
  period: BudgetPeriod;
}

export interface ExpenseFormState {
  description: string;
  amount: string;
  category: string;
  date: string;
}

export interface RevenueFormState {
  revenueType: RevenueType;
  sourceName: string;
  sourceContact: string;
  amount: string;
  categoryId: string;
  receivedDate: string;
  paymentMethod: string;
  receiptUrl: string;
  notes: string;
}

export interface SubscriptionFormState {
  memberName: string;
  memberEmail: string;
  subscriptionType: SubscriptionKind;
  amount: string;
  durationType: SubscriptionDuration;
  paymentDate: string;
  paymentMethod: string;
  notes: string;
}

export interface TypeFormState {
  name: string;
  description: string;
  amount: string;
  durationType: SubscriptionDuration;
  isActive: boolean;
}

export interface AssignFormState {
  subscriptionTypeId: string;
  memberName: string;
  memberEmail: string;
  startDate: string;
  paymentMethod: string;
  notes: string;
}

export const CHART_COLORS = ['#22c55e', '#3b82f6', '#a855f7', '#f97316'] as const;

export function getTodayIso(): string {
  return new Date().toISOString().split('T')[0] ?? '';
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

export function toSubscriptionKind(value: string): SubscriptionKind {
  switch (value) {
    case 'adherent':
    case 'parrain':
    case 'bienfaiteur':
    case 'autre':
      return value;
    default:
      return 'adherent';
  }
}

export function toSubscriptionDuration(value: string): SubscriptionDuration {
  switch (value) {
    case 'monthly':
    case 'quarterly':
    case 'yearly':
      return value;
    default:
      return 'yearly';
  }
}

export function toBudgetPeriod(value: string): BudgetPeriod {
  switch (value) {
    case 'month':
    case 'quarter':
    case 'year':
      return value;
    default:
      return 'year';
  }
}

export function toRevenueType(value: string): RevenueType {
  switch (value) {
    case 'donation':
    case 'grant':
    case 'sponsorship':
    case 'other':
      return value;
    default:
      return 'other';
  }
}

export function toSubscriptionsTab(value: string): SubscriptionTypesTab {
  return value === 'types' ? 'types' : 'members';
}

export function getDurationLabel(endDate: string, nowMs: number): string {
  const end = new Date(endDate);
  const diffTime = end.getTime() - nowMs;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'Expiré';
  if (diffDays === 0) return "Expire aujourd'hui";
  if (diffDays === 1) return 'Expire demain';
  if (diffDays < 7) return `Expire dans ${diffDays} jours`;
  if (diffDays < 30) return `Expire dans ${Math.ceil(diffDays / 7)} semaines`;
  return `Expire dans ${Math.ceil(diffDays / 30)} mois`;
}

export function getSubscriptionTypeCount(type: SubscriptionType | null | undefined): number {
  if (!type) return 0;
  const raw = new Map<string, unknown>(Object.entries(type)).get('_count');
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'subscriptions' in raw &&
    typeof raw.subscriptions === 'number'
  ) {
    return raw.subscriptions;
  }
  return 0;
}
