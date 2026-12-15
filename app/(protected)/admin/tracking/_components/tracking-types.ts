export type EntityType = 'member' | 'patron';
export type MetricType = 'status_change' | 'engagement' | 'contact' | 'conversion' | 'activity';
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type AlertType = 'stale' | 'high_potential' | 'needs_followup' | 'conversion_opportunity';

export interface TrackingDashboard {
  memberCount: number;
  patronCount: number;
  averageEngagement: number;
  inactiveMembers: number;
}

export interface TrackingMetric {
  id: string;
  entityType: EntityType;
  metricType: MetricType;
  metricValue?: number | null;
  description?: string | null;
  recordedAt?: string;
}

export interface TrackingAlert {
  id: string;
  entityType: EntityType;
  entityEmail?: string | null;
  alertType: AlertType;
  title: string;
  message: string;
  severity: AlertSeverity;
  isResolved: boolean;
  isRead: boolean;
  createdAt?: string;
}

export interface MetricFormState {
  name: string;
  entityType: EntityType;
  entityId: string;
  entityEmail: string;
  metricType: MetricType;
  metricValue: string;
}

export interface AlertFormState {
  title: string;
  message: string;
  entityType: EntityType;
  entityId: string;
  entityEmail: string;
  alertType: AlertType;
  severity: AlertSeverity;
}

export function isEntityType(value: string): value is EntityType {
  return value === 'member' || value === 'patron';
}

export function isMetricType(value: string): value is MetricType {
  return (
    value === 'engagement' ||
    value === 'activity' ||
    value === 'contact' ||
    value === 'conversion' ||
    value === 'status_change'
  );
}

export function isAlertSeverity(value: string): value is AlertSeverity {
  return value === 'critical' || value === 'high' || value === 'medium' || value === 'low';
}

export function isAlertType(value: string): value is AlertType {
  return (
    value === 'stale' ||
    value === 'high_potential' ||
    value === 'needs_followup' ||
    value === 'conversion_opportunity'
  );
}

export function isResolvedFilter(value: string): value is 'true' | 'false' | 'all' {
  return value === 'true' || value === 'false' || value === 'all';
}
