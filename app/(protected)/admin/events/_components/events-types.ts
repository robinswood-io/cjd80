import type { EventWithInscriptions } from '@/components/event-detail-modal';

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'postponed' | 'completed';
export type ButtonMode = 'subscribe' | 'unsubscribe' | 'both' | 'custom';

export interface Event {
  id: string;
  title: string;
  description?: string;
  date: string;
  location?: string;
  maxParticipants?: number;
  helloAssoLink?: string;
  status: EventStatus;
  inscriptionCount?: number;
  unsubscriptionCount?: number;
  showInscriptionsCount?: boolean;
  showAvailableSeats?: boolean;
  allowUnsubscribe?: boolean;
  redUnsubscribeButton?: boolean;
  buttonMode?: ButtonMode;
  customButtonText?: string;
}

export interface Inscription {
  id: string;
  name: string;
  email: string;
  company?: string;
  phone?: string;
  createdAt: string;
}

export interface EventFormState {
  title: string;
  description: string;
  date: string;
  location: string;
  maxParticipants: string;
  helloAssoLink: string;
  status: EventStatus;
  showInscriptionsCount: boolean;
  showAvailableSeats: boolean;
  allowUnsubscribe: boolean;
  redUnsubscribeButton: boolean;
  buttonMode: ButtonMode;
  customButtonText: string;
}

export interface CreateEventPayload {
  title: string;
  description?: string;
  date: string;
  location?: string;
  maxParticipants?: number;
  helloAssoLink?: string;
  status: EventStatus;
  showInscriptionsCount?: boolean;
  showAvailableSeats?: boolean;
  allowUnsubscribe?: boolean;
  redUnsubscribeButton?: boolean;
  buttonMode?: ButtonMode;
  customButtonText?: string;
}

export const defaultEventForm: EventFormState = {
  title: '',
  description: '',
  date: '',
  location: '',
  maxParticipants: '',
  helloAssoLink: '',
  status: 'published',
  showInscriptionsCount: true,
  showAvailableSeats: true,
  allowUnsubscribe: false,
  redUnsubscribeButton: false,
  buttonMode: 'subscribe',
  customButtonText: '',
};

export function toButtonMode(value: string): ButtonMode {
  switch (value) {
    case 'subscribe':
    case 'unsubscribe':
    case 'both':
    case 'custom':
      return value;
    default:
      return 'subscribe';
  }
}

export function toEventStatus(value: string | undefined): EventStatus {
  switch (value) {
    case 'draft':
    case 'published':
    case 'cancelled':
    case 'postponed':
    case 'completed':
      return value;
    default:
      return 'published';
  }
}

export function toEventDetail(event: Event): EventWithInscriptions {
  return {
    ...event,
    inscriptionCount: event.inscriptionCount ?? 0,
    unsubscriptionCount: event.unsubscriptionCount ?? 0,
  };
}

export function fromEventDetail(event: EventWithInscriptions): Event {
  return {
    id: event.id,
    title: event.title,
    ...(typeof event.description === 'string' ? { description: event.description } : {}),
    date: event.date instanceof Date ? event.date.toISOString() : event.date,
    ...(typeof event.location === 'string' ? { location: event.location } : {}),
    ...(typeof event.maxParticipants === 'number'
      ? { maxParticipants: event.maxParticipants }
      : {}),
    ...(typeof event.helloAssoLink === 'string' ? { helloAssoLink: event.helloAssoLink } : {}),
    status: toEventStatus(event.status),
    inscriptionCount: event.inscriptionCount,
    unsubscriptionCount: event.unsubscriptionCount,
  };
}

export function buildEventPayload(formData: EventFormState): CreateEventPayload {
  return {
    title: formData.title,
    ...(formData.description ? { description: formData.description } : {}),
    date: new Date(formData.date).toISOString(),
    ...(formData.location ? { location: formData.location } : {}),
    ...(formData.maxParticipants ? { maxParticipants: Number.parseInt(formData.maxParticipants, 10) } : {}),
    ...(formData.helloAssoLink ? { helloAssoLink: formData.helloAssoLink } : {}),
    status: formData.status,
    showInscriptionsCount: formData.showInscriptionsCount,
    showAvailableSeats: formData.showAvailableSeats,
    allowUnsubscribe: formData.allowUnsubscribe,
    redUnsubscribeButton: formData.redUnsubscribeButton,
    buttonMode: formData.buttonMode,
    ...(formData.customButtonText ? { customButtonText: formData.customButtonText } : {}),
  };
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'published':
      return 'bg-success-light text-success-dark border-success/20';
    case 'draft':
      return 'bg-muted text-muted-foreground border-border';
    case 'cancelled':
      return 'bg-error-light text-error-dark border-error/20';
    case 'postponed':
      return 'bg-warning-light text-warning-dark border-warning/20';
    case 'completed':
      return 'bg-info-light text-info-dark border-info/20';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}

export function getStatusLabel(status: string): string {
  switch (status) {
    case 'published':
      return 'Publié';
    case 'draft':
      return 'Brouillon';
    case 'cancelled':
      return 'Annulé';
    case 'postponed':
      return 'Reporté';
    case 'completed':
      return 'Terminé';
    default:
      return status;
  }
}
