import { vi } from 'bun:test';
import { createStubbedStorageService, patchMethod } from '../../../../test/utils/bun-test-compat';
import { FinancialController } from '../financial.controller';
import { FinancialService } from '../financial.service';
import type { RequestWithUser } from '../helpers/financial-controller.helper';

export const defaultFinancialRequest: RequestWithUser = {};

export type FinancialMockFn = ReturnType<typeof vi.fn>;

export type FinancialServiceMocks = {
  getBudgets: FinancialMockFn;
  getBudgetById: FinancialMockFn;
  createBudget: FinancialMockFn;
  updateBudget: FinancialMockFn;
  deleteBudget: FinancialMockFn;
  getBudgetStats: FinancialMockFn;
  getExpenses: FinancialMockFn;
  getExpenseById: FinancialMockFn;
  createExpense: FinancialMockFn;
  updateExpense: FinancialMockFn;
  deleteExpense: FinancialMockFn;
  getExpenseStats: FinancialMockFn;
  getCategories: FinancialMockFn;
  createCategory: FinancialMockFn;
  updateCategory: FinancialMockFn;
  getForecasts: FinancialMockFn;
  createForecast: FinancialMockFn;
  updateForecast: FinancialMockFn;
  generateForecasts: FinancialMockFn;
  getFinancialKPIsExtended: FinancialMockFn;
  getFinancialComparison: FinancialMockFn;
  getFinancialReport: FinancialMockFn;
  getSubscriptionStats: FinancialMockFn;
  getSubscriptions: FinancialMockFn;
  getSubscriptionById: FinancialMockFn;
  createSubscription: FinancialMockFn;
  updateSubscription: FinancialMockFn;
  deleteSubscription: FinancialMockFn;
  getRevenueStats: FinancialMockFn;
  getRevenues: FinancialMockFn;
  getRevenueById: FinancialMockFn;
  createRevenue: FinancialMockFn;
  updateRevenue: FinancialMockFn;
  deleteRevenue: FinancialMockFn;
  getDashboardOverview: FinancialMockFn;
  getSubscriptionTypes: FinancialMockFn;
  getSubscriptionTypeById: FinancialMockFn;
  createSubscriptionType: FinancialMockFn;
  updateSubscriptionType: FinancialMockFn;
  deleteSubscriptionType: FinancialMockFn;
  getMembersBySubscriptionType: FinancialMockFn;
  assignSubscriptionToMember: FinancialMockFn;
  revokeSubscription: FinancialMockFn;
  renewSubscription: FinancialMockFn;
};

export type FinancialStorageMocks = {
  getBudgets: FinancialMockFn;
  getBudgetById: FinancialMockFn;
  createBudget: FinancialMockFn;
  updateBudget: FinancialMockFn;
  deleteBudget: FinancialMockFn;
  getBudgetStats: FinancialMockFn;
  getExpenses: FinancialMockFn;
  getExpenseById: FinancialMockFn;
  createExpense: FinancialMockFn;
  updateExpense: FinancialMockFn;
  deleteExpense: FinancialMockFn;
  getExpenseStats: FinancialMockFn;
  getFinancialCategories: FinancialMockFn;
  createCategory: FinancialMockFn;
  updateCategory: FinancialMockFn;
  getForecasts: FinancialMockFn;
  createForecast: FinancialMockFn;
  updateForecast: FinancialMockFn;
  generateForecasts: FinancialMockFn;
  getFinancialKPIsExtended: FinancialMockFn;
  getFinancialComparison: FinancialMockFn;
  getFinancialReport: FinancialMockFn;
  getSubscriptions: FinancialMockFn;
  getSubscriptionById: FinancialMockFn;
  createSubscriptionRecord: FinancialMockFn;
  updateSubscription: FinancialMockFn;
  deleteSubscription: FinancialMockFn;
  getSubscriptionStats: FinancialMockFn;
  getRevenues: FinancialMockFn;
  getRevenueById: FinancialMockFn;
  createRevenue: FinancialMockFn;
  updateRevenue: FinancialMockFn;
  deleteRevenue: FinancialMockFn;
  getRevenueStats: FinancialMockFn;
  getDashboardOverview: FinancialMockFn;
  getSubscriptionTypes: FinancialMockFn;
  getSubscriptionTypeById: FinancialMockFn;
  createSubscriptionType: FinancialMockFn;
  updateSubscriptionType: FinancialMockFn;
  deleteSubscriptionType: FinancialMockFn;
  getMembersBySubscriptionType: FinancialMockFn;
  assignSubscriptionToMember: FinancialMockFn;
  revokeSubscription: FinancialMockFn;
  renewSubscription: FinancialMockFn;
};

export function createFinancialControllerHarness(): {
  controller: FinancialController;
  service: FinancialService;
  mocks: FinancialServiceMocks;
} {
  const service = new FinancialService(createStubbedStorageService({}));
  const mocks: FinancialServiceMocks = {
    getBudgets: vi.fn(),
    getBudgetById: vi.fn(),
    createBudget: vi.fn(),
    updateBudget: vi.fn(),
    deleteBudget: vi.fn(),
    getBudgetStats: vi.fn(),
    getExpenses: vi.fn(),
    getExpenseById: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
    getExpenseStats: vi.fn(),
    getCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    getForecasts: vi.fn(),
    createForecast: vi.fn(),
    updateForecast: vi.fn(),
    generateForecasts: vi.fn(),
    getFinancialKPIsExtended: vi.fn(),
    getFinancialComparison: vi.fn(),
    getFinancialReport: vi.fn(),
    getSubscriptionStats: vi.fn(),
    getSubscriptions: vi.fn(),
    getSubscriptionById: vi.fn(),
    createSubscription: vi.fn(),
    updateSubscription: vi.fn(),
    deleteSubscription: vi.fn(),
    getRevenueStats: vi.fn(),
    getRevenues: vi.fn(),
    getRevenueById: vi.fn(),
    createRevenue: vi.fn(),
    updateRevenue: vi.fn(),
    deleteRevenue: vi.fn(),
    getDashboardOverview: vi.fn(),
    getSubscriptionTypes: vi.fn(),
    getSubscriptionTypeById: vi.fn(),
    createSubscriptionType: vi.fn(),
    updateSubscriptionType: vi.fn(),
    deleteSubscriptionType: vi.fn(),
    getMembersBySubscriptionType: vi.fn(),
    assignSubscriptionToMember: vi.fn(),
    revokeSubscription: vi.fn(),
    renewSubscription: vi.fn(),
  };

  for (const [key, fn] of Object.entries(mocks)) {
    patchMethod(service, key, fn);
  }

  return {
    controller: new FinancialController(service),
    service,
    mocks,
  };
}

export function createFinancialServiceHarness(): {
  service: FinancialService;
  storageMocks: FinancialStorageMocks;
} {
  const storageService = createStubbedStorageService({});
  const storageMocks: FinancialStorageMocks = {
    getBudgets: vi.fn(),
    getBudgetById: vi.fn(),
    createBudget: vi.fn(),
    updateBudget: vi.fn(),
    deleteBudget: vi.fn(),
    getBudgetStats: vi.fn(),
    getExpenses: vi.fn(),
    getExpenseById: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
    getExpenseStats: vi.fn(),
    getFinancialCategories: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    getForecasts: vi.fn(),
    createForecast: vi.fn(),
    updateForecast: vi.fn(),
    generateForecasts: vi.fn(),
    getFinancialKPIsExtended: vi.fn(),
    getFinancialComparison: vi.fn(),
    getFinancialReport: vi.fn(),
    getSubscriptions: vi.fn(),
    getSubscriptionById: vi.fn(),
    createSubscriptionRecord: vi.fn(),
    updateSubscription: vi.fn(),
    deleteSubscription: vi.fn(),
    getSubscriptionStats: vi.fn(),
    getRevenues: vi.fn(),
    getRevenueById: vi.fn(),
    createRevenue: vi.fn(),
    updateRevenue: vi.fn(),
    deleteRevenue: vi.fn(),
    getRevenueStats: vi.fn(),
    getDashboardOverview: vi.fn(),
    getSubscriptionTypes: vi.fn(),
    getSubscriptionTypeById: vi.fn(),
    createSubscriptionType: vi.fn(),
    updateSubscriptionType: vi.fn(),
    deleteSubscriptionType: vi.fn(),
    getMembersBySubscriptionType: vi.fn(),
    assignSubscriptionToMember: vi.fn(),
    revokeSubscription: vi.fn(),
    renewSubscription: vi.fn(),
  };

  for (const [key, fn] of Object.entries(storageMocks)) {
    patchMethod(storageService.instance, key, fn);
  }

  return {
    service: new FinancialService(storageService),
    storageMocks,
  };
}
