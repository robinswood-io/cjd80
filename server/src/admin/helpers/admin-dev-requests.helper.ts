import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  type DevelopmentRequest,
  insertDevelopmentRequestSchema,
  updateDevelopmentRequestSchema,
  updateDevelopmentRequestStatusSchema,
} from '../../../../shared/schema';
import { logger } from '../../../lib/logger';
import {
  type DevRequestStatus,
  buildGitHubLabels,
  statusFromGitHub,
  toApiStatus,
  toStorageStatus,
} from '../../../utils/development-request-status';
import { type AdminDeps, handleAdminZodError, storageErr } from './admin-shared';

export async function getDevelopmentRequestsImpl(
  deps: AdminDeps,
  filters?: { type?: 'bug' | 'feature' | undefined; status?: DevRequestStatus | 'open' | 'closed' | undefined },
) {
  const result = await deps.storageService.instance.getDevelopmentRequests({
    ...(filters?.type !== undefined ? { type: filters.type } : {}),
    ...(filters?.status !== undefined ? { status: toStorageStatus(filters.status) } : {}),
  });
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return result.data.map((request) => ({
    ...request,
    status: toApiStatus(request.status),
  }));
}

export async function createDevelopmentRequestImpl(
  deps: AdminDeps,
  data: unknown,
  user: { email: string; firstName?: string | undefined; lastName?: string | undefined },
) {
  try {
    const baseData = insertDevelopmentRequestSchema.omit({ requestedBy: true, requestedByName: true }).parse(data);
    const validatedData = insertDevelopmentRequestSchema.parse({
      ...baseData,
      requestedBy: user.email,
      requestedByName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
    });
    const result = await deps.storageService.instance.createDevelopmentRequest(validatedData);
    if (!result.success) throw new BadRequestException(storageErr(result).message);

    const { createGitHubIssue } = await import('../../../utils/github-integration');
    void (async () => {
      try {
        const githubIssue = await createGitHubIssue(validatedData);
        if (githubIssue) {
          await deps.storageService.instance.updateDevelopmentRequest(result.data.id, {
            githubIssueNumber: githubIssue.number,
            ...(githubIssue.html_url !== undefined ? { githubIssueUrl: githubIssue.html_url } : {}),
          });
          logger.info('GitHub issue created and linked', {
            requestId: result.data.id,
            issueNumber: githubIssue.number,
            issueUrl: githubIssue.html_url,
          });
        }
      } catch (error) {
        logger.error('GitHub issue creation failed', { requestId: result.data.id, error });
      }
    })();

    return {
      ...result.data,
      status: toApiStatus(result.data.status),
    };
  } catch (error) {
    return handleAdminZodError(error);
  }
}

export async function updateDevelopmentRequestImpl(deps: AdminDeps, id: string, data: unknown) {
  try {
    const existingRequests = await deps.storageService.instance.getDevelopmentRequests();
    if (!existingRequests.success) throw new BadRequestException(storageErr(existingRequests).message);
    const existingRequest = existingRequests.data.find((request) => request.id === id);
    if (!existingRequest) throw new NotFoundException('Demande non trouvée');

    const validatedData = updateDevelopmentRequestSchema.parse(data);
    const normalizedPayload: Partial<DevelopmentRequest> = {
      ...(validatedData.title !== undefined ? { title: validatedData.title } : {}),
      ...(validatedData.description !== undefined ? { description: validatedData.description } : {}),
      ...(validatedData.type !== undefined ? { type: validatedData.type } : {}),
      ...(validatedData.priority !== undefined ? { priority: validatedData.priority } : {}),
      ...(validatedData.adminComment !== undefined ? { adminComment: validatedData.adminComment } : {}),
      ...(validatedData.status !== undefined ? { status: toStorageStatus(validatedData.status) } : {}),
    };
    const result = await deps.storageService.instance.updateDevelopmentRequest(id, normalizedPayload);
    if (!result.success) throw new BadRequestException(storageErr(result).message);

    if (result.data.githubIssueNumber) {
      const shouldSync = Boolean(
        validatedData.title || validatedData.description || validatedData.type || validatedData.priority || validatedData.status,
      );
      if (shouldSync) {
        const { updateGitHubIssueDetails } = await import('../../../utils/github-integration');
        const apiStatus = toApiStatus(result.data.status);
        const nextState = result.data.status === 'closed' || result.data.status === 'cancelled' ? 'closed' : 'open';
        const labels = buildGitHubLabels({
          status: apiStatus,
          type: result.data.type === 'bug' ? 'bug' : 'feature',
          priority: result.data.priority,
        });
        const shouldUpdateBody = Boolean(validatedData.description || validatedData.type || validatedData.priority);
        const bodyText = shouldUpdateBody
          ? [
            `**Description:**`,
            result.data.description,
            ``,
            `**Type:** ${result.data.type === 'bug' ? '🐛 Bug' : '✨ Fonctionnalité'}`,
            `**Priorité:** ${result.data.priority}`,
            `**Demandé par:** ${result.data.requestedByName} (${result.data.requestedBy})`,
            ``,
            `---`,
            `*Issue mise à jour automatiquement depuis l'interface d'administration*`,
          ].join('\n')
          : undefined;
        await updateGitHubIssueDetails(result.data.githubIssueNumber, {
          title: validatedData.title ?? result.data.title,
          ...(bodyText !== undefined ? { body: bodyText } : {}),
          labels,
          state: nextState,
        });
      }
    }
    return {
      ...result.data,
      status: toApiStatus(result.data.status),
    };
  } catch (error) {
    return handleAdminZodError(error);
  }
}

export async function syncDevelopmentRequestWithGitHubImpl(deps: AdminDeps, id: string) {
  const getResult = await deps.storageService.instance.getDevelopmentRequests();
  if (!getResult.success) throw new BadRequestException(storageErr(getResult).message);
  const request = getResult.data.find((r) => r.id === id);
  if (!request) throw new NotFoundException('Demande non trouvée');

  if (!request.githubIssueNumber) {
    if (process.env.NODE_ENV !== 'production') {
      logger.warn('GitHub sync skipped - no linked issue', { requestId: id });
      return {
        success: true,
        message: 'Synchronisation GitHub ignorée (aucune issue associée)',
        data: { ...request, status: toApiStatus(request.status) },
      };
    }
    throw new BadRequestException('Aucune issue GitHub associée à cette demande');
  }

  const { syncGitHubIssueStatus } = await import('../../../utils/github-integration');
  const githubStatus = await syncGitHubIssueStatus(request.githubIssueNumber);
  if (!githubStatus) {
    if (process.env.NODE_ENV !== 'production') {
      logger.warn('GitHub sync skipped - token or repo missing', { requestId: id });
      return {
        success: true,
        message: 'Synchronisation GitHub ignorée (configuration manquante)',
        data: { ...request, status: toApiStatus(request.status) },
      };
    }
    throw new BadRequestException('Impossible de récupérer le statut depuis GitHub');
  }

  const nextStatus = statusFromGitHub(githubStatus.status === 'closed' ? 'closed' : 'open', githubStatus.labels);
  const updateResult = await deps.storageService.instance.updateDevelopmentRequest(id, {
    githubStatus: githubStatus.status,
    status: toStorageStatus(nextStatus),
    lastSyncedAt: new Date(),
  });
  if (!updateResult.success) throw new BadRequestException(storageErr(updateResult).message);
  logger.info('GitHub sync successful', { requestId: id, issueNumber: request.githubIssueNumber });
  return {
    success: true,
    message: 'Synchronisation avec GitHub réussie',
    data: { ...updateResult.data, status: toApiStatus(updateResult.data.status) },
  };
}

export async function updateDevelopmentRequestStatusImpl(
  deps: AdminDeps,
  id: string,
  data: unknown,
  user: { email: string; role?: string | undefined },
) {
  if (process.env.NODE_ENV === 'production' && user.role !== 'super_admin') {
    throw new BadRequestException('Seuls les super administrateurs peuvent modifier les statuts des demandes de développement');
  }
  try {
    const existingRequests = await deps.storageService.instance.getDevelopmentRequests();
    if (!existingRequests.success) throw new BadRequestException(storageErr(existingRequests).message);
    const existingRequest = existingRequests.data.find((request) => request.id === id);
    if (!existingRequest) throw new NotFoundException('Demande non trouvée');

    const baseData = updateDevelopmentRequestStatusSchema.omit({ lastStatusChangeBy: true }).parse(data);
    const validatedData = updateDevelopmentRequestStatusSchema.parse({
      ...baseData,
      lastStatusChangeBy: user.email,
    });
    const storageStatus = toStorageStatus(validatedData.status);
    const result = await deps.storageService.instance.updateDevelopmentRequestStatus(
      id,
      storageStatus,
      validatedData.adminComment,
      validatedData.lastStatusChangeBy,
    );
    if (!result.success) throw new BadRequestException(storageErr(result).message);

    if (existingRequest.githubIssueNumber) {
      const { updateGitHubIssueStatus } = await import('../../../utils/github-integration');
      const targetState = storageStatus === 'closed' || storageStatus === 'cancelled' ? 'closed' : 'open';
      const labels = buildGitHubLabels({
        status: toApiStatus(storageStatus),
        type: existingRequest.type === 'bug' ? 'bug' : 'feature',
        priority: existingRequest.priority,
      });
      const updatedIssue = await updateGitHubIssueStatus(existingRequest.githubIssueNumber, targetState, labels);
      if (updatedIssue) {
        await deps.storageService.instance.updateDevelopmentRequest(existingRequest.id, {
          ...(updatedIssue.state !== undefined ? { githubStatus: updatedIssue.state } : {}),
          lastSyncedAt: new Date(),
        });
      }
    }
    logger.info('Development request status updated by admin', {
      requestId: id,
      newStatus: validatedData.status,
      updatedBy: user.email,
    });
    return { ...result.data, status: toApiStatus(result.data.status) };
  } catch (error) {
    return handleAdminZodError(error);
  }
}

export async function syncDevelopmentRequestFromGitHubImpl(
  deps: AdminDeps,
  payload: { issueNumber: number; issueUrl: string; state: 'open' | 'closed'; labels?: string[] | undefined; title?: string | undefined },
) {
  const getResult = await deps.storageService.instance.getDevelopmentRequests();
  if (!getResult.success) throw new BadRequestException(storageErr(getResult).message);
  const request = getResult.data.find((req) => req.githubIssueNumber === payload.issueNumber);
  if (!request) return { success: false, message: 'Aucune demande liée à cette issue' };

  const nextStatus = statusFromGitHub(payload.state, payload.labels);
  const updatePayload: Partial<DevelopmentRequest> = {
    githubStatus: payload.state,
    status: toStorageStatus(nextStatus),
    githubIssueUrl: payload.issueUrl,
    lastSyncedAt: new Date(),
    ...(payload.title && payload.title !== request.title ? { title: payload.title } : {}),
  };
  const updateResult = await deps.storageService.instance.updateDevelopmentRequest(request.id, updatePayload);
  if (!updateResult.success) throw new BadRequestException(storageErr(updateResult).message);
  logger.info('Development request synced from GitHub webhook', {
    requestId: request.id,
    issueNumber: payload.issueNumber,
    state: payload.state,
  });
  return {
    success: true,
    data: { ...updateResult.data, status: toApiStatus(updateResult.data.status) },
  };
}

export async function deleteDevelopmentRequestImpl(deps: AdminDeps, id: string) {
  const getResult = await deps.storageService.instance.getDevelopmentRequests();
  if (getResult.success) {
    const request = getResult.data.find((r) => r.id === id);
    if (request?.githubIssueNumber) {
      const { closeGitHubIssue } = await import('../../../utils/github-integration');
      closeGitHubIssue(request.githubIssueNumber, 'not_planned').catch((error: unknown) => {
        logger.error('GitHub issue close failed', { issueNumber: request.githubIssueNumber, error });
      });
    }
  }
  const result = await deps.storageService.instance.deleteDevelopmentRequest(id);
  if (!result.success) throw new BadRequestException(storageErr(result).message);
  return { success: true, message: 'Demande supprimée avec succès' };
}
