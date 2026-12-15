import { afterEach, beforeEach, describe, expect, it, spyOn, vi } from 'bun:test';
import { BadRequestException } from '@nestjs/common';
import { frontendErrorSchema } from '@shared/schema';
import {
  expectRejection,
  restorePatchedMethods,
} from '../../../../test/utils/bun-test-compat';
import { type AdminController, LogsController } from '../admin.controller';
import {
  type AdminControllerServiceMocks,
  createAdminControllerHarness,
  createMockExpressRequest,
  invokeControllerMethod,
} from './admin-controller-test-helpers';

describe('AdminController - Coverage Additions (Part 2)', () => {
  let controller: AdminController;
  let mocks: AdminControllerServiceMocks;

  beforeEach(() => {
    const harness = createAdminControllerHarness();
    controller = harness.controller;
    mocks = harness.mocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  it('should parse idea query params with defaults and explicit values', async () => {
    mocks.getAllIdeas
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: true });

    await controller.getAllIdeas(undefined, undefined, undefined, undefined);
    await controller.getAllIdeas('2', '10', 'pending', 'true');

    expect(mocks.getAllIdeas).toHaveBeenNthCalledWith(
      1,
      1,
      20,
      undefined,
      undefined,
    );
    expect(mocks.getAllIdeas).toHaveBeenNthCalledWith(
      2,
      2,
      10,
      'pending',
      'true',
    );
  });

  it('should passthrough votes listing for nested and alias routes', async () => {
    const nestedVotes = { success: true, data: [{ id: 'vote-1' }] };
    const aliasVotes = { success: true, data: [{ id: 'vote-2' }] };

    mocks.getVotesByIdea
      .mockResolvedValueOnce(nestedVotes)
      .mockResolvedValueOnce(aliasVotes);

    const nestedResult: unknown = await controller.getIdeaVotes('idea-1');
    const aliasResult: unknown = await controller.getVotesByIdeaAlias('idea-2');

    expect(mocks.getVotesByIdea).toHaveBeenNthCalledWith(1, 'idea-1');
    expect(mocks.getVotesByIdea).toHaveBeenNthCalledWith(2, 'idea-2');
    expect(nestedResult).toEqual(nestedVotes);
    expect(aliasResult).toEqual(aliasVotes);
  });

  it('should passthrough event inscriptions for both admin endpoints', async () => {
    const firstResponse = { success: true, data: [{ id: 'ins-1' }] };
    const secondResponse = { success: true, data: [{ id: 'ins-2' }] };

    mocks.getEventInscriptions
      .mockResolvedValueOnce(firstResponse)
      .mockResolvedValueOnce(secondResponse);

    const eventInscriptions: unknown = await controller.getEventInscriptions('event-1');
    const byEvent: unknown = await controller.getInscriptionsByEvent('event-2');

    expect(mocks.getEventInscriptions).toHaveBeenNthCalledWith(1, 'event-1');
    expect(mocks.getEventInscriptions).toHaveBeenNthCalledWith(2, 'event-2');
    expect(eventInscriptions).toEqual(firstResponse);
    expect(byEvent).toEqual(secondResponse);
  });

  it('should passthrough inscription creation, deletion and bulk creation endpoints', async () => {
    const createdInscription = { success: true, data: { id: 'ins-1' } };
    const deletedInscription = { success: true };
    const bulkResult = { success: true, created: 2, errors: 0 };

    mocks.createInscription.mockResolvedValue(createdInscription);
    mocks.deleteInscription.mockResolvedValue(deletedInscription);
    mocks.bulkCreateInscriptions.mockResolvedValue(bulkResult);

    const createPayload = {
      eventId: 'event-1',
      name: 'Alice',
      email: 'alice@example.com',
      comments: 'Présente',
    };
    const bulkPayload = {
      eventId: 'event-1',
      inscriptions: [
        { name: 'Alice', email: 'alice@example.com' },
        { name: 'Bob', email: 'bob@example.com' },
      ],
    };

    const created: unknown = await invokeControllerMethod(
      controller,
      'createInscription',
      createPayload,
    );
    const deleted: unknown = await controller.deleteInscription('ins-1');
    const bulkCreated: unknown = await controller.bulkCreateInscriptions(bulkPayload);

    expect(mocks.createInscription).toHaveBeenCalledWith(createPayload);
    expect(mocks.deleteInscription).toHaveBeenCalledWith('ins-1');
    expect(mocks.bulkCreateInscriptions).toHaveBeenCalledWith(
      'event-1',
      bulkPayload.inscriptions,
    );
    expect(created).toEqual(createdInscription);
    expect(deleted).toEqual(deletedInscription);
    expect(bulkCreated).toEqual(bulkResult);
  });

  it('should passthrough createVote payload and response', async () => {
    const payload = {
      ideaId: 'idea-1',
      voterName: 'Alice',
      voterEmail: 'alice@example.com',
    };
    const serviceResponse = { success: true, data: { id: 'vote-1' } };
    mocks.createVote.mockResolvedValue(serviceResponse);

    const result: unknown = await controller.createVote(payload);

    expect(mocks.createVote).toHaveBeenCalledWith(payload);
    expect(result).toEqual(serviceResponse);
  });

  it('should propagate createVote service errors', async () => {
    mocks.createVote.mockRejectedValue(
      new BadRequestException('Vote already exists'),
    );

    await expectRejection(
      controller.createVote({
        ideaId: 'idea-1',
        voterName: 'Alice',
        voterEmail: 'alice@example.com',
      }),
      BadRequestException,
    );
  });

  it('should passthrough deleteVote id and response', async () => {
    const serviceResponse = { success: true, message: 'Vote deleted' };
    mocks.deleteVote.mockResolvedValue(serviceResponse);

    const result: unknown = await controller.deleteVote('vote-1');

    expect(mocks.deleteVote).toHaveBeenCalledWith('vote-1');
    expect(result).toEqual(serviceResponse);
  });

  it('should propagate deleteVote service errors', async () => {
    mocks.deleteVote.mockRejectedValue(
      new BadRequestException('Vote not found'),
    );

    await expectRejection(controller.deleteVote('vote-missing'), BadRequestException);
  });

  it('should passthrough dashboard endpoints to their service methods', async () => {
    const stats = { users: 10, ideas: 4 };
    const dbHealth = { status: 'ok' };
    const poolStats = { total: 5, idle: 3 };

    mocks.getAdminStats.mockResolvedValue(stats);
    mocks.getDatabaseHealth.mockResolvedValue(dbHealth);
    mocks.getPoolStats.mockResolvedValue(poolStats);

    const statsResult: unknown = await controller.getAdminStats();
    const healthResult: unknown = await controller.getDatabaseHealth();
    const poolResult: unknown = await controller.getPoolStats();

    expect(mocks.getAdminStats).toHaveBeenCalledTimes(1);
    expect(mocks.getDatabaseHealth).toHaveBeenCalledTimes(1);
    expect(mocks.getPoolStats).toHaveBeenCalledTimes(1);
    expect(statsResult).toEqual(stats);
    expect(healthResult).toEqual(dbHealth);
    expect(poolResult).toEqual(poolStats);
  });

  it('should passthrough updateUnsubscription payload and response', async () => {
    const payload = {
      name: 'Updated Name',
      email: 'updated@example.com',
      comments: 'Updated comment',
    };
    const response = { success: true, data: { id: 'unsub-1' } };
    mocks.updateUnsubscription.mockResolvedValue(response);

    const result: unknown = await controller.updateUnsubscription('unsub-1', payload);

    expect(mocks.updateUnsubscription).toHaveBeenCalledWith('unsub-1', payload);
    expect(result).toEqual(response);
  });

  it('should passthrough getEventUnsubscriptions to service', async () => {
    const serviceResponse = { success: true, data: [{ id: 'unsub-1' }] };
    mocks.getEventUnsubscriptions.mockResolvedValue(serviceResponse);

    const result: unknown = await controller.getEventUnsubscriptions('event-3');

    expect(mocks.getEventUnsubscriptions).toHaveBeenCalledWith('event-3');
    expect(result).toEqual(serviceResponse);
  });

  it('should propagate deleteUnsubscription service errors', async () => {
    mocks.deleteUnsubscription.mockRejectedValue(
      new BadRequestException('Unsubscription not found'),
    );

    await expectRejection(
      controller.deleteUnsubscription('unsub-missing'),
      BadRequestException,
    );
  });

  it('should normalize development request filters before service call', async () => {
    const list = [{ id: 'dr-1' }];
    mocks.getDevelopmentRequests
      .mockResolvedValueOnce(list)
      .mockResolvedValueOnce(list);

    const invalidResult: unknown = await controller.getDevelopmentRequests('x', 'y');
    const validResult: unknown = await controller.getDevelopmentRequests('bug', 'open');

    expect(mocks.getDevelopmentRequests).toHaveBeenNthCalledWith(1, {
      type: undefined,
      status: undefined,
    });
    expect(mocks.getDevelopmentRequests).toHaveBeenNthCalledWith(2, {
      type: 'bug',
      status: 'open',
    });
    expect(invalidResult).toEqual({ success: true, data: list });
    expect(validResult).toEqual({ success: true, data: list });
  });

  it('should parse error logs limit with fallback to 100', async () => {
    mocks.getErrorLogs
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: true });

    await controller.getErrorLogs(undefined);
    await controller.getErrorLogs('25');

    expect(mocks.getErrorLogs).toHaveBeenNthCalledWith(1, 100);
    expect(mocks.getErrorLogs).toHaveBeenNthCalledWith(2, 25);
  });

  it('should parse event query params with defaults and explicit values', async () => {
    mocks.getAllEvents
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: true });

    await controller.getAllEvents(undefined, undefined);
    await controller.getAllEvents('3', '15');

    expect(mocks.getAllEvents).toHaveBeenNthCalledWith(1, 1, 20);
    expect(mocks.getAllEvents).toHaveBeenNthCalledWith(2, 3, 15);
  });

  it('should forward NaN values when idea pagination params are invalid strings', async () => {
    mocks.getAllIdeas.mockResolvedValue({ success: true });

    await controller.getAllIdeas('abc', 'xyz', undefined, undefined);

    expect(mocks.getAllIdeas).toHaveBeenCalledWith(
      Number.NaN,
      Number.NaN,
      undefined,
      undefined,
    );
  });

  it('should forward NaN values when event pagination params are invalid strings', async () => {
    mocks.getAllEvents.mockResolvedValue({ success: true });

    await controller.getAllEvents('abc', 'xyz');

    expect(mocks.getAllEvents).toHaveBeenCalledWith(Number.NaN, Number.NaN);
  });

  it('should forward NaN to error logs service when limit query is invalid', async () => {
    mocks.getErrorLogs.mockResolvedValue({ success: true });

    await controller.getErrorLogs('invalid-limit');

    expect(mocks.getErrorLogs).toHaveBeenCalledWith(Number.NaN);
  });

  it('should return undefined for updateEventStatus endpoint while forwarding service call', async () => {
    mocks.updateEventStatus.mockResolvedValue(undefined);

    const result: unknown = await controller.updateEventStatus('event-1', {
      status: 'published',
    });

    expect(mocks.updateEventStatus).toHaveBeenCalledWith('event-1', 'published');
    expect(result).toBeUndefined();
  });

  it('should use explicit body over rawBody fallback for createDevelopmentRequest', async () => {
    const created = { id: 'dr-10' };
    mocks.createDevelopmentRequest.mockResolvedValue(created);

    const body = {
      title: 'Créer export',
      description: 'Ajout export CSV',
      type: 'feature' as const,
      priority: 'high' as const,
    };
    const req = await createMockExpressRequest({
      rawBody: Buffer.from(
        JSON.stringify({
          title: 'Doit être ignoré',
          description: 'raw',
          type: 'bug',
          priority: 'low',
        }),
        'utf8',
      ),
    });
    const user = { email: 'admin@example.com', firstName: 'Admin' };

    const result: unknown = await controller.createDevelopmentRequest(body, req, user);

    expect(mocks.createDevelopmentRequest).toHaveBeenCalledWith(body, user);
    expect(result).toEqual({ success: true, data: created });
  });

  it('should keep original body when rawBody cannot be parsed in updateDevelopmentRequest', async () => {
    const updated = { id: 'dr-11' };
    mocks.updateDevelopmentRequest.mockResolvedValue(updated);

    const body = {
      title: 'Mise à jour',
      description: 'Texte',
      type: 'feature' as const,
      priority: 'medium' as const,
    };
    const req = await createMockExpressRequest({
      rawBody: '{invalid-json',
    });

    const result: unknown = await invokeControllerMethod(
      controller,
      'updateDevelopmentRequest',
      'dr-11',
      body,
      req,
    );

    expect(mocks.updateDevelopmentRequest).toHaveBeenCalledWith('dr-11', body);
    expect(result).toEqual({ success: true, data: updated });
  });

  it('should use request rawBody when status body is empty', async () => {
    const serviceResult = { id: 'dr-2', status: 'done' };
    mocks.updateDevelopmentRequestStatus.mockResolvedValue(serviceResult);

    const req = await createMockExpressRequest({
      rawBody: Buffer.from(JSON.stringify({ status: 'done' }), 'utf8'),
    });
    const user = { email: 'admin@example.com' };

    const result: unknown = await invokeControllerMethod(
      controller,
      'updateDevelopmentRequestStatus',
      'dr-2',
      {},
      req,
      user,
    );

    expect(mocks.updateDevelopmentRequestStatus).toHaveBeenCalledWith(
      'dr-2',
      { status: 'done' },
      user,
    );
    expect(result).toEqual({ success: true, data: serviceResult });
  });

  it('should use rawBody fallback when createDevelopmentRequest body is empty', async () => {
    const created = { id: 'dr-raw-1' };
    mocks.createDevelopmentRequest.mockResolvedValue(created);

    const req = await createMockExpressRequest({
      rawBody: Buffer.from(
        JSON.stringify({
          title: 'Issue from raw body',
          description: 'Body was not parsed by express',
          type: 'bug',
          priority: 'high',
        }),
        'utf8',
      ),
    });
    const user = { email: 'admin@example.com', firstName: 'Admin' };

    const result: unknown = await invokeControllerMethod(
      controller,
      'createDevelopmentRequest',
      {},
      req,
      user,
    );

    expect(mocks.createDevelopmentRequest).toHaveBeenCalledWith(
      {
        title: 'Issue from raw body',
        description: 'Body was not parsed by express',
        type: 'bug',
        priority: 'high',
      },
      user,
    );
    expect(result).toEqual({ success: true, data: created });
  });

  it('should propagate service failures for development request sync', async () => {
    mocks.syncDevelopmentRequestWithGitHub.mockRejectedValue(
      new BadRequestException('GitHub sync failed'),
    );

    await expectRejection(
      controller.syncDevelopmentRequestWithGitHub('dr-fail-1'),
      BadRequestException,
    );
  });

  it('should return wrapped payload when development request sync succeeds', async () => {
    const synced = { id: 'dr-sync-1', status: 'in_progress' };
    mocks.syncDevelopmentRequestWithGitHub.mockResolvedValue(synced);

    const result: unknown = await controller.syncDevelopmentRequestWithGitHub('dr-sync-1');

    expect(mocks.syncDevelopmentRequestWithGitHub).toHaveBeenCalledWith('dr-sync-1');
    expect(result).toEqual({ success: true, data: synced });
  });

  it('should propagate service failures for development request deletion', async () => {
    mocks.deleteDevelopmentRequest.mockRejectedValue(
      new BadRequestException('Delete failed'),
    );

    await expectRejection(
      controller.deleteDevelopmentRequest('dr-fail-2'),
      BadRequestException,
    );
  });

  it('should return success for development request deletion when service completes', async () => {
    mocks.deleteDevelopmentRequest.mockResolvedValue(undefined);

    const result = await controller.deleteDevelopmentRequest('dr-ok-1');

    expect(mocks.deleteDevelopmentRequest).toHaveBeenCalledWith('dr-ok-1');
    expect(result).toEqual({ success: true });
  });

  it('should passthrough email test endpoints to service methods', async () => {
    const fullResponse = { success: true, tested: 'full' };
    const simpleResponse = { success: true, tested: 'simple' };

    mocks.testEmailConfiguration.mockResolvedValue(fullResponse);
    mocks.testEmailSimple.mockResolvedValue(simpleResponse);

    const fullResult: unknown = await controller.testEmailConfiguration();
    const simpleResult: unknown = await controller.testEmailSimple();

    expect(mocks.testEmailConfiguration).toHaveBeenCalledTimes(1);
    expect(mocks.testEmailSimple).toHaveBeenCalledTimes(1);
    expect(fullResult).toEqual(fullResponse);
    expect(simpleResult).toEqual(simpleResponse);
  });

  it('should passthrough feature and email config retrieval endpoints', async () => {
    const featureConfig = [{ key: 'notifications', enabled: true }];
    const emailConfig = { smtpHost: 'smtp.example.com', fromEmail: 'admin@example.com' };

    mocks.getFeatureConfig.mockResolvedValue(featureConfig);
    mocks.getEmailConfig.mockResolvedValue(emailConfig);

    const featureResult: unknown = await controller.getFeatureConfig();
    const emailResult: unknown = await controller.getEmailConfig();

    expect(mocks.getFeatureConfig).toHaveBeenCalledTimes(1);
    expect(mocks.getEmailConfig).toHaveBeenCalledTimes(1);
    expect(featureResult).toEqual(featureConfig);
    expect(emailResult).toEqual(emailConfig);
  });

  it('should propagate service failures for feature and email config updates', async () => {
    mocks.updateFeatureConfig.mockRejectedValueOnce(
      new BadRequestException('Feature update failed'),
    );
    mocks.updateEmailConfig.mockRejectedValueOnce(
      new BadRequestException('Email config update failed'),
    );

    await expectRejection(
      controller.updateFeatureConfig(
        'notifications',
        { enabled: true },
        { email: 'admin@example.com' },
      ),
      BadRequestException,
    );

    await expectRejection(
      invokeControllerMethod(
        controller,
        'updateEmailConfig',
        { smtpHost: 'smtp.example.com' },
        { email: 'admin@example.com' },
      ),
      BadRequestException,
    );
  });

  it('should return password reset guidance endpoint message', async () => {
    const result = await controller.updateAdministratorPassword();

    expect(result).toEqual({
      message:
        "Utilisez l'endpoint /api/auth/forgot-password pour réinitialiser le mot de passe.",
    });
  });
});

describe('LogsController', () => {
  let logsController: LogsController;

  beforeEach(() => {
    logsController = new LogsController();
  });

  it('should throw BadRequestException for invalid frontend error payload', async () => {
    const req = await createMockExpressRequest({ user: { email: 'admin@example.com' } });

    await expectRejection(logsController.logFrontendError({}, req), BadRequestException);
  });

  it('should return success for valid frontend error payload', async () => {
    const body = {
      message: 'TypeError: x is undefined',
      stack: 'stack',
      url: 'https://komuno.example/admin',
      userAgent: 'Mozilla/5.0',
      timestamp: new Date().toISOString(),
    };
    const req = await createMockExpressRequest({ user: { email: 'admin@example.com' } });

    const result = await logsController.logFrontendError(body, req);

    expect(result).toEqual({ success: true });
  });

  it('should fallback to N/A and anonymous when optional fields are missing', async () => {
    const body = {
      message: 'ReferenceError: y is not defined',
      url: 'https://komuno.example/admin',
      userAgent: 'Mozilla/5.0',
      timestamp: new Date().toISOString(),
    };
    const req = await createMockExpressRequest();

    const result = await logsController.logFrontendError(body, req);

    expect(result).toEqual({ success: true });
  });

  it('should rethrow non-zod parsing errors', async () => {
    const parseSpy = spyOn(frontendErrorSchema, 'parse').mockImplementation(() => {
      throw new Error('Unexpected parser failure');
    });
    const req = await createMockExpressRequest();

    await expectRejection(
      logsController.logFrontendError({ message: 'x' }, req),
      'Unexpected parser failure',
    );

    parseSpy.mockRestore();
  });
});
