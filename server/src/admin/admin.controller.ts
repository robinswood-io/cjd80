import { Controller, Get, Post, Put, Patch, Delete, Body, Param, Query, UseGuards, HttpCode, HttpStatus, Req, BadRequestException, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { User } from '../auth/decorators/user.decorator';
import { ZodValidationPipe } from '../common/pipes/validation.pipe';
import { logger } from '../../lib/logger';
import { resolveRequestBody } from '../common/utils/request-body';
import { frontendErrorSchema } from '@shared/schema';
import { z } from 'zod';
import type { DevRequestStatus } from '../../utils/development-request-status';
import { ADMIN_SWAGGER_SCHEMAS } from './helpers/admin-swagger';
import {
  updateIdeaStatusDto,
  updateEventStatusDto,
  createInscriptionDto,
  bulkCreateInscriptionsDto,
  createAdministratorDto,
  updateAdministratorRoleDto,
  updateAdministratorStatusDto,
  updateAdministratorInfoDto,
  approveAdministratorDto,
  createVoteDto,
  updateUnsubscriptionDto,
  updateFeatureConfigDto,
  updateEmailConfigDto,
  type UpdateIdeaStatusDto,
  type UpdateEventStatusDto,
  type CreateInscriptionDto,
  type BulkCreateInscriptionsDto,
  type CreateAdministratorDto,
  type UpdateAdministratorRoleDto,
  type UpdateAdministratorStatusDto,
  type UpdateAdministratorInfoDto,
  type ApproveAdministratorDto,
  type CreateDevelopmentRequestDto,
  type UpdateDevelopmentRequestDto,
  type UpdateDevelopmentRequestStatusDto,
  type CreateVoteDto,
  type UpdateUnsubscriptionDto,
  type UpdateFeatureConfigDto,
  type UpdateEmailConfigDto,
} from './admin.dto';

function sanitizeFrontendLogField(value: string | undefined, maxLength: number, fallback = 'N/A'): string {
  const normalized = Array.from(value ?? fallback, (ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 ? ' ' : ch;
  }).join('');
  return normalized.slice(0, maxLength);
}

@ApiTags('admin')
@ApiBearerAuth()
@Controller('api/admin')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('ideas')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir toutes les idées (admin) avec pagination' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'status', required: false, example: 'pending' })
  @ApiQuery({ name: 'featured', required: false, example: 'true' })
  async getAllIdeas(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('featured') featured?: string,
  ) {
    return await this.adminService.getAllIdeas(parseInt(page || '1', 10), parseInt(limit || '20', 10), status, featured);
  }

  @Patch('ideas/:id/status')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(updateIdeaStatusDto))
  @ApiOperation({ summary: 'Mettre à jour le statut d\'une idée' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.ideaStatus })
  async updateIdeaStatus(@Param('id') id: string, @Body() body: UpdateIdeaStatusDto) {
    logger.info('[AdminController] Updating idea status', { ideaId: id, newStatus: body.status });
    await this.adminService.updateIdeaStatus(id, body.status);
    logger.info('[AdminController] Idea status updated successfully', { ideaId: id });
    return { success: true, message: 'Statut mis à jour' };
  }

  @Patch('ideas/:id/featured')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Basculer le statut "mise en avant" d\'une idée' })
  async toggleIdeaFeatured(@Param('id') id: string) {
    return await this.adminService.toggleIdeaFeatured(id);
  }

  @Post('ideas/:id/transform-to-event')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Transformer une idée approuvée en événement' })
  async transformIdeaToEvent(@Param('id') id: string) {
    return await this.adminService.transformIdeaToEvent(id);
  }

  @Put('ideas/:id')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour une idée' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.updateIdea })
  async updateIdea(@Param('id') id: string, @Body() body: unknown) {
    return await this.adminService.updateIdea(id, body);
  }

  @Get('ideas/:ideaId/votes')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les votes d\'une idée (format RESTful imbriqué)' })
  async getIdeaVotes(@Param('ideaId') ideaId: string) {
    return await this.adminService.getVotesByIdea(ideaId);
  }

  @Get('votes/:ideaId')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les votes d\'une idée (alias, déprécié)' })
  async getVotesByIdeaAlias(@Param('ideaId') ideaId: string) {
    return await this.adminService.getVotesByIdea(ideaId);
  }

  @Get('events')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir tous les événements (admin) avec pagination' })
  async getAllEvents(@Query('page') page?: string, @Query('limit') limit?: string) {
    return await this.adminService.getAllEvents(parseInt(page || '1', 10), parseInt(limit || '20', 10));
  }

  @Get('events/:eventId/inscriptions')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les inscriptions d\'un événement' })
  async getEventInscriptions(@Param('eventId') eventId: string) {
    return await this.adminService.getEventInscriptions(eventId);
  }

  @Put('events/:id')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour un événement' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.updateEvent })
  async updateEvent(@Param('id') id: string, @Body() body: unknown) {
    return await this.adminService.updateEvent(id, body);
  }

  @Patch('events/:id/status')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(updateEventStatusDto))
  @ApiOperation({ summary: 'Mettre à jour le statut d\'un événement' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.eventStatus })
  async updateEventStatus(@Param('id') id: string, @Body() body: UpdateEventStatusDto) {
    await this.adminService.updateEventStatus(id, body.status);
  }

  @Get('inscriptions/:eventId')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les inscriptions par événement' })
  async getInscriptionsByEvent(@Param('eventId') eventId: string) {
    return await this.adminService.getEventInscriptions(eventId);
  }

  @Post('inscriptions')
  @Permissions('admin.edit')
  @UsePipes(new ZodValidationPipe(createInscriptionDto))
  @ApiOperation({ summary: 'Créer une inscription manuellement' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.createInscription })
  async createInscription(@Body() body: CreateInscriptionDto) {
    return await this.adminService.createInscription(body);
  }

  @Delete('inscriptions/:inscriptionId')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Supprimer une inscription' })
  async deleteInscription(@Param('inscriptionId') inscriptionId: string) {
    return await this.adminService.deleteInscription(inscriptionId);
  }

  @Post('inscriptions/bulk')
  @Permissions('admin.edit')
  @UsePipes(new ZodValidationPipe(bulkCreateInscriptionsDto))
  @ApiOperation({ summary: 'Créer plusieurs inscriptions en masse' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.bulkInscriptions })
  async bulkCreateInscriptions(@Body() body: BulkCreateInscriptionsDto) {
    return await this.adminService.bulkCreateInscriptions(body.eventId, body.inscriptions);
  }

  @Post('votes')
  @Permissions('admin.edit')
  @UsePipes(new ZodValidationPipe(createVoteDto))
  @ApiOperation({ summary: 'Créer un vote manuellement (admin)' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.createVote })
  async createVote(@Body() body: CreateVoteDto) {
    return await this.adminService.createVote(body);
  }

  @Delete('votes/:voteId')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Supprimer un vote' })
  async deleteVote(@Param('voteId') voteId: string) {
    return await this.adminService.deleteVote(voteId);
  }

  @Get('administrators')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Obtenir tous les administrateurs' })
  async getAllAdministrators() {
    return await this.adminService.getAllAdministrators();
  }

  @Get('pending-admins')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Obtenir les administrateurs en attente de validation' })
  async getPendingAdministrators() {
    return await this.adminService.getPendingAdministrators();
  }

  @Post('administrators')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(createAdministratorDto))
  @ApiOperation({ summary: 'Créer un nouvel administrateur' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.createAdmin })
  async createAdministrator(@Body() body: CreateAdministratorDto, @User() user: { email: string }) {
    return await this.adminService.createAdministrator(body, user.email);
  }

  @Post('administrators/:email/invitation')
  @Permissions('admin.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Renvoyer l'invitation de définition du mot de passe" })
  async sendAdministratorInvitation(@Param('email') email: string) {
    return await this.adminService.sendAdministratorInvitation(email);
  }

  @Patch('administrators/:email/role')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(updateAdministratorRoleDto))
  @ApiOperation({ summary: 'Mettre à jour le rôle d\'un administrateur' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.adminRole })
  async updateAdministratorRole(
    @Param('email') email: string,
    @Body() body: UpdateAdministratorRoleDto,
    @User() user: { email: string },
  ) {
    return await this.adminService.updateAdministratorRole(email, body.role, user.email);
  }

  @Patch('administrators/:email/status')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(updateAdministratorStatusDto))
  @ApiOperation({ summary: 'Activer/désactiver un administrateur' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.adminStatus })
  async updateAdministratorStatus(
    @Param('email') email: string,
    @Body() body: UpdateAdministratorStatusDto,
    @User() user: { email: string },
  ) {
    return await this.adminService.updateAdministratorStatus(email, body.isActive, user.email);
  }

  @Patch('administrators/:email/info')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(updateAdministratorInfoDto))
  @ApiOperation({ summary: 'Mettre à jour les informations d\'un administrateur' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.adminInfo })
  async updateAdministratorInfo(
    @Param('email') email: string,
    @Body() body: UpdateAdministratorInfoDto,
    @User() user: { email: string },
  ) {
    return await this.adminService.updateAdministratorInfo(email, body, user.email);
  }

  @Patch('administrators/:email/password')
  @Permissions('admin.manage')
  @HttpCode(HttpStatus.NOT_IMPLEMENTED)
  @ApiOperation({ summary: 'Modifier le mot de passe (nécessite /forgot-password)' })
  async updateAdministratorPassword() {
    return { message: "Utilisez l'endpoint /api/auth/forgot-password pour réinitialiser le mot de passe." };
  }

  @Delete('administrators/:email')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer un administrateur' })
  async deleteAdministrator(@Param('email') email: string, @User() user: { email: string }) {
    return await this.adminService.deleteAdministrator(email, user.email);
  }

  @Patch('administrators/:email/approve')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(approveAdministratorDto))
  @ApiOperation({ summary: 'Approuver un administrateur en attente' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.adminRole })
  async approveAdministrator(@Param('email') email: string, @Body() body: ApproveAdministratorDto) {
    return await this.adminService.approveAdministrator(email, body.role);
  }

  @Delete('administrators/:email/reject')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Rejeter un administrateur en attente' })
  async rejectAdministrator(@Param('email') email: string) {
    return await this.adminService.rejectAdministrator(email);
  }

  @Get('stats')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les statistiques globales du tableau de bord' })
  async getAdminStats() {
    return await this.adminService.getAdminStats();
  }

  @Get('db-health')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir le statut de santé de la base de données' })
  async getDatabaseHealth() {
    return await this.adminService.getDatabaseHealth();
  }

  @Get('pool-stats')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les statistiques du pool de connexions' })
  async getPoolStats() {
    return await this.adminService.getPoolStats();
  }

  @Get('events/:id/unsubscriptions')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les désinscriptions d\'un événement' })
  async getEventUnsubscriptions(@Param('id') id: string) {
    return await this.adminService.getEventUnsubscriptions(id);
  }

  @Delete('unsubscriptions/:id')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Supprimer une désinscription' })
  async deleteUnsubscription(@Param('id') id: string) {
    return await this.adminService.deleteUnsubscription(id);
  }

  @Put('unsubscriptions/:id')
  @Permissions('admin.edit')
  @UsePipes(new ZodValidationPipe(updateUnsubscriptionDto))
  @ApiOperation({ summary: 'Mettre à jour une désinscription' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.updateUnsubscription })
  async updateUnsubscription(@Param('id') id: string, @Body() body: UpdateUnsubscriptionDto) {
    return await this.adminService.updateUnsubscription(id, body);
  }

  @Get('development-requests')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Obtenir toutes les demandes de développement' })
  async getDevelopmentRequests(@Query('type') type?: string, @Query('status') status?: string) {
    const normalizedType = type === 'bug' || type === 'feature' ? type : undefined;
    const isDevRequestStatus = (value: string): value is DevRequestStatus =>
      value === 'pending' || value === 'in_progress' || value === 'done' || value === 'cancelled';
    const normalizedStatus: DevRequestStatus | 'open' | 'closed' | undefined =
      status && (isDevRequestStatus(status) || status === 'open' || status === 'closed') ? status : undefined;
    const data = await this.adminService.getDevelopmentRequests({
      ...(normalizedType !== undefined ? { type: normalizedType } : {}),
      ...(normalizedStatus !== undefined ? { status: normalizedStatus } : {}),
    });
    return { success: true, data };
  }

  @Post('development-requests')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer une demande de développement (bug/feature)' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.createDevRequest })
  async createDevelopmentRequest(
    @Body() body: CreateDevelopmentRequestDto,
    @Req() req: Request,
    @User() user: { email: string; firstName?: string; lastName?: string },
  ) {
    const data = await this.adminService.createDevelopmentRequest(resolveRequestBody(body, req), user);
    return { success: true, data };
  }

  @Put('development-requests/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour une demande de développement' })
  @ApiParam({ name: 'id', description: 'ID de la demande' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.updateDevRequest })
  async updateDevelopmentRequest(
    @Param('id') id: string,
    @Body() body: UpdateDevelopmentRequestDto,
    @Req() req: Request,
  ) {
    const data = await this.adminService.updateDevelopmentRequest(id, resolveRequestBody(body, req));
    return { success: true, data };
  }

  @Post('development-requests/:id/sync')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Synchroniser une demande avec GitHub' })
  async syncDevelopmentRequestWithGitHub(@Param('id') id: string) {
    const data = await this.adminService.syncDevelopmentRequestWithGitHub(id);
    return { success: true, data };
  }

  @Patch('development-requests/:id/status')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour le statut d\'une demande de développement' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.devRequestStatus })
  async updateDevelopmentRequestStatus(
    @Param('id') id: string,
    @Body() body: UpdateDevelopmentRequestStatusDto,
    @Req() req: Request,
    @User() user: { email: string },
  ) {
    const data = await this.adminService.updateDevelopmentRequestStatus(id, resolveRequestBody(body, req), user);
    return { success: true, data };
  }

  @Delete('development-requests/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer une demande de développement' })
  async deleteDevelopmentRequest(@Param('id') id: string) {
    await this.adminService.deleteDevelopmentRequest(id);
    return { success: true };
  }

  @Get('errors')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les logs d\'erreurs récents' })
  async getErrorLogs(@Query('limit') limit?: string) {
    return await this.adminService.getErrorLogs(parseInt(limit || '100', 10));
  }

  @Get('test-email')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Tester la configuration email complète' })
  async testEmailConfiguration() {
    return await this.adminService.testEmailConfiguration();
  }

  @Get('test-email-simple')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Tester l\'envoi d\'email simple' })
  async testEmailSimple() {
    return await this.adminService.testEmailSimple();
  }

  @Get('features')
  @ApiOperation({ summary: 'Obtenir la configuration des fonctionnalités' })
  async getFeatureConfig() {
    return await this.adminService.getFeatureConfig();
  }

  @Put('features/:featureKey')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(updateFeatureConfigDto))
  @ApiOperation({ summary: 'Activer/désactiver une fonctionnalité' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.featureConfig })
  async updateFeatureConfig(
    @Param('featureKey') featureKey: string,
    @Body() body: UpdateFeatureConfigDto,
    @User() user: { email: string },
  ) {
    return await this.adminService.updateFeatureConfig(featureKey, body.enabled, user.email);
  }

  @Get('email-config')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir la configuration email' })
  async getEmailConfig() {
    return await this.adminService.getEmailConfig();
  }

  @Put('email-config')
  @Permissions('admin.manage')
  @UsePipes(new ZodValidationPipe(updateEmailConfigDto))
  @ApiOperation({ summary: 'Mettre à jour la configuration email' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.emailConfig })
  async updateEmailConfig(@Body() body: UpdateEmailConfigDto, @User() user: { email: string }) {
    return await this.adminService.updateEmailConfig(body, user.email);
  }
}

@ApiTags('admin')
@Controller('api/logs')
export class LogsController {
  @Post('frontend-error')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Logger une erreur frontend' })
  @ApiBody({ schema: ADMIN_SWAGGER_SCHEMAS.frontendError })
  @ApiResponse({ status: 200, description: 'Erreur loggée avec succès' })
  @ApiResponse({ status: 400, description: 'Format d\'erreur invalide' })
  async logFrontendError(@Body() body: unknown, @Req() req: Request) {
    try {
      const validatedData = frontendErrorSchema.parse(body);
      logger.error('Frontend error', {
        message: sanitizeFrontendLogField(validatedData.message, 1000),
        stack: sanitizeFrontendLogField(validatedData.stack, 5000),
        componentStack: sanitizeFrontendLogField(validatedData.componentStack, 3000),
        url: sanitizeFrontendLogField(validatedData.url, 500),
        userAgent: sanitizeFrontendLogField(validatedData.userAgent, 500),
        timestamp: validatedData.timestamp,
        userEmail: req.user?.email || 'anonymous',
      });
      return { success: true };
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.warn('Invalid frontend error log attempt', { error: error.toString() });
        throw new BadRequestException('Invalid error format');
      }
      logger.error('Failed to log frontend error', { error });
      throw error;
    }
  }
}
