import { BadRequestException } from '@nestjs/common';

export type RequestWithUser = { user?: { email?: string; role?: string } };

export function actorFromRequest(req?: RequestWithUser): string {
  return req?.user?.email || req?.user?.role || 'admin@komuno.org';
}

export function withActor(body: unknown, actor: string): Record<string, unknown> {
  const payload = typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {};
  return { ...payload, createdBy: actor, assignedBy: actor };
}

export function withSubscriptionId(body: unknown, id: string): Record<string, unknown> {
  const payload = typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {};
  return { ...payload, subscriptionId: parseInt(id, 10) };
}

const REPORT_TYPES = ['monthly', 'quarterly', 'yearly'] as const;

export function parseReportType(type: string): 'monthly' | 'quarterly' | 'yearly' {
  const matched = REPORT_TYPES.find((item) => item === type);
  if (!matched) throw new BadRequestException('type doit être monthly, quarterly ou yearly');
  return matched;
}

export function buildPeriodYearCategoryQuery(period?: string, year?: string, category?: string) {
  return {
    ...(period ? { period } : {}),
    ...(year ? { year: parseInt(year, 10) } : {}),
    ...(category ? { category } : {}),
  };
}

export function buildExpenseQuery(
  period?: string,
  year?: string,
  category?: string,
  budgetId?: string,
  startDate?: string,
  endDate?: string,
) {
  return {
    ...buildPeriodYearCategoryQuery(period, year, category),
    ...(budgetId ? { budgetId } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };
}

export function buildSubscriptionQuery(year?: string, status?: string, memberEmail?: string) {
  return {
    ...(year ? { year: parseInt(year, 10) } : {}),
    ...(status ? { status } : {}),
    ...(memberEmail ? { memberEmail } : {}),
  };
}

export function buildRevenueQuery(year?: string, type?: string, categoryId?: string) {
  return {
    ...(year ? { year: parseInt(year, 10) } : {}),
    ...(type ? { type } : {}),
    ...(categoryId ? { categoryId } : {}),
  };
}

export const FINANCIAL_SWAGGER_SCHEMAS = {
  createBudget: {
    type: 'object',
    properties: {
      name: { type: 'string', example: 'Budget Événements Q1' },
      category: { type: 'string', example: 'events' },
      amountInCents: { type: 'number', example: 1000000, description: 'Montant en centimes' },
      period: { type: 'string', example: 'Q1' },
      year: { type: 'number', example: 2026 },
    },
    required: ['name', 'category', 'amountInCents', 'period', 'year'],
  },
  updateBudget: {
    type: 'object',
    properties: {
      name: { type: 'string', example: 'Budget Événements Q1 - Mis à jour' },
      amountInCents: { type: 'number', example: 1200000 },
      category: { type: 'string', example: 'events' },
    },
  },
  createExpense: {
    type: 'object',
    properties: {
      description: { type: 'string', example: 'Location salle conférence' },
      amountInCents: { type: 'number', example: 50000 },
      category: { type: 'string', example: 'events' },
      budgetId: { type: 'string', example: 'uuid-budget-123' },
      date: { type: 'string', format: 'date', example: '2026-01-15' },
      vendor: { type: 'string', example: 'Salle des Fêtes' },
    },
    required: ['description', 'amountInCents', 'category', 'date'],
  },
  updateExpense: {
    type: 'object',
    properties: {
      description: { type: 'string' },
      amountInCents: { type: 'number' },
      category: { type: 'string' },
      date: { type: 'string', format: 'date' },
      vendor: { type: 'string' },
    },
  },
  createCategory: {
    type: 'object',
    properties: {
      name: { type: 'string', example: 'Marketing' },
      type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
      description: { type: 'string', example: 'Dépenses marketing et communication' },
    },
    required: ['name', 'type'],
  },
  updateCategory: {
    type: 'object',
    properties: { name: { type: 'string' }, description: { type: 'string' } },
  },
  createForecast: {
    type: 'object',
    properties: {
      category: { type: 'string', example: 'events' },
      period: { type: 'string', example: 'Q2' },
      year: { type: 'number', example: 2026 },
      expectedAmountInCents: { type: 'number', example: 800000 },
      notes: { type: 'string', example: 'Prévision événements printemps' },
    },
    required: ['category', 'period', 'year', 'expectedAmountInCents'],
  },
  updateForecast: {
    type: 'object',
    properties: { expectedAmountInCents: { type: 'number' }, notes: { type: 'string' } },
  },
  generateForecasts: {
    type: 'object',
    properties: {
      period: { type: 'string', example: 'Q2', description: 'Période cible' },
      year: { type: 'number', example: 2026, description: 'Année cible' },
    },
    required: ['period', 'year'],
  },
  createSubscription: {
    type: 'object',
    properties: {
      memberEmail: { type: 'string', format: 'email', example: 'membre@example.com' },
      amountInCents: { type: 'number', example: 5000 },
      startDate: { type: 'string', format: 'date', example: '2026-01-01' },
      endDate: { type: 'string', format: 'date', example: '2026-12-31' },
      subscriptionType: { type: 'string', enum: ['monthly', 'quarterly', 'yearly'], example: 'yearly' },
      status: { type: 'string', enum: ['active', 'expired', 'cancelled'], example: 'active' },
      paymentMethod: { type: 'string', example: 'bank_transfer' },
    },
    required: ['memberEmail', 'amountInCents', 'startDate', 'endDate', 'subscriptionType'],
  },
  updateSubscription: {
    type: 'object',
    properties: {
      amountInCents: { type: 'number' },
      startDate: { type: 'string', format: 'date' },
      endDate: { type: 'string', format: 'date' },
      status: { type: 'string', enum: ['active', 'expired', 'cancelled'] },
      paymentMethod: { type: 'string' },
    },
  },
  createRevenue: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: ['donation', 'grant', 'sponsorship', 'other'], example: 'donation' },
      description: { type: 'string', example: 'Don anonyme' },
      amountInCents: { type: 'number', example: 10000 },
      revenueDate: { type: 'string', format: 'date', example: '2026-01-15' },
      memberEmail: { type: 'string', format: 'email', example: 'donateur@example.com' },
      patronId: { type: 'string', example: 'uuid-patron-123' },
      paymentMethod: { type: 'string', example: 'bank_transfer' },
      status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'], example: 'confirmed' },
      receiptUrl: { type: 'string', format: 'uri' },
      notes: { type: 'string' },
      createdBy: { type: 'string', format: 'email', example: 'admin@example.com' },
    },
    required: ['type', 'description', 'amountInCents', 'revenueDate', 'createdBy'],
  },
  updateRevenue: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: ['donation', 'grant', 'sponsorship', 'other'] },
      description: { type: 'string' },
      amountInCents: { type: 'number' },
      revenueDate: { type: 'string', format: 'date' },
      status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] },
      notes: { type: 'string' },
    },
  },
  createSubscriptionType: {
    type: 'object',
    properties: {
      name: { type: 'string', example: 'Cotisation Mensuelle Standard' },
      description: { type: 'string' },
      amountInCents: { type: 'number', example: 5000 },
      durationType: { type: 'string', enum: ['monthly', 'quarterly', 'yearly'], example: 'monthly' },
      isActive: { type: 'boolean', example: true },
    },
    required: ['name', 'amountInCents', 'durationType'],
  },
  updateSubscriptionType: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      description: { type: 'string' },
      amountInCents: { type: 'number' },
      durationType: { type: 'string', enum: ['monthly', 'quarterly', 'yearly'] },
      isActive: { type: 'boolean' },
    },
  },
  assignSubscription: {
    type: 'object',
    properties: {
      memberName: { type: 'string', example: 'Jean Dupont' },
      memberEmail: { type: 'string', format: 'email', example: 'jean.dupont@example.com' },
      subscriptionTypeId: { type: 'string', example: 'uuid-type-123' },
      startDate: { type: 'string', format: 'date', example: '2026-01-01' },
      paymentMethod: { type: 'string', example: 'bank_transfer' },
      notes: { type: 'string', example: 'Première cotisation' },
    },
    required: ['memberName', 'memberEmail', 'subscriptionTypeId', 'startDate'],
  },
  renewSubscription: {
    type: 'object',
    properties: {
      paymentMethod: { type: 'string', example: 'bank_transfer' },
      notes: { type: 'string', example: 'Renouvellement automatique' },
    },
  },
};
