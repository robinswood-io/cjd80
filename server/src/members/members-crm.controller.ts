import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import { MembersService } from './members.service';
import { JwtAuthGuard } from '../auth/guards/auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { User } from '../auth/decorators/user.decorator';
import { isPlainRecord } from './helpers/members-shared';

function memberEmailFromBody(body: unknown): string {
  if (!isPlainRecord(body)) {
    throw new BadRequestException('memberEmail requis');
  }
  const value = body['memberEmail'];
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException('memberEmail requis');
  }
  return value;
}

@ApiTags('members')
@ApiBearerAuth()
@Controller('api/admin/tags')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdminMemberTagsController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir tous les tags disponibles' })
  @ApiResponse({ status: 200, description: 'Liste des tags' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  async getAllTags() {
    return await this.membersService.getAllTags();
  }

  @Post()
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer un nouveau tag' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'VIP' },
        color: { type: 'string', example: '#3b82f6' },
        description: { type: 'string', example: 'Membres VIP du CJD' },
      },
      required: ['name'],
    },
  })
  @ApiResponse({ status: 201, description: 'Tag créé avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  async createTag(@Body() body: unknown) {
    return await this.membersService.createTag(body);
  }

  @Patch(':id')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour un tag' })
  @ApiParam({ name: 'id', description: 'ID du tag', example: 'uuid-tag-123' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'VIP Gold' },
        color: { type: 'string', example: '#f59e0b' },
        description: { type: 'string', example: 'Membres VIP Gold' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Tag mis à jour avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Tag non trouvé' })
  async updateTag(@Param('id') id: string, @Body() body: unknown) {
    return await this.membersService.updateTag(id, body);
  }

  @Delete(':id')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un tag' })
  @ApiParam({ name: 'id', description: 'ID du tag', example: 'uuid-tag-123' })
  @ApiResponse({ status: 204, description: 'Tag supprimé avec succès' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Tag non trouvé' })
  async deleteTag(@Param('id') id: string) {
    await this.membersService.deleteTag(id);
  }
}

@ApiTags('members')
@ApiBearerAuth()
@Controller('api/admin/tasks')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdminMemberTasksController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir toutes les tâches' })
  @ApiQuery({ name: 'status', required: false, description: 'Filtrer par statut', example: 'pending' })
  @ApiQuery({ name: 'assignedTo', required: false, description: 'Filtrer par assigné', example: 'user@example.com' })
  @ApiResponse({ status: 200, description: 'Liste des tâches' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  async getAllTasks(
    @Query('status') status?: string,
    @Query('assignedTo') assignedTo?: string,
  ) {
    return await this.membersService.getAllTasks({
      ...(status && { status }),
      ...(assignedTo && { assignedTo }),
    });
  }

  @Post()
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer une nouvelle tâche' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', example: 'Nouvelle tâche' },
        description: { type: 'string', example: 'Description de la tâche' },
        dueDate: { type: 'string', format: 'date', example: '2026-02-20' },
        priority: { type: 'string', enum: ['low', 'medium', 'high'], example: 'medium' },
        memberId: { type: 'string', example: 'uuid-member-123' },
        memberEmail: { type: 'string', format: 'email', example: 'member@example.com' },
      },
      required: ['title', 'memberEmail'],
    },
  })
  @ApiResponse({ status: 201, description: 'Tâche créée avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  async createTask(
    @Body() body: unknown,
    @User() user: { email?: string },
  ) {
    return await this.membersService.createMemberTask(memberEmailFromBody(body), body, user.email);
  }

  @Patch(':id')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour une tâche' })
  @ApiParam({ name: 'id', description: 'ID de la tâche', example: 'uuid-task-123' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string', example: 'Nouvelle tâche mise à jour' },
        description: { type: 'string', example: 'Description mise à jour' },
        dueDate: { type: 'string', format: 'date', example: '2026-02-20' },
        priority: { type: 'string', enum: ['low', 'medium', 'high'] },
        status: { type: 'string', enum: ['pending', 'in_progress', 'completed'] },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Tâche mise à jour avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Tâche non trouvée' })
  async updateTask(
    @Param('id') id: string,
    @Body() body: unknown,
    @User() user: { email?: string },
  ) {
    return await this.membersService.updateTask(id, body, user.email);
  }

  @Delete(':id')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer une tâche' })
  @ApiParam({ name: 'id', description: 'ID de la tâche', example: 'uuid-task-123' })
  @ApiResponse({ status: 204, description: 'Tâche supprimée avec succès' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Tâche non trouvée' })
  async deleteTask(@Param('id') id: string) {
    await this.membersService.deleteTask(id);
  }
}

@ApiTags('members')
@ApiBearerAuth()
@Controller('api/admin/relations')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdminMemberRelationsController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Récupérer toutes les relations entre membres' })
  @ApiResponse({ status: 200, description: 'Liste de toutes les relations', schema: { type: 'object', properties: { success: { type: 'boolean' }, data: { type: 'array' } } } })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  async getAllRelations() {
    return await this.membersService.getAllRelations();
  }

  @Post()
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer une nouvelle relation entre membres' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        memberEmail: { type: 'string', format: 'email', example: 'member1@example.com' },
        relatedMemberEmail: { type: 'string', format: 'email', example: 'member2@example.com' },
        relationType: { type: 'string', enum: ['sponsor', 'team', 'custom'], example: 'sponsor' },
        description: { type: 'string', example: 'Description de la relation' },
      },
      required: ['memberEmail', 'relatedMemberEmail', 'relationType'],
    },
  })
  @ApiResponse({ status: 201, description: 'Relation créée avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  async createRelation(@Body() body: unknown, @User() user: { email?: string }) {
    return await this.membersService.createMemberRelation(memberEmailFromBody(body), body, user.email);
  }

  @Delete(':id')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer une relation entre membres' })
  @ApiParam({ name: 'id', description: 'ID de la relation', example: 'uuid-relation-123' })
  @ApiResponse({ status: 204, description: 'Relation supprimée avec succès' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Relation non trouvée' })
  async deleteRelation(@Param('id') id: string) {
    await this.membersService.deleteRelation(id);
  }
}

@ApiTags('members')
@ApiBearerAuth()
@Controller('api/admin/member-contacts')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdminMemberContactsController {
  constructor(private readonly membersService: MembersService) {}

  @Patch(':id')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour un contact membre' })
  @ApiParam({ name: 'id', description: 'ID du contact', example: 'uuid-contact-123' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['meeting', 'email', 'call', 'lunch', 'event'] },
        subject: { type: 'string', example: 'Appel de suivi' },
        date: { type: 'string', format: 'date', example: '2026-02-27' },
        description: { type: 'string', example: 'Description de l\'interaction' },
        duration: { type: 'number', example: 30 },
        notes: { type: 'string', example: 'Notes additionnelles' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Contact mis à jour avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Contact non trouvé' })
  async updateMemberContact(@Param('id') id: string, @Body() body: unknown) {
    return await this.membersService.updateMemberContact(id, body);
  }

  @Delete(':id')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un contact membre' })
  @ApiParam({ name: 'id', description: 'ID du contact', example: 'uuid-contact-123' })
  @ApiResponse({ status: 204, description: 'Contact supprimé avec succès' })
  @ApiResponse({ status: 401, description: 'Non authentifié' })
  @ApiResponse({ status: 403, description: 'Permission refusée' })
  @ApiResponse({ status: 404, description: 'Contact non trouvé' })
  async deleteMemberContact(@Param('id') id: string) {
    await this.membersService.deleteMemberContact(id);
  }
}
