import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { StorageService } from '../common/storage/storage.service';
import { IdeasService } from '../ideas/ideas.service';
import { EventsService } from '../events/events.service';
import {
  ADMIN_ROLES,
  insertAdminSchema,
  updateAdminInfoSchema,
  updateAdminSchema,
  type Admin,
} from '../../../shared/schema';
import { logger } from '../../lib/logger';
import type { UpdateEmailConfigDto } from './admin.dto';
import { PasswordResetService } from '../auth/password-reset.service';
import { type AdminDeps, handleAdminZodError, sanitizeAdminRow, storageErr } from './helpers/admin-shared';
import {
  type BulkInscriptionItem,
  bulkCreateInscriptionsImpl,
  createInscriptionImpl,
  deleteInscriptionImpl,
  deleteUnsubscriptionImpl,
  deleteVoteImpl,
  getAdminStatsImpl,
  getAllEventsImpl,
  getAllIdeasImpl,
  getDatabaseHealthImpl,
  getEventInscriptionsImpl,
  getEventUnsubscriptionsImpl,
  getPoolStatsImpl,
  toggleIdeaFeaturedImpl,
  transformIdeaToEventImpl,
  updateEventImpl,
  updateEventStatusImpl,
  updateIdeaImpl,
  updateUnsubscriptionImpl,
} from './helpers/admin-content.helper';
import {
  createDevelopmentRequestImpl,
  deleteDevelopmentRequestImpl,
  getDevelopmentRequestsImpl,
  syncDevelopmentRequestFromGitHubImpl,
  syncDevelopmentRequestWithGitHubImpl,
  updateDevelopmentRequestImpl,
  updateDevelopmentRequestStatusImpl,
} from './helpers/admin-dev-requests.helper';
import {
  getEmailConfigImpl,
  getErrorLogsImpl,
  getFeatureConfigImpl,
  testEmailConfigurationImpl,
  testEmailSimpleImpl,
  updateEmailConfigImpl,
  updateFeatureConfigImpl,
} from './helpers/admin-system.helper';

/**
 * Service Admin - Gestion des routes d'administration
 */
@Injectable()
export class AdminService {
  private readonly deps: AdminDeps;

  constructor(
    private readonly storageService: StorageService,
    private readonly ideasService: IdeasService,
    _eventsService: EventsService,
    private readonly passwordResetService: PasswordResetService,
  ) {
    this.deps = {
      storageService: this.storageService,
      ideasService: this.ideasService,
      passwordResetService: this.passwordResetService,
    };
  }

  getAllIdeas(page = 1, limit = 20, status?: string, featured?: string) {
    return getAllIdeasImpl(this.deps, page, limit, status, featured);
  }
  updateIdeaStatus(id: string, status: unknown) { return this.ideasService.updateIdeaStatus(id, status); }
  toggleIdeaFeatured(id: string) { return toggleIdeaFeaturedImpl(this.deps, id); }
  transformIdeaToEvent(ideaId: string) { return transformIdeaToEventImpl(this.deps, ideaId); }
  updateIdea(id: string, data: unknown) { return updateIdeaImpl(this.deps, id, data); }

  getAllEvents(page = 1, limit = 20) { return getAllEventsImpl(this.deps, page, limit); }
  updateEvent(id: string, data: unknown) { return updateEventImpl(this.deps, id, data); }
  updateEventStatus(id: string, status: unknown) { return updateEventStatusImpl(this.deps, id, status); }
  getEventInscriptions(eventId: string) { return getEventInscriptionsImpl(this.deps, eventId); }

  createInscription(data: unknown) { return createInscriptionImpl(this.deps, data); }
  deleteInscription(inscriptionId: string) { return deleteInscriptionImpl(this.deps, inscriptionId); }
  bulkCreateInscriptions(eventId: string, inscriptions: BulkInscriptionItem[]) {
    return bulkCreateInscriptionsImpl(this.deps, eventId, inscriptions);
  }

  getVotesByIdea(ideaId: string) { return this.ideasService.getVotesByIdea(ideaId); }
  createVote(data: unknown) { return this.ideasService.createVote(data); }
  deleteVote(voteId: string) { return deleteVoteImpl(this.deps, voteId); }

  private sanitizeAdmin(admin: Admin) {
    return sanitizeAdminRow(admin);
  }

  async getAllAdministrators() {
    const result = await this.storageService.instance.getAllAdmins();
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data.map(admin => this.sanitizeAdmin(admin)) };
  }

  async getPendingAdministrators() {
    const result = await this.storageService.instance.getPendingAdmins();
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: result.data.map(admin => this.sanitizeAdmin(admin)) };
  }

  async createAdministrator(data: unknown, addedBy: string) {
    try {
      const validatedData = insertAdminSchema.parse(data);
      const { email, firstName, lastName, role } = validatedData;
      if (!email || !firstName || !lastName || !role) {
        throw new BadRequestException('Tous les champs sont requis');
      }
      // Un compte invité ne reçoit jamais de mot de passe fixe ou en clair.
      const createResult = await this.storageService.instance.createUser({
        email,
        password: undefined,
        firstName,
        lastName,
        role,
        addedBy,
      });
      if (!createResult.success) throw new BadRequestException(storageErr(createResult).message);

      const approvalResult = await this.storageService.instance.approveAdmin(email, role);
      if (!approvalResult.success) {
        await this.storageService.instance.deleteAdmin(email);
        throw new BadRequestException(storageErr(approvalResult).message);
      }

      let invitationSent = false;
      try {
        const invitationResult = await this.passwordResetService.requestPasswordReset(email);
        invitationSent = invitationResult.emailSent;
      } catch (error) {
        logger.warn('[Admin] Compte créé mais invitation non envoyée', {
          email,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      return {
        success: true,
        data: this.sanitizeAdmin(approvalResult.data),
        invitationSent,
        message: invitationSent
          ? 'Administrateur créé et invitation envoyée avec succès'
          : "Administrateur créé, mais l'email d'invitation n'a pas pu être envoyé",
      };
    } catch (error) {
      return handleAdminZodError(error, true);
    }
  }

  async sendAdministratorInvitation(email: string) {
    const invitationResult = await this.passwordResetService.requestPasswordReset(email);
    if (!invitationResult.accountExists) throw new NotFoundException('Administrateur non trouvé');
    return {
      success: invitationResult.emailSent,
      data: { invitationSent: invitationResult.emailSent },
      message: invitationResult.emailSent
        ? 'Email de réinitialisation envoyé avec succès'
        : "L'email de réinitialisation n'a pas pu être envoyé",
    };
  }

  async updateAdministratorRole(email: string, role: unknown, currentUserEmail: string) {
    try {
      if (email === currentUserEmail) throw new BadRequestException('Vous ne pouvez pas modifier votre propre rôle');
      const validatedData = updateAdminSchema.parse({ role });
      if (!validatedData.role) throw new BadRequestException('Le rôle est requis');
      const result = await this.storageService.instance.updateAdminRole(email, validatedData.role);
      if (!result.success) throw new BadRequestException(storageErr(result).message);
      return { success: true, data: this.sanitizeAdmin(result.data) };
    } catch (error) {
      return handleAdminZodError(error, true);
    }
  }

  async updateAdministratorStatus(email: string, isActive: unknown, currentUserEmail: string) {
    try {
      if (email === currentUserEmail) throw new BadRequestException('Vous ne pouvez pas désactiver votre propre compte');
      const validatedData = updateAdminSchema.parse({ isActive });
      if (typeof validatedData.isActive !== 'boolean') throw new BadRequestException('Le statut actif est requis');
      const result = await this.storageService.instance.updateAdminStatus(email, validatedData.isActive);
      if (!result.success) throw new BadRequestException(storageErr(result).message);
      return { success: true, data: this.sanitizeAdmin(result.data) };
    } catch (error) {
      return handleAdminZodError(error, true);
    }
  }

  async updateAdministratorInfo(email: string, data: unknown, _currentUserEmail: string) {
    try {
      const validatedData = updateAdminInfoSchema.parse(data);
      const patch = {
        ...(validatedData.firstName !== undefined ? { firstName: validatedData.firstName } : {}),
        ...(validatedData.lastName !== undefined ? { lastName: validatedData.lastName } : {}),
        ...(validatedData.notificationEmail !== undefined ? { notificationEmail: validatedData.notificationEmail } : {}),
      };
      const result = await this.storageService.instance.updateAdminInfo(email, patch);
      if (!result.success) throw new BadRequestException(storageErr(result).message);
      return { success: true, data: this.sanitizeAdmin(result.data), message: 'Informations mises à jour avec succès' };
    } catch (error) {
      return handleAdminZodError(error, true);
    }
  }

  async deleteAdministrator(email: string, currentUserEmail: string) {
    if (email === currentUserEmail) throw new BadRequestException('Vous ne pouvez pas supprimer votre propre compte');
    const result = await this.storageService.instance.deleteAdmin(email);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, message: 'Administrateur supprimé avec succès' };
  }

  async approveAdministrator(email: string, role: unknown) {
    const validRoles: string[] = Object.values(ADMIN_ROLES);
    if (typeof role !== 'string' || !validRoles.includes(role)) {
      throw new BadRequestException('Rôle valide requis');
    }
    const result = await this.storageService.instance.approveAdmin(email, role);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, data: this.sanitizeAdmin(result.data), message: 'Compte approuvé avec succès' };
  }

  async rejectAdministrator(email: string) {
    const result = await this.storageService.instance.deleteAdmin(email);
    if (!result.success) throw new BadRequestException(storageErr(result).message);
    return { success: true, message: 'Compte rejeté et supprimé avec succès' };
  }

  getAdminStats() { return getAdminStatsImpl(this.deps); }
  getDatabaseHealth() { return getDatabaseHealthImpl(); }
  getPoolStats() { return getPoolStatsImpl(); }

  getEventUnsubscriptions(eventId: string) { return getEventUnsubscriptionsImpl(this.deps, eventId); }
  deleteUnsubscription(id: string) { return deleteUnsubscriptionImpl(this.deps, id); }
  updateUnsubscription(id: string, data: unknown) { return updateUnsubscriptionImpl(this.deps, id, data); }

  getDevelopmentRequests(filters?: Parameters<typeof getDevelopmentRequestsImpl>[1]) {
    return getDevelopmentRequestsImpl(this.deps, filters);
  }
  createDevelopmentRequest(data: unknown, user: { email: string; firstName?: string | undefined; lastName?: string | undefined }) {
    return createDevelopmentRequestImpl(this.deps, data, user);
  }
  updateDevelopmentRequest(id: string, data: unknown) { return updateDevelopmentRequestImpl(this.deps, id, data); }
  syncDevelopmentRequestWithGitHub(id: string) { return syncDevelopmentRequestWithGitHubImpl(this.deps, id); }
  updateDevelopmentRequestStatus(id: string, data: unknown, user: { email: string; role?: string | undefined }) {
    return updateDevelopmentRequestStatusImpl(this.deps, id, data, user);
  }
  syncDevelopmentRequestFromGitHub(payload: Parameters<typeof syncDevelopmentRequestFromGitHubImpl>[1]) {
    return syncDevelopmentRequestFromGitHubImpl(this.deps, payload);
  }
  deleteDevelopmentRequest(id: string) { return deleteDevelopmentRequestImpl(this.deps, id); }

  getErrorLogs(limit = 100) { return getErrorLogsImpl(limit); }
  testEmailConfiguration() { return testEmailConfigurationImpl(); }
  testEmailSimple() { return testEmailSimpleImpl(this.deps); }

  getFeatureConfig() { return getFeatureConfigImpl(this.deps); }
  updateFeatureConfig(featureKey: string, enabled: boolean, updatedBy: string) {
    return updateFeatureConfigImpl(this.deps, featureKey, enabled, updatedBy);
  }

  getEmailConfig() { return getEmailConfigImpl(this.deps); }
  updateEmailConfig(config: UpdateEmailConfigDto, updatedBy: string) {
    return updateEmailConfigImpl(this.deps, config, updatedBy);
  }
}
