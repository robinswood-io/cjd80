import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  asRecord,
  expectRejection,
  restorePatchedMethods,
} from '../../../../test/utils/bun-test-compat';
import type { FinancialService } from '../financial.service';
import {
  createFinancialServiceHarness,
  type FinancialStorageMocks,
} from './financial-test-helpers';

describe('FinancialService (Part 2 - KPIs, Subscriptions, Revenues, Error Branches)', () => {
  let service: FinancialService;
  let storageMocks: FinancialStorageMocks;

  beforeEach(() => {
    const harness = createFinancialServiceHarness();
    service = harness.service;
    storageMocks = harness.storageMocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('KPIs and Reports', () => {
    describe('getFinancialKPIsExtended', () => {
      it('should return extended financial KPIs', async () => {
        const mockKPIs = {
          totalIncome: 1000000,
          totalExpenses: 600000,
          netProfit: 400000,
          profitMargin: 40,
          budgetUtilization: 60,
        };

        storageMocks.getFinancialKPIsExtended.mockResolvedValue({
          success: true,
          data: mockKPIs,
        });

        const result = await service.getFinancialKPIsExtended('Q1', 2026);
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['netProfit']).toBe(400000);
      });
    });

    describe('getFinancialComparison', () => {
      it('should compare two periods', async () => {
        const mockComparison = {
          period1: { expenses: 500000, budget: 800000 },
          period2: { expenses: 600000, budget: 800000 },
          variance: 100000,
          percentChange: 20,
        };

        storageMocks.getFinancialComparison.mockResolvedValue({
          success: true,
          data: mockComparison,
        });

        const result = await service.getFinancialComparison('Q1', 2025, 'Q1', 2026);
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['percentChange']).toBe(20);
      });
    });

    describe('getFinancialReport', () => {
      it('should generate monthly report', async () => {
        const mockReport = {
          type: 'monthly',
          period: 1,
          year: 2026,
          totalExpenses: 50000,
          totalIncome: 100000,
        };

        storageMocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: mockReport,
        });

        const result = await service.getFinancialReport('monthly', 1, 2026);
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['type']).toBe('monthly');
      });

      it('should generate quarterly report', async () => {
        const mockReport = {
          type: 'quarterly',
          period: 1,
          year: 2026,
          totalExpenses: 150000,
        };

        storageMocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: mockReport,
        });

        const result = await service.getFinancialReport('quarterly', 1, 2026);
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['type']).toBe('quarterly');
      });

      it('should generate yearly report', async () => {
        const mockReport = {
          type: 'yearly',
          period: 1,
          year: 2026,
          totalExpenses: 600000,
        };

        storageMocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: mockReport,
        });

        const result = await service.getFinancialReport('yearly', 1, 2026);
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['type']).toBe('yearly');
      });
    });
  });

  describe('Error branches and fallback messages', () => {
    it('should throw BadRequestException with "Unknown error" when no error object is provided', async () => {
      storageMocks.getBudgets.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        service.getBudgets({ period: 'quarter', year: 2026 }),
        'Unknown error',
      );
    });

    it('should throw NotFoundException with "Unknown error" when no error object is provided', async () => {
      storageMocks.getBudgetById.mockResolvedValue({
        success: false,
      });

      await expectRejection(service.getBudgetById('missing-budget'), 'Unknown error');
    });
  });

  describe('Subscriptions', () => {
    const validSubscription = {
      memberEmail: 'member@example.com',
      amountInCents: 15000,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      subscriptionType: 'yearly',
      paymentMethod: 'card',
      status: 'active',
    };

    it('should get subscriptions with filters', async () => {
      const options = { year: 2026, status: 'active', memberEmail: 'member@example.com' };
      storageMocks.getSubscriptions.mockResolvedValue({
        success: true,
        data: [{ id: 1, ...validSubscription }],
      });

      const result = await service.getSubscriptions(options);
      expect(storageMocks.getSubscriptions).toHaveBeenCalledWith(options);
      expect(result.success).toBe(true);
    });

    it('should throw BadRequestException when getSubscriptions fails', async () => {
      storageMocks.getSubscriptions.mockResolvedValue({
        success: false,
        error: new Error('subscription read failed'),
      });

      await expectRejection(service.getSubscriptions(), BadRequestException);
    });

    it('should get subscription by id', async () => {
      storageMocks.getSubscriptionById.mockResolvedValue({
        success: true,
        data: { id: 1, ...validSubscription },
      });

      const result = await service.getSubscriptionById('1');
      expect(result.success).toBe(true);
      expect(result.data?.id).toBe(1);
    });

    it('should throw NotFoundException when getSubscriptionById fails', async () => {
      storageMocks.getSubscriptionById.mockResolvedValue({
        success: false,
        error: new Error('not found'),
      });

      await expectRejection(service.getSubscriptionById('404'), NotFoundException);
    });

    it('should create subscription for valid payload', async () => {
      storageMocks.createSubscriptionRecord.mockResolvedValue({
        success: true,
        data: { id: 2, ...validSubscription },
      });

      const result = await service.createSubscription(validSubscription);
      expect(result.success).toBe(true);
      expect(result.data.id).toBe(2);
    });

    it('should throw BadRequestException for invalid subscription payload', async () => {
      await expectRejection(
        service.createSubscription({
          memberEmail: 'invalid-email',
          amountInCents: -1,
        }),
        BadRequestException,
      );
    });

    it('should update subscription for valid payload', async () => {
      storageMocks.updateSubscription.mockResolvedValue({
        success: true,
        data: { id: 2, status: 'cancelled' },
      });

      const result = await service.updateSubscription('2', { status: 'cancelled' });
      expect(result.success).toBe(true);
      expect(storageMocks.updateSubscription).toHaveBeenCalledWith('2', { status: 'cancelled' });
    });

    it('should delete subscription', async () => {
      storageMocks.deleteSubscription.mockResolvedValue({
        success: true,
      });

      const result = await service.deleteSubscription('2');
      expect(result).toEqual({ success: true });
    });

    it('should throw NotFoundException when deleteSubscription fails', async () => {
      storageMocks.deleteSubscription.mockResolvedValue({
        success: false,
        error: new Error('missing subscription'),
      });

      await expectRejection(service.deleteSubscription('404'), NotFoundException);
    });

    it('should get subscription stats', async () => {
      storageMocks.getSubscriptionStats.mockResolvedValue({
        success: true,
        data: { total: 10, active: 7, expired: 2, cancelled: 1 },
      });

      const result = await service.getSubscriptionStats(2026);
      expect(result.success).toBe(true);
      expect(asRecord(result.data)['active']).toBe(7);
    });
  });

  describe('Revenues and dashboard', () => {
    const validRevenue = {
      type: 'donation',
      description: 'Annual contribution',
      amountInCents: 50000,
      revenueDate: '2026-03-01',
      memberEmail: 'member@example.com',
      status: 'confirmed',
      createdBy: 'admin@example.com',
    };

    it('should get revenues and pass options', async () => {
      const options = { year: 2026, type: 'donation', categoryId: 'c1' };
      storageMocks.getRevenues.mockResolvedValue({
        success: true,
        data: [{ id: 'r1', ...validRevenue }],
      });

      const result = await service.getRevenues(options);
      expect(storageMocks.getRevenues).toHaveBeenCalledWith(options);
      expect(result.success).toBe(true);
    });

    it('should throw BadRequestException when getRevenues fails', async () => {
      storageMocks.getRevenues.mockResolvedValue({
        success: false,
        error: new Error('failed to read revenues'),
      });

      await expectRejection(service.getRevenues(), BadRequestException);
    });

    it('should create revenue for valid payload', async () => {
      storageMocks.createRevenue.mockResolvedValue({
        success: true,
        data: { id: 'r1', ...validRevenue },
      });

      const result = await service.createRevenue(validRevenue);
      expect(result.success).toBe(true);
      expect(storageMocks.createRevenue).toHaveBeenCalledWith(validRevenue);
    });

    it('should update revenue for valid payload', async () => {
      storageMocks.updateRevenue.mockResolvedValue({
        success: true,
        data: { id: 'r1', status: 'cancelled' },
      });

      const result = await service.updateRevenue('r1', { status: 'cancelled' });
      expect(result.success).toBe(true);
      expect(storageMocks.updateRevenue).toHaveBeenCalledWith('r1', { status: 'cancelled' });
    });

    it('should delete revenue', async () => {
      storageMocks.deleteRevenue.mockResolvedValue({
        success: true,
      });

      const deleted = await service.deleteRevenue('r1');

      expect(deleted.success).toBe(true);
    });

    it('should throw NotFoundException for missing revenue', async () => {
      storageMocks.getRevenueById.mockResolvedValue({
        success: false,
        error: new Error('missing revenue'),
      });

      await expectRejection(service.getRevenueById('missing'), NotFoundException);
    });

    it('should get revenue stats and dashboard overview', async () => {
      storageMocks.getRevenueStats.mockResolvedValue({
        success: true,
        data: { total: 500000, confirmed: 420000, pending: 80000 },
      });
      storageMocks.getDashboardOverview.mockResolvedValue({
        success: true,
        data: { revenue: 500000, expenses: 320000, margin: 180000 },
      });

      const stats = await service.getRevenueStats(2026);
      const dashboard = await service.getDashboardOverview(2026);

      expect(stats.success).toBe(true);
      expect(dashboard.success).toBe(true);
      expect(asRecord(dashboard.data)['margin']).toBe(180000);
    });
  });

  describe('Subscription types and assignments', () => {
    it('should call getSubscriptionTypes with default false and explicit true', async () => {
      storageMocks.getSubscriptionTypes.mockResolvedValue({
        success: true,
        data: [],
      });

      await service.getSubscriptionTypes();
      await service.getSubscriptionTypes(true);

      expect(storageMocks.getSubscriptionTypes).toHaveBeenNthCalledWith(1, false);
      expect(storageMocks.getSubscriptionTypes).toHaveBeenNthCalledWith(2, true);
    });

    it('should handle subscription type CRUD success paths', async () => {
      storageMocks.getSubscriptionTypeById.mockResolvedValue({
        success: true,
        data: { id: 'st1', name: 'Mensuel' },
      });
      storageMocks.createSubscriptionType.mockResolvedValue({
        success: true,
        data: { id: 'st2', name: 'Trimestriel' },
      });
      storageMocks.updateSubscriptionType.mockResolvedValue({
        success: true,
        data: { id: 'st2', isActive: false },
      });
      storageMocks.deleteSubscriptionType.mockResolvedValue({
        success: true,
      });

      const one = await service.getSubscriptionTypeById('st1');
      const created = await service.createSubscriptionType({
        name: 'Trimestriel',
        amountInCents: 3000,
        durationType: 'quarterly',
      });
      const updated = await service.updateSubscriptionType('st2', { isActive: false });
      const deleted = await service.deleteSubscriptionType('st2');

      expect(one.success).toBe(true);
      expect(created.success).toBe(true);
      expect(updated.success).toBe(true);
      expect(deleted.success).toBe(true);
    });

    it('should throw correct exception type on subscription type failures', async () => {
      storageMocks.getSubscriptionTypeById.mockResolvedValue({
        success: false,
        error: new Error('missing'),
      });
      storageMocks.deleteSubscriptionType.mockResolvedValue({
        success: false,
        error: new Error('delete refused'),
      });

      await expectRejection(service.getSubscriptionTypeById('missing'), NotFoundException);
      await expectRejection(service.deleteSubscriptionType('st2'), BadRequestException);
    });

    it('should return members by subscription type', async () => {
      storageMocks.getMembersBySubscriptionType.mockResolvedValue({
        success: true,
        data: [{ email: 'member@example.com' }],
      });

      const result = await service.getMembersBySubscriptionType('st1');
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
    });

    it('should handle assign, revoke and renew subscription flows', async () => {
      storageMocks.assignSubscriptionToMember.mockResolvedValue({
        success: true,
        data: { id: 10, status: 'active' },
      });
      storageMocks.revokeSubscription.mockResolvedValue({
        success: true,
      });
      storageMocks.renewSubscription.mockResolvedValue({
        success: true,
        data: { id: 10, status: 'active', endDate: '2027-12-31' },
      });

      const assigned = await service.assignSubscriptionToMember({
        memberEmail: 'member@example.com',
        memberName: 'Member',
        subscriptionType: 'yearly',
        amountInCents: 10000,
        startDate: '2026-01-01',
      });
      const revoked = await service.revokeSubscription('10');
      const renewed = await service.renewSubscription({
        subscriptionId: 10,
        amountInCents: 12000,
        endDate: '2027-12-31',
      });

      expect(assigned.success).toBe(true);
      expect(revoked.success).toBe(true);
      expect(renewed.success).toBe(true);
    });

    it('should throw BadRequestException when revoke or renew fails', async () => {
      storageMocks.revokeSubscription.mockResolvedValue({
        success: false,
        error: new Error('cannot revoke'),
      });
      storageMocks.renewSubscription.mockResolvedValue({
        success: false,
        error: new Error('cannot renew'),
      });

      await expectRejection(service.revokeSubscription('99'), BadRequestException);
      await expectRejection(service.renewSubscription({ subscriptionId: 99 }), BadRequestException);
    });
  });

  describe('Additional uncovered financial error branches', () => {
    it('should use "Unknown error" fallback for multiple read/report methods', async () => {
      storageMocks.getBudgetStats.mockResolvedValue({ success: false });
      storageMocks.getExpenses.mockResolvedValue({ success: false });
      storageMocks.getExpenseStats.mockResolvedValue({ success: false });
      storageMocks.getFinancialCategories.mockResolvedValue({ success: false });
      storageMocks.getForecasts.mockResolvedValue({ success: false });
      storageMocks.generateForecasts.mockResolvedValue({ success: false });
      storageMocks.getFinancialKPIsExtended.mockResolvedValue({ success: false });
      storageMocks.getFinancialComparison.mockResolvedValue({ success: false });
      storageMocks.getFinancialReport.mockResolvedValue({ success: false });
      storageMocks.getSubscriptionStats.mockResolvedValue({ success: false });
      storageMocks.getRevenueStats.mockResolvedValue({ success: false });
      storageMocks.getDashboardOverview.mockResolvedValue({ success: false });
      storageMocks.getSubscriptionTypes.mockResolvedValue({ success: false });
      storageMocks.getMembersBySubscriptionType.mockResolvedValue({ success: false });
      storageMocks.assignSubscriptionToMember.mockResolvedValue({ success: false });

      await expectRejection(service.getBudgetStats('quarter', 2026), 'Unknown error');
      await expectRejection(service.getExpenses({ period: 'quarter', year: 2026 }), 'Unknown error');
      await expectRejection(service.getExpenseStats('quarter', 2026), 'Unknown error');
      await expectRejection(service.getCategories('expense'), 'Unknown error');
      await expectRejection(service.getForecasts({ period: 'year', year: 2026 }), 'Unknown error');
      await expectRejection(service.generateForecasts('year', 2026), 'Unknown error');
      await expectRejection(service.getFinancialKPIsExtended('year', 2026), 'Unknown error');
      await expectRejection(
        service.getFinancialComparison('year', 2025, 'year', 2026),
        'Unknown error',
      );
      await expectRejection(service.getFinancialReport('yearly', 1, 2026), 'Unknown error');
      await expectRejection(service.getSubscriptionStats(2026), 'Unknown error');
      await expectRejection(service.getRevenueStats(2026), 'Unknown error');
      await expectRejection(service.getDashboardOverview(2026), 'Unknown error');
      await expectRejection(service.getSubscriptionTypes(), 'Unknown error');
      await expectRejection(service.getMembersBySubscriptionType('st-unknown'), 'Unknown error');
      await expectRejection(
        service.assignSubscriptionToMember({
          memberEmail: 'member@example.com',
          subscriptionType: 'yearly',
          amountInCents: 10000,
          startDate: '2026-01-01',
        }),
        'Unknown error',
      );
    });

    it('should rethrow non-Zod errors in create/update flows', async () => {
      const expectedCreateExpenseError = new Error('create-expense-storage-crash');
      const expectedUpdateExpenseError = new Error('update-expense-storage-crash');
      const expectedCreateCategoryError = new Error('create-category-storage-crash');
      const expectedUpdateCategoryError = new Error('update-category-storage-crash');
      const expectedCreateForecastError = new Error('create-forecast-storage-crash');
      const expectedUpdateForecastError = new Error('update-forecast-storage-crash');
      const expectedCreateSubscriptionError = new Error('create-subscription-storage-crash');

      storageMocks.createExpense.mockRejectedValue(expectedCreateExpenseError);
      storageMocks.updateExpense.mockRejectedValue(expectedUpdateExpenseError);
      storageMocks.createCategory.mockRejectedValue(expectedCreateCategoryError);
      storageMocks.updateCategory.mockRejectedValue(expectedUpdateCategoryError);
      storageMocks.createForecast.mockRejectedValue(expectedCreateForecastError);
      storageMocks.updateForecast.mockRejectedValue(expectedUpdateForecastError);
      storageMocks.createSubscriptionRecord.mockRejectedValue(expectedCreateSubscriptionError);

      await expectRejection(
        service.createExpense({
          category: '550e8400-e29b-41d4-a716-446655440000',
          description: 'Transport',
          amountInCents: 4500,
          expenseDate: '2026-02-10',
          createdBy: 'admin@example.com',
        }),
        'create-expense-storage-crash',
      );

      await expectRejection(
        service.updateExpense('expense-1', {
          description: 'Transport ajusté',
        }),
        'update-expense-storage-crash',
      );

      await expectRejection(
        service.createCategory({
          name: 'Frais fixes',
          type: 'expense',
        }),
        'create-category-storage-crash',
      );

      await expectRejection(
        service.updateCategory('category-1', {
          name: 'Frais fixes mis à jour',
        }),
        'update-category-storage-crash',
      );

      await expectRejection(
        service.createForecast({
          category: '550e8400-e29b-41d4-a716-446655440000',
          period: 'year',
          year: 2027,
          forecastedAmountInCents: 250000,
          createdBy: 'admin@example.com',
        }),
        'create-forecast-storage-crash',
      );

      await expectRejection(
        service.updateForecast('forecast-1', {
          forecastedAmountInCents: 275000,
        }),
        'update-forecast-storage-crash',
      );

      await expectRejection(
        service.createSubscription({
          memberEmail: 'member@example.com',
          amountInCents: 15000,
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          subscriptionType: 'yearly',
          paymentMethod: 'card',
          status: 'active',
        }),
        'create-subscription-storage-crash',
      );
    });

    it('should throw NotFoundException for subscription type update failure without error payload', async () => {
      storageMocks.updateSubscriptionType.mockResolvedValue({
        success: false,
      });

      await expectRejection(
        service.updateSubscriptionType('st-missing', { name: 'x' }),
        NotFoundException,
      );
      await expectRejection(
        service.updateSubscriptionType('st-missing', { name: 'x' }),
        'Unknown error',
      );
    });
  });
});
