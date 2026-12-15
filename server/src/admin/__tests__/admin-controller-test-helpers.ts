import { vi } from 'bun:test';
import express, { type Request as ExpressRequest } from 'express';
import request from 'supertest';
import { createStubbedStorageService, patchMethod } from '../../../../test/utils/bun-test-compat';
import { PasswordResetService } from '../../auth/password-reset.service';
import { PasswordService } from '../../auth/password.service';
import { EventsService } from '../../events/events.service';
import { FederationService } from '../../federation/federation.service';
import { IdeasService } from '../../ideas/ideas.service';
import { AdminController } from '../admin.controller';
import { AdminService } from '../admin.service';

export type AdminMockFn = ReturnType<typeof vi.fn>;

export type AdminControllerServiceMocks = {
  getAllAdministrators: AdminMockFn;
  getPendingAdministrators: AdminMockFn;
  createAdministrator: AdminMockFn;
  updateAdministratorRole: AdminMockFn;
  updateAdministratorStatus: AdminMockFn;
  updateAdministratorInfo: AdminMockFn;
  deleteAdministrator: AdminMockFn;
  approveAdministrator: AdminMockFn;
  rejectAdministrator: AdminMockFn;
  getAdminStats: AdminMockFn;
  getAllIdeas: AdminMockFn;
  getAllEvents: AdminMockFn;
  updateEventStatus: AdminMockFn;
  getDevelopmentRequests: AdminMockFn;
  updateDevelopmentRequestStatus: AdminMockFn;
  getErrorLogs: AdminMockFn;
  getVotesByIdea: AdminMockFn;
  getEventInscriptions: AdminMockFn;
  createInscription: AdminMockFn;
  deleteInscription: AdminMockFn;
  bulkCreateInscriptions: AdminMockFn;
  createVote: AdminMockFn;
  deleteVote: AdminMockFn;
  createDevelopmentRequest: AdminMockFn;
  updateDevelopmentRequest: AdminMockFn;
  syncDevelopmentRequestWithGitHub: AdminMockFn;
  deleteDevelopmentRequest: AdminMockFn;
  getDatabaseHealth: AdminMockFn;
  getPoolStats: AdminMockFn;
  getEventUnsubscriptions: AdminMockFn;
  deleteUnsubscription: AdminMockFn;
  updateUnsubscription: AdminMockFn;
  testEmailConfiguration: AdminMockFn;
  testEmailSimple: AdminMockFn;
  getFeatureConfig: AdminMockFn;
  updateFeatureConfig: AdminMockFn;
  getEmailConfig: AdminMockFn;
  updateEmailConfig: AdminMockFn;
};

export function createAdminControllerHarness(): {
  controller: AdminController;
  mocks: AdminControllerServiceMocks;
} {
  const storageService = createStubbedStorageService({});
  const ideasService = new IdeasService(storageService);
  const eventsService = new EventsService(storageService, new FederationService());
  const passwordResetService = new PasswordResetService(storageService, new PasswordService());
  const adminService = new AdminService(
    storageService,
    ideasService,
    eventsService,
    passwordResetService,
  );

  const mocks: AdminControllerServiceMocks = {
    getAllAdministrators: vi.fn(),
    getPendingAdministrators: vi.fn(),
    createAdministrator: vi.fn(),
    updateAdministratorRole: vi.fn(),
    updateAdministratorStatus: vi.fn(),
    updateAdministratorInfo: vi.fn(),
    deleteAdministrator: vi.fn(),
    approveAdministrator: vi.fn(),
    rejectAdministrator: vi.fn(),
    getAdminStats: vi.fn(),
    getAllIdeas: vi.fn(),
    getAllEvents: vi.fn(),
    updateEventStatus: vi.fn(),
    getDevelopmentRequests: vi.fn(),
    updateDevelopmentRequestStatus: vi.fn(),
    getErrorLogs: vi.fn(),
    getVotesByIdea: vi.fn(),
    getEventInscriptions: vi.fn(),
    createInscription: vi.fn(),
    deleteInscription: vi.fn(),
    bulkCreateInscriptions: vi.fn(),
    createVote: vi.fn(),
    deleteVote: vi.fn(),
    createDevelopmentRequest: vi.fn(),
    updateDevelopmentRequest: vi.fn(),
    syncDevelopmentRequestWithGitHub: vi.fn(),
    deleteDevelopmentRequest: vi.fn(),
    getDatabaseHealth: vi.fn(),
    getPoolStats: vi.fn(),
    getEventUnsubscriptions: vi.fn(),
    deleteUnsubscription: vi.fn(),
    updateUnsubscription: vi.fn(),
    testEmailConfiguration: vi.fn(),
    testEmailSimple: vi.fn(),
    getFeatureConfig: vi.fn(),
    updateFeatureConfig: vi.fn(),
    getEmailConfig: vi.fn(),
    updateEmailConfig: vi.fn(),
  };

  for (const [key, fn] of Object.entries(mocks)) {
    patchMethod(adminService, key, fn);
  }

  return {
    controller: new AdminController(adminService),
    mocks,
  };
}

export async function createMockExpressRequest(overrides?: {
  user?: { email: string };
  rawBody?: unknown;
}): Promise<ExpressRequest> {
  let capturedReq: ExpressRequest | null = null;
  const app = express();
  app.post('/probe', (req, res) => {
    capturedReq = req;
    res.status(200).end();
  });
  await request(app).post('/probe').send({});
  if (!capturedReq) {
    throw new Error('Failed to capture Express request');
  }
  if (overrides?.user !== undefined) {
    Reflect.set(capturedReq, 'user', overrides.user);
  }
  if (overrides?.rawBody !== undefined) {
    Reflect.set(capturedReq, 'rawBody', overrides.rawBody);
  }
  return capturedReq;
}

export async function invokeControllerMethod(
  controller: object,
  methodName: string,
  ...args: unknown[]
): Promise<unknown> {
  const method: unknown = Reflect.get(controller, methodName);
  if (typeof method !== 'function') {
    throw new Error(`Controller method not found: ${methodName}`);
  }
  const result: unknown = Reflect.apply(method, controller, args);
  return await result;
}
