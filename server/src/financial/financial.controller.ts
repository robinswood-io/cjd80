import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { JwtAuthGuard } from '../auth/guards/auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { Permissions } from '../auth/decorators/permissions.decorator';
import {
  FINANCIAL_SWAGGER_SCHEMAS,
  type RequestWithUser,
  actorFromRequest,
  buildExpenseQuery,
  buildPeriodYearCategoryQuery,
  buildRevenueQuery,
  buildSubscriptionQuery,
  parseReportType,
  withActor,
  withSubscriptionId,
} from './helpers/financial-controller.helper';

@ApiTags('financial')
@ApiBearerAuth()
@Controller('api/admin/finance')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class FinancialController {
  constructor(private readonly financialService: FinancialService) {}

  @Get('budgets/stats')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les statistiques des budgets' })
  @ApiQuery({ name: 'period', required: false, example: 'Q1' })
  @ApiQuery({ name: 'year', required: false, example: '2026' })
  @ApiResponse({ status: 200, description: 'Statistiques des budgets' })
  async getBudgetStats(@Query('period') period?: string, @Query('year') year?: string) {
    return await this.financialService.getBudgetStats(period, year ? parseInt(year, 10) : undefined);
  }

  @Get('budgets')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir la liste des budgets avec filtres' })
  @ApiQuery({ name: 'period', required: false, example: 'Q1' })
  @ApiQuery({ name: 'year', required: false, example: '2026' })
  @ApiQuery({ name: 'category', required: false, example: 'events' })
  @ApiResponse({ status: 200, description: 'Liste des budgets' })
  async getBudgets(@Query('period') period?: string, @Query('year') year?: string, @Query('category') category?: string) {
    return await this.financialService.getBudgets(buildPeriodYearCategoryQuery(period, year, category));
  }

  @Get('budgets/:id')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir un budget par ID' })
  @ApiParam({ name: 'id', description: 'ID du budget' })
  async getBudgetById(@Param('id') id: string) {
    return await this.financialService.getBudgetById(id);
  }

  @Post('budgets')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer un nouveau budget' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createBudget })
  async createBudget(@Body() body: unknown, @Req() req: RequestWithUser) {
    return await this.financialService.createBudget(withActor(body, actorFromRequest(req)));
  }

  @Put('budgets/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour un budget' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateBudget })
  async updateBudget(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateBudget(id, body);
  }

  @Delete('budgets/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer un budget' })
  async deleteBudget(@Param('id') id: string) {
    return await this.financialService.deleteBudget(id);
  }

  @Get('expenses/stats')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les statistiques des dépenses' })
  async getExpenseStats(@Query('period') period?: string, @Query('year') year?: string) {
    return await this.financialService.getExpenseStats(period, year ? parseInt(year, 10) : undefined);
  }

  @Get('expenses')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir la liste des dépenses avec filtres' })
  async getExpenses(
    @Query('period') period?: string,
    @Query('year') year?: string,
    @Query('category') category?: string,
    @Query('budgetId') budgetId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return await this.financialService.getExpenses(buildExpenseQuery(period, year, category, budgetId, startDate, endDate));
  }

  @Get('expenses/:id')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir une dépense par ID' })
  async getExpenseById(@Param('id') id: string) {
    return await this.financialService.getExpenseById(id);
  }

  @Post('expenses')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer une nouvelle dépense' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createExpense })
  async createExpense(@Body() body: unknown, @Req() req: RequestWithUser) {
    return await this.financialService.createExpense(withActor(body, actorFromRequest(req)));
  }

  @Put('expenses/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour une dépense' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateExpense })
  async updateExpense(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateExpense(id, body);
  }

  @Delete('expenses/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer une dépense' })
  async deleteExpense(@Param('id') id: string) {
    return await this.financialService.deleteExpense(id);
  }

  @Get('categories')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les catégories financières' })
  async getCategories(@Query('type') type?: string) {
    return await this.financialService.getCategories(type);
  }

  @Post('categories')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer une catégorie financière' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createCategory })
  async createCategory(@Body() body: unknown) {
    return await this.financialService.createCategory(body);
  }

  @Put('categories/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour une catégorie financière' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateCategory })
  async updateCategory(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateCategory(id, body);
  }

  @Get('forecasts')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les prévisions financières' })
  async getForecasts(@Query('period') period?: string, @Query('year') year?: string, @Query('category') category?: string) {
    return await this.financialService.getForecasts(buildPeriodYearCategoryQuery(period, year, category));
  }

  @Post('forecasts')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer une prévision financière' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createForecast })
  async createForecast(@Body() body: unknown, @Req() req: RequestWithUser) {
    return await this.financialService.createForecast(withActor(body, actorFromRequest(req)));
  }

  @Put('forecasts/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour une prévision financière' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateForecast })
  async updateForecast(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateForecast(id, body);
  }

  @Post('forecasts/generate')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Générer automatiquement les prévisions pour une période' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.generateForecasts })
  async generateForecasts(@Body() body: { period: string; year: number }) {
    if (!body.period || !body.year) throw new BadRequestException('period et year sont requis');
    return await this.financialService.generateForecasts(body.period, body.year);
  }

  @Get('kpis/extended')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les KPIs financiers étendus' })
  async getFinancialKPIsExtended(@Query('period') period?: string, @Query('year') year?: string) {
    return await this.financialService.getFinancialKPIsExtended(period, year ? parseInt(year, 10) : undefined);
  }

  @Get('comparison')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Comparer deux périodes financières' })
  async getFinancialComparison(
    @Query('period1') period1?: string,
    @Query('year1') year1?: string,
    @Query('period2') period2?: string,
    @Query('year2') year2?: string,
  ) {
    if (!period1 || !year1 || !period2 || !year2) {
      throw new BadRequestException('period1, year1, period2, year2 sont requis');
    }
    return await this.financialService.getFinancialComparison(period1, parseInt(year1, 10), period2, parseInt(year2, 10));
  }

  @Get('reports/:type')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Générer un rapport financier' })
  async getFinancialReport(@Param('type') type: string, @Query('period') period?: string, @Query('year') year?: string) {
    const reportType = parseReportType(type);
    if (!period || !year) throw new BadRequestException('period et year sont requis');
    return await this.financialService.getFinancialReport(reportType, parseInt(period, 10), parseInt(year, 10));
  }

  @Get('subscriptions/stats')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les statistiques des cotisations' })
  async getSubscriptionStats(@Query('year') year?: string) {
    return await this.financialService.getSubscriptionStats(year ? parseInt(year, 10) : undefined);
  }

  @Get('subscriptions')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir la liste des cotisations avec filtres' })
  async getSubscriptions(@Query('year') year?: string, @Query('status') status?: string, @Query('memberEmail') memberEmail?: string) {
    return await this.financialService.getSubscriptions(buildSubscriptionQuery(year, status, memberEmail));
  }

  @Get('subscriptions/:id')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir une cotisation par ID' })
  async getSubscriptionById(@Param('id') id: string) {
    return await this.financialService.getSubscriptionById(id);
  }

  @Post('subscriptions')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer une nouvelle cotisation' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createSubscription })
  async createSubscription(@Body() body: unknown, @Req() req: RequestWithUser) {
    return await this.financialService.createSubscription(withActor(body, actorFromRequest(req)));
  }

  @Put('subscriptions/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour une cotisation' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateSubscription })
  async updateSubscription(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateSubscription(id, body);
  }

  @Delete('subscriptions/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer une cotisation' })
  async deleteSubscription(@Param('id') id: string) {
    return await this.financialService.deleteSubscription(id);
  }

  @Get('revenues/stats')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les statistiques des revenus' })
  async getRevenueStats(@Query('year') year?: string) {
    return await this.financialService.getRevenueStats(year ? parseInt(year, 10) : undefined);
  }

  @Get('revenues')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir la liste des revenus avec filtres' })
  async getRevenues(@Query('year') year?: string, @Query('type') type?: string, @Query('categoryId') categoryId?: string) {
    return await this.financialService.getRevenues(buildRevenueQuery(year, type, categoryId));
  }

  @Get('revenues/:id')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir un revenu par ID' })
  async getRevenueById(@Param('id') id: string) {
    return await this.financialService.getRevenueById(id);
  }

  @Post('revenues')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer un nouveau revenu' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createRevenue })
  async createRevenue(@Body() body: unknown, @Req() req: RequestWithUser) {
    return await this.financialService.createRevenue(withActor(body, actorFromRequest(req)));
  }

  @Put('revenues/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour un revenu' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateRevenue })
  async updateRevenue(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateRevenue(id, body);
  }

  @Delete('revenues/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer un revenu' })
  async deleteRevenue(@Param('id') id: string) {
    return await this.financialService.deleteRevenue(id);
  }

  @Get('dashboard/overview')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir une vue d\'ensemble du tableau de bord financier' })
  async getDashboardOverview(@Query('year') year?: string) {
    return await this.financialService.getDashboardOverview(year ? parseInt(year, 10) : undefined);
  }

  @Get('subscription-types')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir tous les types de cotisations' })
  async getSubscriptionTypes(@Query('includeInactive') includeInactive?: string) {
    return await this.financialService.getSubscriptionTypes(includeInactive === 'true');
  }

  @Get('subscription-types/:id')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir un type de cotisation par ID' })
  async getSubscriptionTypeById(@Param('id') id: string) {
    return await this.financialService.getSubscriptionTypeById(id);
  }

  @Post('subscription-types')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Créer un type de cotisation' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.createSubscriptionType })
  async createSubscriptionType(@Body() body: unknown) {
    return await this.financialService.createSubscriptionType(body);
  }

  @Put('subscription-types/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Mettre à jour un type de cotisation' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.updateSubscriptionType })
  async updateSubscriptionType(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.updateSubscriptionType(id, body);
  }

  @Delete('subscription-types/:id')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Supprimer un type de cotisation' })
  async deleteSubscriptionType(@Param('id') id: string) {
    return await this.financialService.deleteSubscriptionType(id);
  }

  @Get('subscription-types/:id/members')
  @Permissions('admin.view')
  @ApiOperation({ summary: 'Obtenir les membres avec un type de cotisation spécifique' })
  async getMembersBySubscriptionType(@Param('id') id: string) {
    return await this.financialService.getMembersBySubscriptionType(id);
  }

  @Post('subscriptions/assign')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Attribuer une cotisation à un membre' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.assignSubscription })
  async assignSubscription(@Body() body: unknown, @Req() req: RequestWithUser) {
    return await this.financialService.assignSubscriptionToMember(withActor(body, actorFromRequest(req)));
  }

  @Delete('subscriptions/:id/revoke')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Révoquer une cotisation' })
  async revokeSubscription(@Param('id') id: string) {
    return await this.financialService.revokeSubscription(id);
  }

  @Post('subscriptions/:id/renew')
  @Permissions('admin.manage')
  @ApiOperation({ summary: 'Renouveler une cotisation' })
  @ApiBody({ schema: FINANCIAL_SWAGGER_SCHEMAS.renewSubscription })
  async renewSubscription(@Param('id') id: string, @Body() body: unknown) {
    return await this.financialService.renewSubscription(withSubscriptionId(body, id));
  }
}
