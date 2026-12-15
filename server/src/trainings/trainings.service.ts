import { Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AutomationsService } from '../automations/automations.service';
import { FederationService } from '../federation/federation.service';
import { requestFederationTarget } from '../federation/federation.utils';
import {
  archiveProgramImpl,
  createProgramImpl,
  createSessionImpl,
  exportInterestsCsvImpl,
  getProgramImpl,
  listInterestsImpl,
  listProgramsImpl,
  listPublicProgramsImpl,
  publishProgramImpl,
  submitInterestImpl,
  updateInterestStatusImpl,
  updateProgramImpl,
  updateSessionImpl,
} from './helpers/trainings-catalog.helper';
import {
  completeCatalogSyncImpl,
  completeInterestSyncImpl,
  failCatalogSyncImpl,
  failInterestSyncImpl,
  ingestFederatedCatalogImpl,
  ingestFederatedInterestImpl,
  listSyncRunsImpl,
  prepareCatalogSyncImpl,
  prepareInterestSyncImpl,
  recordLocalSyncRunImpl,
} from './helpers/trainings-federation.helper';
import type { ListInterestFilters, ListTrainingFilters, TrainingRuntimeDeps } from './helpers/trainings-schemas';

@Injectable()
export class TrainingsService {
  private readonly logger = new Logger(TrainingsService.name);
  private readonly deps: TrainingRuntimeDeps;

  constructor(
    private readonly auditService: AuditService,
    private readonly automationsService: AutomationsService,
    private readonly federationService: FederationService,
  ) {
    this.deps = {
      auditService: this.auditService,
      automationsService: this.automationsService,
      logger: this.logger,
    };
  }

  listPrograms(filters: ListTrainingFilters = {}) {
    return listProgramsImpl(filters);
  }

  listPublicPrograms() {
    return listPublicProgramsImpl();
  }

  getProgram(id: string) {
    return getProgramImpl(id);
  }

  createProgram(payload: unknown, actor?: string) {
    return createProgramImpl(this.deps, payload, actor);
  }

  updateProgram(id: string, payload: unknown, actor?: string) {
    return updateProgramImpl(this.deps, id, payload, actor);
  }

  publishProgram(id: string, actor?: string) {
    return publishProgramImpl(this.deps, id, actor);
  }

  archiveProgram(id: string, actor?: string) {
    return archiveProgramImpl(this.deps, id, actor);
  }

  createSession(trainingId: string, payload: unknown, actor?: string) {
    return createSessionImpl(this.deps, trainingId, payload, actor);
  }

  updateSession(sessionId: string, payload: unknown, actor?: string) {
    return updateSessionImpl(this.deps, sessionId, payload, actor);
  }

  submitInterest(payload: unknown) {
    return submitInterestImpl(this.deps, payload);
  }

  listInterests(filters: ListInterestFilters = {}) {
    return listInterestsImpl(filters);
  }

  updateInterestStatus(id: string, payload: unknown, actor?: string) {
    return updateInterestStatusImpl(this.deps, id, payload, actor);
  }

  exportInterestsCsv(filters: ListInterestFilters = {}, actor?: string) {
    return exportInterestsCsvImpl(this.deps, filters, actor);
  }

  listSyncRuns(limit = 50) {
    return listSyncRunsImpl(limit);
  }

  recordLocalSyncRun(payload: unknown, actor?: string) {
    return recordLocalSyncRunImpl(this.deps, payload, actor);
  }

  async syncCatalogDownward(trainingId: string, body: unknown, actor?: string) {
    const prepared = await prepareCatalogSyncImpl(this.federationService, trainingId, body);
    const { endpoint, token, payload, runId, targetOrganizationId } = prepared;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await requestFederationTarget(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Komuno-Federation-Token': token },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const responseText = await response.text();
      if (!response.ok) throw new Error(responseText || `HTTP ${response.status}`);
      return await completeCatalogSyncImpl(this.deps, { runId, endpoint, trainingId, targetOrganizationId }, response.status, actor);
    } catch (error) {
      return await failCatalogSyncImpl({ runId, endpoint, trainingId }, error);
    }
  }

  ingestFederatedCatalog(data: unknown, token?: string) {
    return ingestFederatedCatalogImpl(this.deps, this.federationService, data, token);
  }

  async syncInterestUpward(interestId: string, body: unknown, actor?: string) {
    const prepared = await prepareInterestSyncImpl(this.federationService, interestId, body);
    const { endpoint, token, payload, runId, canonicalTrainingId, targetOrganizationId } = prepared;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await requestFederationTarget(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Komuno-Federation-Token': token },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const responseText = await response.text();
      if (!response.ok) throw new Error(responseText || `HTTP ${response.status}`);
      return await completeInterestSyncImpl(
        this.deps,
        { runId, endpoint, interestId, canonicalTrainingId, targetOrganizationId },
        response.status,
        actor,
      );
    } catch (error) {
      return await failInterestSyncImpl({ runId, endpoint, interestId, canonicalTrainingId }, error);
    }
  }

  ingestFederatedInterest(data: unknown, token?: string) {
    return ingestFederatedInterestImpl(this.deps, this.federationService, data, token);
  }
}
