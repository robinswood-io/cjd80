import { vi } from 'bun:test';
import nodeFs from 'node:fs';
import * as schema from '../../../../shared/schema';
import {
  createIsolatedRequire,
  createStubbedStorageService,
  loadIsolatedModule,
} from '../../../../test/utils/bun-test-compat';
import { PasswordService } from '../../auth/password.service';
import { PasswordResetService } from '../../auth/password-reset.service';
import { EventsService } from '../../events/events.service';
import { FederationService } from '../../federation/federation.service';
import { IdeasService } from '../../ideas/ideas.service';
import type { StorageService } from '../../common/storage/storage.service';
import type { AdminService as AdminServiceType } from '../admin.service';

export type AdminServiceMockFn = ReturnType<typeof vi.fn>;

export type AdminStorageMocks = {
  getAllIdeas: AdminServiceMockFn;
  updateIdea: AdminServiceMockFn;
  toggleIdeaFeatured: AdminServiceMockFn;
  transformIdeaToEvent: AdminServiceMockFn;
  getAllEvents: AdminServiceMockFn;
  updateEvent: AdminServiceMockFn;
  updateEventStatus: AdminServiceMockFn;
  getEventInscriptions: AdminServiceMockFn;
  createInscription: AdminServiceMockFn;
  deleteInscription: AdminServiceMockFn;
  getVotesByIdea: AdminServiceMockFn;
  deleteVote: AdminServiceMockFn;
  getAllAdmins: AdminServiceMockFn;
  getPendingAdmins: AdminServiceMockFn;
  createUser: AdminServiceMockFn;
  updateAdminRole: AdminServiceMockFn;
  updateAdminStatus: AdminServiceMockFn;
  updateAdminInfo: AdminServiceMockFn;
  deleteAdmin: AdminServiceMockFn;
  approveAdmin: AdminServiceMockFn;
  getAdminStats: AdminServiceMockFn;
  getEventUnsubscriptions: AdminServiceMockFn;
  deleteUnsubscription: AdminServiceMockFn;
  updateUnsubscription: AdminServiceMockFn;
  getDevelopmentRequests: AdminServiceMockFn;
  createDevelopmentRequest: AdminServiceMockFn;
  updateDevelopmentRequest: AdminServiceMockFn;
  updateDevelopmentRequestStatus: AdminServiceMockFn;
  deleteDevelopmentRequest: AdminServiceMockFn;
  getFeatureConfig: AdminServiceMockFn;
  updateFeatureConfig: AdminServiceMockFn;
  getEmailConfig: AdminServiceMockFn;
  updateEmailConfig: AdminServiceMockFn;
};

export type AdminIdeasMocks = {
  updateIdeaStatus: AdminServiceMockFn;
  getVotesByIdea: AdminServiceMockFn;
  createVote: AdminServiceMockFn;
};

export interface AdminPasswordResetMocks {
  requestPasswordReset: AdminServiceMockFn;
}

export interface AdminEmailServiceMock {
  reloadConfig: AdminServiceMockFn;
  sendEmail: AdminServiceMockFn;
}

export interface AdminEmailNotificationMock {
  testEmailConfiguration: AdminServiceMockFn;
}

export interface AdminGitHubMocks {
  createGitHubIssue: AdminServiceMockFn;
  syncGitHubIssueStatus: AdminServiceMockFn;
  closeGitHubIssue: AdminServiceMockFn;
  updateGitHubIssueStatus: AdminServiceMockFn;
  updateGitHubIssueDetails: AdminServiceMockFn;
  addGitHubComment: AdminServiceMockFn;
}

export interface AdminLoggerMock {
  info: AdminServiceMockFn;
  warn: AdminServiceMockFn;
  error: AdminServiceMockFn;
  debug: AdminServiceMockFn;
}

export interface AdminServiceHarness {
  adminService: AdminServiceType;
  storageService: StorageService;
  ideasService: IdeasService;
  eventsService: EventsService;
  passwordResetService: PasswordResetService;
  storageMocks: AdminStorageMocks;
  ideasMocks: AdminIdeasMocks;
  passwordResetMocks: AdminPasswordResetMocks;
  emailServiceMock: AdminEmailServiceMock;
  emailNotificationMock: AdminEmailNotificationMock;
  checkDatabaseHealthMock: AdminServiceMockFn;
  fsReadFileMock: AdminServiceMockFn;
  githubMocks: AdminGitHubMocks;
  loggerMock: AdminLoggerMock;
}

const cjsRequire = createIsolatedRequire(import.meta.url);

export function createAdminServiceHarness(): AdminServiceHarness {
  cjsRequire.resetModules();

  const checkDatabaseHealthMock = vi.fn();
  const fsReadFileMock = vi.fn();
  const emailServiceMock: AdminEmailServiceMock = {
    reloadConfig: vi.fn().mockResolvedValue(undefined),
    sendEmail: vi.fn(),
  };
  const emailNotificationMock: AdminEmailNotificationMock = {
    testEmailConfiguration: vi.fn(),
  };
  const githubMocks: AdminGitHubMocks = {
    createGitHubIssue: vi.fn().mockResolvedValue(null),
    syncGitHubIssueStatus: vi.fn().mockResolvedValue(null),
    closeGitHubIssue: vi.fn().mockResolvedValue(false),
    updateGitHubIssueStatus: vi.fn().mockResolvedValue(null),
    updateGitHubIssueDetails: vi.fn().mockResolvedValue(null),
    addGitHubComment: vi.fn().mockResolvedValue(false),
  };
  const loggerMock: AdminLoggerMock = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  };

  cjsRequire.mockModule('../../../../shared/schema', () => schema);
  cjsRequire.mockModule('../../../utils/db-health', () => ({
    checkDatabaseHealth: checkDatabaseHealthMock,
  }));
  cjsRequire.mockModule('../../../utils/github-integration', () => githubMocks);
  cjsRequire.mockModule('../../../email-service', () => ({
    emailService: emailServiceMock,
  }));
  cjsRequire.mockModule('../../../email-notification-service', () => ({
    emailNotificationService: emailNotificationMock,
  }));
  cjsRequire.mockModule('../../../db', () => ({
    db: {},
    getPoolStats: () => ({ totalCount: 0, idleCount: 0, waitingCount: 0 }),
  }));
  cjsRequire.mockModule('../../../lib/logger', () => ({
    logger: loggerMock,
  }));
  cjsRequire.mockModule('fs', () => ({
    ...nodeFs,
    promises: {
      ...nodeFs.promises,
      readFile: fsReadFileMock,
    },
  }));

  const { AdminService } = loadIsolatedModule<{
    AdminService: typeof AdminServiceType;
  }>(cjsRequire, '../admin.service', ['AdminService']);

  const storageService = createStubbedStorageService({});
  const storageMocks: AdminStorageMocks = {
    getAllIdeas: vi.fn(),
    updateIdea: vi.fn(),
    toggleIdeaFeatured: vi.fn(),
    transformIdeaToEvent: vi.fn(),
    getAllEvents: vi.fn(),
    updateEvent: vi.fn(),
    updateEventStatus: vi.fn(),
    getEventInscriptions: vi.fn(),
    createInscription: vi.fn(),
    deleteInscription: vi.fn(),
    getVotesByIdea: vi.fn(),
    deleteVote: vi.fn(),
    getAllAdmins: vi.fn(),
    getPendingAdmins: vi.fn(),
    createUser: vi.fn(),
    updateAdminRole: vi.fn(),
    updateAdminStatus: vi.fn(),
    updateAdminInfo: vi.fn(),
    deleteAdmin: vi.fn(),
    approveAdmin: vi.fn().mockImplementation(async (email: string, role: string) => ({
      success: true,
      data: {
        email,
        firstName: 'New',
        lastName: 'Admin',
        password: null,
        role,
        status: 'active',
        isActive: true,
        addedBy: 'creator@example.com',
        notificationEmail: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    })),
    getAdminStats: vi.fn(),
    getEventUnsubscriptions: vi.fn(),
    deleteUnsubscription: vi.fn(),
    updateUnsubscription: vi.fn(),
    getDevelopmentRequests: vi.fn(),
    createDevelopmentRequest: vi.fn(),
    updateDevelopmentRequest: vi.fn(),
    updateDevelopmentRequestStatus: vi.fn(),
    deleteDevelopmentRequest: vi.fn(),
    getFeatureConfig: vi.fn(),
    updateFeatureConfig: vi.fn(),
    getEmailConfig: vi.fn(),
    updateEmailConfig: vi.fn(),
  };

  for (const [key, fn] of Object.entries(storageMocks)) {
    Reflect.set(storageService.instance, key, fn);
  }

  const ideasService = new IdeasService(storageService);
  const ideasMocks: AdminIdeasMocks = {
    updateIdeaStatus: vi.fn(),
    getVotesByIdea: vi.fn(),
    createVote: vi.fn(),
  };
  for (const [key, fn] of Object.entries(ideasMocks)) {
    Reflect.set(ideasService, key, fn);
  }

  const eventsService = new EventsService(storageService, new FederationService());
  const passwordResetService = new PasswordResetService(storageService, new PasswordService());
  const passwordResetMocks: AdminPasswordResetMocks = {
    requestPasswordReset: vi.fn().mockResolvedValue({
      accountExists: true,
      emailSent: true,
    }),
  };
  Reflect.set(passwordResetService, 'requestPasswordReset', passwordResetMocks.requestPasswordReset);

  return {
    adminService: new AdminService(storageService, ideasService, eventsService, passwordResetService),
    storageService,
    ideasService,
    eventsService,
    passwordResetService,
    storageMocks,
    ideasMocks,
    passwordResetMocks,
    emailServiceMock,
    emailNotificationMock,
    checkDatabaseHealthMock,
    fsReadFileMock,
    githubMocks,
    loggerMock,
  };
}

export function resetGitHubMocks(githubMocks: AdminGitHubMocks): void {
  githubMocks.createGitHubIssue = vi.fn().mockResolvedValue(null);
  githubMocks.syncGitHubIssueStatus = vi.fn().mockResolvedValue(null);
  githubMocks.closeGitHubIssue = vi.fn().mockResolvedValue(false);
  githubMocks.updateGitHubIssueStatus = vi.fn().mockResolvedValue(null);
  githubMocks.updateGitHubIssueDetails = vi.fn().mockResolvedValue(null);
  githubMocks.addGitHubComment = vi.fn().mockResolvedValue(false);
}

export function asUnknown(value: unknown): unknown {
  return value;
}

export async function invokeAdminServiceMethod(
  service: AdminServiceType,
  methodName: keyof AdminServiceType,
  ...args: unknown[]
): Promise<unknown> {
  const fn: unknown = Reflect.get(service, methodName);
  if (typeof fn !== 'function') {
    throw new Error(`AdminService method not found: ${methodName}`);
  }
  const result: unknown = Reflect.apply(fn, service, args);
  return await result;
}
