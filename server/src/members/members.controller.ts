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
import {
  BULK_EMAILS_SCHEMA,
  BULK_SUBSCRIPTION_BODY_SCHEMA,
  CREATE_MEMBER_BODY_SCHEMA,
  PROPOSE_MEMBER_BODY_SCHEMA,
} from './helpers/members-swagger';

export {
  AdminMemberTagsController,
  AdminMemberTasksController,
  AdminMemberRelationsController,
  AdminMemberContactsController,
} from './members-crm.controller';
export { AdminMemberGroupsController } from './members-groups.controller';

@ApiTags('members')
@Controller('api/members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Post('propose')
  @ApiOperation({ summary: 'Proposer un nouveau membre (publique)' })
  @ApiBody({ schema: PROPOSE_MEMBER_BODY_SCHEMA })
  @ApiResponse({ status: 201, description: 'Membre proposé avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  async proposeMember(@Body() body: unknown) {
    return await this.membersService.proposeMember(body);
  }
}

@ApiTags('members')
@ApiBearerAuth()
@Controller('api/admin/members')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AdminMembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get()
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir la liste des membres avec filtres et pagination' })
  @ApiQuery({ name: 'page', required: false, description: 'Numéro de page', example: 1 })
  @ApiQuery({ name: 'limit', required: false, description: 'Nombre de membres par page', example: 20 })
  @ApiQuery({ name: 'status', required: false, description: 'Filtrer par statut', example: 'active' })
  @ApiQuery({ name: 'search', required: false, description: 'Recherche par nom ou email', example: 'dupont' })
  @ApiQuery({ name: 'score', required: false, enum: ['high', 'medium', 'low'] })
  @ApiQuery({ name: 'activity', required: false, enum: ['recent', 'inactive'] })
  @ApiQuery({ name: 'prospectionStatus', required: false, enum: ['Qualification', 'R1', 'R2', 'Contractualisation', 'Hors cible', 'En réflexion', 'Refusé', 'Signé'] })
  @ApiQuery({ name: 'city', required: false, example: 'Amiens' })
  @ApiQuery({ name: 'department', required: false, example: '80' })
  @ApiQuery({ name: 'assignedTo', required: false, example: 'delegue@example.com' })
  @ApiQuery({ name: 'onlyProspects', required: false, type: 'boolean' })
  @ApiQuery({ name: 'excludeProspects', required: false, type: 'boolean' })
  @ApiResponse({ status: 200, description: 'Liste des membres avec pagination' })
  async getMembers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('score') score?: 'high' | 'medium' | 'low',
    @Query('activity') activity?: 'recent' | 'inactive',
    @Query('prospectionStatus') prospectionStatus?: string,
    @Query('city') city?: string,
    @Query('department') department?: string,
    @Query('assignedTo') assignedTo?: string,
    @Query('onlyProspects') onlyProspects?: string,
    @Query('excludeProspects') excludeProspects?: string,
    @Query('cursor') cursor?: string,
    @Query('projection') projection?: 'list' | 'directory' | 'kanban' | 'export',
  ) {
    const pageNum = parseInt(page || '1', 10);
    const limitNum = parseInt(limit || '20', 10);
    return await this.membersService.getMembers(
      pageNum, limitNum, status, search, score, activity, prospectionStatus, city, department, assignedTo,
      onlyProspects === 'true', excludeProspects === 'true',
      {
        ...(cursor !== undefined ? { cursor } : {}),
        ...(projection !== undefined ? { projection } : {}),
      },
    );
  }

  @Get('search')
  @Permissions('admin.view')
  async searchDirectory(@Query('search') search = '', @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    return this.membersService.searchDirectory(search, cursor, Math.min(parseInt(limit || '20', 10) || 20, 20));
  }

  @Get('stats')
  @Permissions('admin.view')
  async getMemberStats() { return this.membersService.getMemberStats(); }

  @Post('export')
  @Permissions('admin.view')
  @HttpCode(HttpStatus.OK)
  async exportMembers(@Body() filters: Record<string, unknown>, @User() user: { email: string }) {
    return this.membersService.exportMembers(filters, user.email);
  }

  @Post('erasure')
  @Permissions('admin.manage')
  @HttpCode(HttpStatus.OK)
  async requestErasure(@Body() body: { email?: string; confirm?: boolean; requestReference?: string }, @User() user: { email: string }) {
    if (!body.email) throw new BadRequestException('Email requis');
    return this.membersService.requestErasure(body.email, user.email, body);
  }

  @Post()
  @Permissions('admin.manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Créer un nouveau membre' })
  @ApiBody({ schema: CREATE_MEMBER_BODY_SCHEMA })
  @ApiResponse({ status: 201, description: 'Membre créé avec succès' })
  async createMember(@Body() body: unknown, @User() user: { email: string }) {
    return await this.membersService.createMember(body, user.email);
  }

  @Patch('bulk-status')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour le statut de plusieurs membres en masse' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        emails: { type: 'array', items: { type: 'string', format: 'email' }, example: ['a@b.com', 'c@d.com'] },
        status: { type: 'string', example: 'active' },
      },
      required: ['emails', 'status'],
    },
  })
  async bulkUpdateStatus(@Body() body: { emails: string[]; status: string }) {
    const { emails, status } = body;
    if (!Array.isArray(emails) || emails.length === 0) throw new BadRequestException('emails doit être un tableau non vide');
    return await this.membersService.bulkUpdateStatus(emails, status);
  }

  @Post('bulk-tag')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Assigner un tag à plusieurs membres en masse' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        emails: { type: 'array', items: { type: 'string', format: 'email' } },
        tagId: { type: 'string', example: 'uuid-tag-123' },
      },
      required: ['emails', 'tagId'],
    },
  })
  async bulkAssignTag(@Body() body: { emails: string[]; tagId: string }) {
    const { emails, tagId } = body;
    if (!Array.isArray(emails) || emails.length === 0) throw new BadRequestException('emails doit être un tableau non vide');
    return await this.membersService.bulkAssignTag(emails, tagId);
  }

  @Post('bulk-delete')
  @Permissions('admin.manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supprimer plusieurs membres en masse' })
  @ApiBody({ schema: BULK_EMAILS_SCHEMA })
  async bulkDelete(@Body() body: { emails: string[] }) {
    const { emails } = body;
    if (!Array.isArray(emails) || emails.length === 0) throw new BadRequestException('emails doit être un tableau non vide');
    return await this.membersService.bulkDelete(emails);
  }

  @Post('bulk-subscription')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Assigner une cotisation à plusieurs membres en masse' })
  @ApiBody({ schema: BULK_SUBSCRIPTION_BODY_SCHEMA })
  async bulkAssignSubscription(
    @Body() body: { emails: string[]; subscriptionTypeId: string; startDate: string; paymentMethod?: string },
    @User() user: { email: string },
  ) {
    const { emails, subscriptionTypeId, startDate, paymentMethod } = body;
    if (!Array.isArray(emails) || emails.length === 0) throw new BadRequestException('emails doit être un tableau non vide');
    return await this.membersService.bulkAssignSubscription(emails, subscriptionTypeId, startDate, paymentMethod, user.email);
  }

  @Get(':email')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir un membre par email' })
  @ApiParam({ name: 'email', description: 'Email du membre', example: 'jean.dupont@example.com' })
  async getMemberByEmail(@Param('email') email: string) {
    return await this.membersService.getMemberByEmail(email);
  }

  @Get(':email/activities')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir l\'historique d\'activité d\'un membre' })
  async getMemberActivities(@Param('email') email: string) {
    return await this.membersService.getMemberActivities(email);
  }

  @Get(':email/details')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les détails complets d\'un membre' })
  async getMemberDetails(@Param('email') email: string) {
    return await this.membersService.getMemberDetails(email);
  }

  @Get(':email/ownership-history')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Historique des créateurs et responsables d\'un membre' })
  async getMemberOwnershipHistory(@Param('email') email: string) {
    return await this.membersService.getMemberOwnershipHistory(email);
  }

  @Patch(':email/assign')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Attribuer un membre à un admin responsable' })
  async assignMember(@Param('email') email: string, @Body() body: unknown, @User() user: { email: string }) {
    return await this.membersService.assignMember(email, body, user.email);
  }

  @Patch(':email')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Mettre à jour les informations d\'un membre' })
  async updateMember(@Param('email') email: string, @Body() body: unknown, @User() user: { email: string }) {
    return await this.membersService.updateMember(email, body, user.email);
  }

  @Delete(':email')
  @Permissions('admin.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un membre (nécessite permission admin.manage)' })
  async deleteMember(@Param('email') email: string, @User() user: { email: string }) {
    await this.membersService.requestErasure(email, user.email, { confirm: true, requestReference: `admin-delete:${email}` });
  }

  @Get(':email/subscriptions')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les souscriptions d\'un membre' })
  async getMemberSubscriptions(@Param('email') email: string) {
    return await this.membersService.getMemberSubscriptions(email);
  }

  @Post(':email/subscriptions')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer une souscription pour un membre' })
  async createMemberSubscription(@Param('email') email: string, @Body() body: unknown) {
    return await this.membersService.createMemberSubscription(email, body);
  }

  @Get(':email/tags')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les tags d\'un membre' })
  async getMemberTags(@Param('email') email: string) {
    return await this.membersService.getMemberTags(email);
  }

  @Post(':email/tags')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Assigner un tag à un membre' })
  async assignTagToMember(@Param('email') email: string, @Body() body: unknown, @User() user: { email?: string }) {
    return await this.membersService.assignTagToMember(email, body, user.email);
  }

  @Delete(':email/tags/:tagId')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Retirer un tag d\'un membre' })
  async removeTagFromMember(@Param('email') email: string, @Param('tagId') tagId: string) {
    await this.membersService.removeTagFromMember(email, tagId);
  }

  @Get(':email/tasks')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les tâches d\'un membre' })
  async getMemberTasks(@Param('email') email: string) {
    return await this.membersService.getMemberTasks(email);
  }

  @Post(':email/tasks')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer une tâche pour un membre' })
  async createMemberTask(@Param('email') email: string, @Body() body: unknown, @User() user: { email?: string }) {
    return await this.membersService.createMemberTask(email, body, user.email);
  }

  @Get(':email/relations')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les relations d\'un membre' })
  async getMemberRelations(@Param('email') email: string) {
    return await this.membersService.getMemberRelations(email);
  }

  @Post(':email/relations')
  @Permissions('admin.edit')
  @ApiOperation({ summary: 'Créer une relation pour un membre' })
  async createMemberRelation(@Param('email') email: string, @Body() body: unknown, @User() user: { email?: string }) {
    return await this.membersService.createMemberRelation(email, body, user.email);
  }

  @Get(':email/contacts')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir l\'historique des interactions d\'un membre' })
  async getMemberContacts(@Param('email') email: string) {
    return await this.membersService.getMemberContacts(email);
  }

  @Post(':email/contacts')
  @Permissions('admin.edit')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Créer une interaction pour un membre' })
  async createMemberContact(@Param('email') email: string, @Body() body: unknown, @User() user: { email: string }) {
    return await this.membersService.createMemberContact(email, body, user.email);
  }
}
