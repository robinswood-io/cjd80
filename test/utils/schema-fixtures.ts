import type { z } from 'zod';
import type {
  Admin,
  Event,
  Idea,
  Inscription,
  InsertEmailConfig,
  InsertEvent,
  InsertIdea,
  InsertInscription,
  InsertLoanItem,
  InsertMember,
  InsertMemberActivity,
  InsertMemberRelation,
  InsertMemberSubscription,
  InsertMemberTag,
  InsertMemberTask,
  InsertUnsubscription,
  InsertUser,
  InsertVote,
  LoanItem,
  Member,
  Patron,
  Unsubscription,
  proposeMemberSchema,
  updateEventSchema,
  updateMemberSchema,
  updatePatronSchema,
} from '../../shared/schema';

export function makeAdminRow(overrides: Partial<Admin> = {}): Admin {
  return {
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    password: null,
    addedBy: null,
    role: 'ideas_reader',
    status: 'active',
    isActive: true,
    notificationEmail: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

export function makeIdeaRow(overrides: Partial<Idea> = {}): Idea {
  return {
    id: 'idea-1',
    title: 'Sample Idea',
    description: null,
    proposedBy: 'Test User',
    proposedByEmail: 'user@example.com',
    status: 'pending',
    featured: false,
    deadline: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedBy: null,
    ...overrides,
  };
}

export function makeEventRow(overrides: Partial<Event> = {}): Event {
  return {
    id: 'event-1',
    title: 'Sample Event',
    description: null,
    date: new Date('2099-01-01T10:00:00.000Z'),
    location: null,
    maxParticipants: null,
    helloAssoLink: null,
    enableExternalRedirect: false,
    externalRedirectUrl: null,
    showInscriptionsCount: true,
    showAvailableSeats: true,
    allowUnsubscribe: false,
    redUnsubscribeButton: false,
    buttonMode: 'subscribe',
    customButtonText: null,
    organizationId: null,
    originOrganizationId: null,
    sourceEventId: null,
    sourceInstanceUrl: null,
    federationVisibility: 'local',
    federationStatus: 'local_only',
    isFederatedCopy: false,
    canonicalEventId: null,
    status: 'published',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedBy: null,
    ...overrides,
  };
}

export function makeInscriptionRow(overrides: Partial<Inscription> = {}): Inscription {
  return {
    id: 'inscription-1',
    eventId: 'event-1',
    name: 'Test Registrant',
    email: 'registrant@example.com',
    company: null,
    phone: null,
    comments: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

export function makeMemberRow(overrides: Partial<Member> = {}): Member {
  return {
    id: 'member-1',
    email: 'member@example.com',
    firstName: 'Marie',
    lastName: 'Curie',
    company: null,
    department: null,
    city: null,
    postalCode: null,
    firstContactDate: null,
    meetingDate: null,
    sector: null,
    phone: null,
    role: null,
    cjdRole: null,
    notes: null,
    status: 'active',
    prospectionStatus: null,
    proposedBy: null,
    soncasProfile: null,
    createdBy: null,
    assignedTo: null,
    engagementScore: 0,
    firstSeenAt: new Date('2026-01-01T00:00:00.000Z'),
    lastActivityAt: new Date('2026-01-01T00:00:00.000Z'),
    activityCount: 0,
    subscriptionEndDate: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

export function makePatronRow(overrides: Partial<Patron> = {}): Patron {
  return {
    id: 'patron-1',
    firstName: 'Jean',
    lastName: 'Dupont',
    role: null,
    company: null,
    department: null,
    city: null,
    postalCode: null,
    sector: null,
    phone: null,
    email: 'patron@example.com',
    notes: null,
    status: 'active',
    referrerId: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    createdBy: null,
    ...overrides,
  };
}

export function makeInsertUserInput(overrides: Partial<InsertUser> = {}): InsertUser {
  return {
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    addedBy: undefined,
    role: 'ideas_reader',
    ...overrides,
  };
}

export function makeInsertIdeaInput(overrides: Partial<InsertIdea> = {}): InsertIdea {
  return {
    title: 'Sample Idea Title',
    description: undefined,
    proposedBy: 'Test User',
    proposedByEmail: 'user@example.com',
    company: undefined,
    phone: undefined,
    ...overrides,
  };
}

export function makeInsertEventInput(overrides: Partial<InsertEvent> = {}): InsertEvent {
  return {
    title: 'Sample Event Title',
    description: undefined,
    date: '2099-01-01T10:00:00.000Z',
    location: undefined,
    helloAssoLink: undefined,
    externalRedirectUrl: undefined,
    customButtonText: undefined,
    sourceEventId: undefined,
    sourceInstanceUrl: undefined,
    ...overrides,
  };
}

export function makeInsertInscriptionInput(
  overrides: Partial<InsertInscription> = {},
): InsertInscription {
  return {
    eventId: '11111111-1111-4111-8111-111111111111',
    name: 'Test Registrant',
    email: 'registrant@example.com',
    company: undefined,
    phone: undefined,
    comments: undefined,
    ...overrides,
  };
}

export function makeInsertVoteInput(overrides: Partial<InsertVote> = {}): InsertVote {
  return {
    ideaId: '11111111-1111-4111-8111-111111111111',
    voterName: 'Test Voter',
    voterEmail: 'voter@example.com',
    ...overrides,
  };
}

export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
function isUpdateMemberInput(value: Partial<UpdateMemberInput>): value is UpdateMemberInput {
  return typeof value === 'object' && value !== null;
}

export function makeUpdateMemberInput(overrides: Partial<UpdateMemberInput> = {}): UpdateMemberInput {
  const payload: Partial<UpdateMemberInput> = { ...overrides };
  if (!isUpdateMemberInput(payload)) {
    throw new Error('Invalid updateMember payload');
  }
  return payload;
}

export type UpdatePatronInput = z.infer<typeof updatePatronSchema>;
export function makeUpdatePatronInput(overrides: Partial<UpdatePatronInput> = {}): UpdatePatronInput {
  const base: UpdatePatronInput = {
    referrerId: null,
  };
  return Object.assign(base, overrides);
}

export function makeInsertTagInput(overrides: Partial<InsertMemberTag> = {}): InsertMemberTag {
  const base: InsertMemberTag = {
    name: 'Tag',
    color: '#3b82f6',
    description: undefined,
  };
  return Object.assign(base, overrides);
}

export function makeUnsubscriptionRow(overrides: Partial<Unsubscription> = {}): Unsubscription {
  return {
    id: 'unsub-1',
    eventId: 'event-1',
    name: 'Test User',
    email: 'user@example.com',
    comments: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

export function makeInsertUnsubscriptionInput(
  overrides: Partial<InsertUnsubscription> = {},
): InsertUnsubscription {
  return {
    eventId: '11111111-1111-4111-8111-111111111111',
    name: 'Test User',
    email: 'user@example.com',
    comments: undefined,
    ...overrides,
  };
}

export function makeLoanItemRow(overrides: Partial<LoanItem> = {}): LoanItem {
  return {
    id: 'loan-1',
    title: 'Sample Loan Item',
    description: null,
    lenderName: 'Test Lender',
    photoUrl: null,
    status: 'pending',
    proposedBy: 'Test Proposer',
    proposedByEmail: 'proposer@example.com',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedBy: null,
    ...overrides,
  };
}

export function makeInsertLoanItemInput(overrides: Partial<InsertLoanItem> = {}): InsertLoanItem {
  return {
    title: 'Sample Loan Item',
    description: undefined,
    lenderName: 'Test Lender',
    photoUrl: undefined,
    proposedBy: 'Test Proposer',
    proposedByEmail: 'proposer@example.com',
    ...overrides,
  };
}

export function makeInsertEmailConfigInput(
  overrides: Partial<InsertEmailConfig> = {},
): InsertEmailConfig {
  return {
    host: 'smtp.example.com',
    port: 587,
    secure: false,
    fromEmail: 'noreply@example.com',
    provider: 'smtp',
    ...overrides,
  };
}

export function makeInsertMemberTaskInput(
  overrides: Partial<InsertMemberTask> = {},
): InsertMemberTask {
  return {
    memberEmail: 'member@example.com',
    title: 'Sample Task',
    description: undefined,
    taskType: 'custom',
    status: 'todo',
    assignedTo: undefined,
    createdBy: 'admin@example.com',
    ...overrides,
  };
}

export function makeInsertMemberRelationInput(
  overrides: Partial<InsertMemberRelation> = {},
): InsertMemberRelation {
  return {
    memberEmail: 'member-a@example.com',
    relatedMemberEmail: 'member-b@example.com',
    relationType: 'team',
    description: undefined,
    createdBy: undefined,
    ...overrides,
  };
}

export function makeInsertMemberActivityInput(
  overrides: Partial<InsertMemberActivity> = {},
): InsertMemberActivity {
  return {
    memberEmail: 'member@example.com',
    activityType: 'event_registered',
    entityType: 'event',
    entityTitle: undefined,
    scoreImpact: 5,
    ...overrides,
  };
}

export function makeInsertMemberSubscriptionInput(
  overrides: Partial<InsertMemberSubscription> = {},
): InsertMemberSubscription {
  return {
    memberEmail: 'member@example.com',
    amountInCents: 10000,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    subscriptionType: 'yearly',
    status: 'active',
    ...overrides,
  };
}

export type TrackingMetricInputPayload = {
  entityType: 'member' | 'patron';
  entityId: string;
  entityEmail: string;
  metricType: 'status_change' | 'engagement' | 'contact' | 'conversion' | 'activity';
  metricValue?: number;
  metricData?: string;
  description?: string;
  recordedBy?: string;
};

export function makeTrackingMetricInput(
  overrides: Partial<TrackingMetricInputPayload> = {},
): TrackingMetricInputPayload {
  return {
    entityType: 'member',
    entityId: 'member-1',
    entityEmail: 'member@example.com',
    metricType: 'engagement',
    ...overrides,
  };
}

export type TrackingAlertInputPayload = {
  entityType: 'member' | 'patron';
  entityId: string;
  entityEmail: string;
  alertType: 'stale' | 'high_potential' | 'needs_followup' | 'conversion_opportunity';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  createdBy?: string;
  expiresAt?: Date;
};

export function makeTrackingAlertInput(
  overrides: Partial<TrackingAlertInputPayload> = {},
): TrackingAlertInputPayload {
  return {
    entityType: 'member',
    entityId: 'member-1',
    entityEmail: 'member@example.com',
    alertType: 'stale',
    title: 'Sample Alert',
    message: 'Sample Message',
    ...overrides,
  };
}

export type ProposeMemberPayload = Partial<InsertMember> & {
  email: string;
  firstName: string;
  lastName: string;
  proposedBy: string;
};

export function makeProposeMemberInput(
  overrides: Partial<ProposeMemberPayload> & Pick<z.infer<typeof proposeMemberSchema>, 'email'> = {
    email: 'proposed@example.com',
  },
): ProposeMemberPayload {
  return {
    firstName: 'First',
    lastName: 'Last',
    proposedBy: 'proposer@example.com',
    ...overrides,
  };
}

export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export function makeUpdateEventInput(overrides: Partial<UpdateEventInput> = {}): UpdateEventInput {
  return {
    ...overrides,
  };
}
