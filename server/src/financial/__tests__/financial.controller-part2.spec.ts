import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  asRecord,
  expectRejection,
  getSpyArg,
  restorePatchedMethods,
} from '../../../../test/utils/bun-test-compat';
import type { FinancialController } from '../financial.controller';
import {
  createFinancialControllerHarness,
  defaultFinancialRequest,
  type FinancialServiceMocks,
} from './financial-test-helpers';

describe('FinancialController (Part 2 - KPIs, Subscriptions, Revenues, Validation)', () => {
  let controller: FinancialController;
  let mocks: FinancialServiceMocks;

  beforeEach(() => {
    const harness = createFinancialControllerHarness();
    controller = harness.controller;
    mocks = harness.mocks;
  });

  afterEach(() => {
    restorePatchedMethods();
    vi.clearAllMocks();
  });

  describe('KPIs & Reports - HTTP Routes', () => {
    describe('GET /kpis/extended', () => {
      it('should retrieve extended KPIs', async () => {
        const mockKPIs = {
          totalIncome: 1000000,
          totalExpenses: 600000,
          netProfit: 400000,
        };

        mocks.getFinancialKPIsExtended.mockResolvedValue({
          success: true,
          data: mockKPIs,
        });

        const result = await controller.getFinancialKPIsExtended('Q1', '2026');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['netProfit']).toBe(400000);
      });

      it('should parse year parameter', async () => {
        mocks.getFinancialKPIsExtended.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getFinancialKPIsExtended(undefined, '2026');
        const yearArg = getSpyArg(mocks.getFinancialKPIsExtended.mock.calls, 0, 1);
        expect(typeof yearArg).toBe('number');
        expect(yearArg).toBe(2026);
      });
    });

    describe('GET /comparison', () => {
      it('should compare two periods successfully', async () => {
        const mockComparison = {
          period1: { expenses: 500000 },
          period2: { expenses: 600000 },
          variance: 100000,
        };

        mocks.getFinancialComparison.mockResolvedValue({
          success: true,
          data: mockComparison,
        });

        const result = await controller.getFinancialComparison('Q1', '2025', 'Q1', '2026');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['variance']).toBe(100000);
      });

      it('should require all four parameters (period1, year1, period2, year2)', async () => {
        await expectRejection(
          controller.getFinancialComparison('Q1', '2025', 'Q1'),
          BadRequestException,
        );
      });

      it('should parse years to numbers', async () => {
        mocks.getFinancialComparison.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getFinancialComparison('Q1', '2025', 'Q1', '2026');
        expect(typeof getSpyArg(mocks.getFinancialComparison.mock.calls, 0, 1)).toBe('number');
        expect(typeof getSpyArg(mocks.getFinancialComparison.mock.calls, 0, 3)).toBe('number');
      });
    });

    describe('GET /reports/:type', () => {
      it('should generate monthly report', async () => {
        const mockReport = { type: 'monthly', period: 1, totalExpenses: 50000 };

        mocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: mockReport,
        });

        const result = await controller.getFinancialReport('monthly', '1', '2026');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['type']).toBe('monthly');
      });

      it('should generate quarterly report', async () => {
        const mockReport = { type: 'quarterly', period: 1, totalExpenses: 150000 };

        mocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: mockReport,
        });

        const result = await controller.getFinancialReport('quarterly', '1', '2026');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['type']).toBe('quarterly');
      });

      it('should generate yearly report', async () => {
        const mockReport = { type: 'yearly', period: 1, totalExpenses: 600000 };

        mocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: mockReport,
        });

        const result = await controller.getFinancialReport('yearly', '1', '2026');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['type']).toBe('yearly');
      });

      it('should validate report type is valid (monthly, quarterly, yearly)', async () => {
        await expectRejection(
          controller.getFinancialReport('weekly', '1', '2026'),
          BadRequestException,
        );
      });

      it('should require period and year', async () => {
        await expectRejection(
          controller.getFinancialReport('monthly', undefined, '2026'),
          BadRequestException,
        );
      });

      it('should support all valid report types', async () => {
        mocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: { type: 'quarterly' },
        });

        const result = await controller.getFinancialReport('quarterly', '2', '2026');
        expect(result.success).toBe(true);
        expect(mocks.getFinancialReport).toHaveBeenCalledWith('quarterly', 2, 2026);
      });

      it('should parse period and year to numbers', async () => {
        mocks.getFinancialReport.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getFinancialReport('monthly', '1', '2026');
        expect(typeof getSpyArg(mocks.getFinancialReport.mock.calls, 0, 1)).toBe('number');
        expect(typeof getSpyArg(mocks.getFinancialReport.mock.calls, 0, 2)).toBe('number');
      });
    });
  });

  describe('Subscriptions - HTTP Routes', () => {
    describe('GET /subscriptions/stats', () => {
      it('should parse year and call service', async () => {
        mocks.getSubscriptionStats.mockResolvedValue({
          success: true,
          data: { total: 10 },
        });

        const result = await controller.getSubscriptionStats('2026');
        expect(result.success).toBe(true);
        expect(mocks.getSubscriptionStats).toHaveBeenCalledWith(2026);
      });
    });

    describe('GET /subscriptions', () => {
      it('should build filters and parse year', async () => {
        mocks.getSubscriptions.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getSubscriptions('2026', 'active', 'member@example.com');
        expect(mocks.getSubscriptions).toHaveBeenCalledWith({
          year: 2026,
          status: 'active',
          memberEmail: 'member@example.com',
        });
      });
    });

    describe('PUT /subscriptions/:id', () => {
      it('should forward update payload', async () => {
        mocks.updateSubscription.mockResolvedValue({
          success: true,
          data: { id: '1', status: 'cancelled' },
        });

        const result = await controller.updateSubscription('1', { status: 'cancelled' });
        expect(result.success).toBe(true);
        expect(mocks.updateSubscription).toHaveBeenCalledWith('1', { status: 'cancelled' });
      });
    });

    describe('POST /subscriptions/:id/renew', () => {
      it('should add numeric subscriptionId to renew payload', async () => {
        mocks.renewSubscription.mockResolvedValue({
          success: true,
          data: { renewed: true },
        });

        await controller.renewSubscription('42', { paymentMethod: 'bank_transfer' });
        expect(mocks.renewSubscription).toHaveBeenCalledWith({
          paymentMethod: 'bank_transfer',
          subscriptionId: 42,
        });
      });
    });
  });

  describe('Revenues and Dashboard - HTTP Routes', () => {
    describe('GET /revenues/stats', () => {
      it('should parse year and call service', async () => {
        mocks.getRevenueStats.mockResolvedValue({
          success: true,
          data: { total: 100000 },
        });

        const result = await controller.getRevenueStats('2026');
        expect(result.success).toBe(true);
        expect(mocks.getRevenueStats).toHaveBeenCalledWith(2026);
      });
    });

    describe('GET /revenues', () => {
      it('should pass revenue filters to service', async () => {
        mocks.getRevenues.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getRevenues('2026', 'donation', 'cat-1');
        expect(mocks.getRevenues).toHaveBeenCalledWith({
          year: 2026,
          type: 'donation',
          categoryId: 'cat-1',
        });
      });
    });

    describe('DELETE /revenues/:id', () => {
      it('should delete revenue successfully', async () => {
        mocks.deleteRevenue.mockResolvedValue({
          success: true,
        });

        const result = await controller.deleteRevenue('rev-1');
        expect(result.success).toBe(true);
        expect(mocks.deleteRevenue).toHaveBeenCalledWith('rev-1');
      });
    });

    describe('GET /dashboard/overview', () => {
      it('should parse year for dashboard overview', async () => {
        mocks.getDashboardOverview.mockResolvedValue({
          success: true,
          data: { year: 2026 },
        });

        const result = await controller.getDashboardOverview('2026');
        expect(result.success).toBe(true);
        expect(mocks.getDashboardOverview).toHaveBeenCalledWith(2026);
      });
    });
  });

  describe('Subscription Types and Assignment - HTTP Routes', () => {
    describe('GET /subscription-types', () => {
      it('should convert includeInactive query to boolean', async () => {
        mocks.getSubscriptionTypes.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getSubscriptionTypes('true');
        expect(mocks.getSubscriptionTypes).toHaveBeenCalledWith(true);
      });

      it('should default includeInactive to false for non-true values', async () => {
        mocks.getSubscriptionTypes.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getSubscriptionTypes('false');
        expect(mocks.getSubscriptionTypes).toHaveBeenCalledWith(false);
      });
    });

    describe('GET /subscription-types/:id', () => {
      it('should retrieve subscription type by id', async () => {
        mocks.getSubscriptionTypeById.mockResolvedValue({
          success: true,
          data: { id: 'type-1', name: 'Mensuel' },
        });

        const result = await controller.getSubscriptionTypeById('type-1');
        expect(result.success).toBe(true);
        expect(mocks.getSubscriptionTypeById).toHaveBeenCalledWith('type-1');
      });
    });

    describe('POST /subscription-types', () => {
      it('should create subscription type', async () => {
        const payload = {
          name: 'Annuel Premium',
          amountInCents: 12000,
          durationType: 'yearly',
          isActive: true,
        };

        mocks.createSubscriptionType.mockResolvedValue({
          success: true,
          data: { id: 'type-2', ...payload },
        });

        const result = await controller.createSubscriptionType(payload);
        expect(result.success).toBe(true);
        expect(mocks.createSubscriptionType).toHaveBeenCalledWith(payload);
      });
    });

    describe('PUT /subscription-types/:id', () => {
      it('should update subscription type', async () => {
        const updates = {
          name: 'Annuel Premium Plus',
          amountInCents: 15000,
        };

        mocks.updateSubscriptionType.mockResolvedValue({
          success: true,
          data: { id: 'type-2', ...updates },
        });

        const result = await controller.updateSubscriptionType('type-2', updates);
        expect(result.success).toBe(true);
        expect(mocks.updateSubscriptionType).toHaveBeenCalledWith('type-2', updates);
      });
    });

    describe('DELETE /subscription-types/:id', () => {
      it('should delete subscription type', async () => {
        mocks.deleteSubscriptionType.mockResolvedValue({
          success: true,
        });

        const result = await controller.deleteSubscriptionType('type-3');
        expect(result.success).toBe(true);
        expect(mocks.deleteSubscriptionType).toHaveBeenCalledWith('type-3');
      });
    });

    describe('GET /subscription-types/:id/members', () => {
      it('should retrieve members by subscription type', async () => {
        mocks.getMembersBySubscriptionType.mockResolvedValue({
          success: true,
          data: [{ id: 1, memberEmail: 'member@example.com' }],
        });

        const result = await controller.getMembersBySubscriptionType('type-1');
        expect(result.success).toBe(true);
        expect(mocks.getMembersBySubscriptionType).toHaveBeenCalledWith('type-1');
      });
    });

    describe('POST /subscriptions/assign', () => {
      it('should forward assignment payload', async () => {
        const payload = {
          memberName: 'Jean Dupont',
          memberEmail: 'jean.dupont@example.com',
          subscriptionTypeId: 'type-1',
          startDate: '2026-01-01',
        };

        mocks.assignSubscriptionToMember.mockResolvedValue({
          success: true,
          data: { id: 'sub-1' },
        });

        const result = await controller.assignSubscription(payload, defaultFinancialRequest);
        expect(result.success).toBe(true);
        expect(mocks.assignSubscriptionToMember).toHaveBeenCalledWith({
          ...payload,
          createdBy: 'admin@komuno.org',
          assignedBy: 'admin@komuno.org',
        });
      });
    });
  });

  describe('Iteration Batch 8 - Additional Branches & Functions', () => {
    describe('Subscriptions extra coverage', () => {
      it('should delete subscription successfully', async () => {
        mocks.deleteSubscription.mockResolvedValue({
          success: true,
        });

        const result = await controller.deleteSubscription('sub-10');
        expect(result.success).toBe(true);
        expect(mocks.deleteSubscription).toHaveBeenCalledWith('sub-10');
      });

      it('should revoke subscription successfully', async () => {
        mocks.revokeSubscription.mockResolvedValue({
          success: true,
          data: { id: 'sub-11', status: 'cancelled' },
        });

        const result = await controller.revokeSubscription('sub-11');
        expect(result.success).toBe(true);
        expect(mocks.revokeSubscription).toHaveBeenCalledWith('sub-11');
      });
    });

    describe('Revenues extra coverage', () => {
      it('should call getRevenues with empty options when no filters are provided', async () => {
        mocks.getRevenues.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getRevenues();
        expect(mocks.getRevenues).toHaveBeenCalledWith({});
      });

      it('should retrieve revenue by id', async () => {
        const revenue = {
          id: 'rev-100',
          type: 'donation',
          amountInCents: 20000,
        };
        mocks.getRevenueById.mockResolvedValue({
          success: true,
          data: revenue,
        });

        const result = await controller.getRevenueById('rev-100');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)).toEqual(revenue);
        expect(mocks.getRevenueById).toHaveBeenCalledWith('rev-100');
      });

      it('should propagate not found errors on getRevenueById', async () => {
        mocks.getRevenueById.mockRejectedValue(new NotFoundException());

        await expectRejection(controller.getRevenueById('missing-revenue'), NotFoundException);
      });

      it('should create revenue successfully', async () => {
        const payload = {
          type: 'sponsorship',
          description: 'Sponsor annuel',
          amountInCents: 150000,
          revenueDate: '2026-02-15',
          createdBy: 'admin@example.com',
        };

        mocks.createRevenue.mockResolvedValue({
          success: true,
          data: { id: 'rev-101', ...payload },
        });

        const result = await controller.createRevenue(payload, defaultFinancialRequest);
        expect(result.success).toBe(true);
        expect(mocks.createRevenue).toHaveBeenCalledWith({
          ...payload,
          createdBy: 'admin@komuno.org',
          assignedBy: 'admin@komuno.org',
        });
      });

      it('should propagate bad request on createRevenue validation errors', async () => {
        mocks.createRevenue.mockRejectedValue(new BadRequestException());

        await expectRejection(
          controller.createRevenue({ description: '' }, defaultFinancialRequest),
          BadRequestException,
        );
      });

      it('should update revenue successfully', async () => {
        const updates = {
          description: 'Sponsor annuel - confirmé',
          status: 'confirmed',
        };

        mocks.updateRevenue.mockResolvedValue({
          success: true,
          data: { id: 'rev-102', ...updates },
        });

        const result = await controller.updateRevenue('rev-102', updates);
        expect(result.success).toBe(true);
        expect(mocks.updateRevenue).toHaveBeenCalledWith('rev-102', updates);
      });

      it('should propagate not found errors on updateRevenue', async () => {
        mocks.updateRevenue.mockRejectedValue(new NotFoundException());

        await expectRejection(controller.updateRevenue('missing-rev', {}), NotFoundException);
      });
    });

    describe('Year parsing false-branch coverage', () => {
      it('should pass undefined year to getRevenueStats when no year query is provided', async () => {
        mocks.getRevenueStats.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getRevenueStats();
        expect(mocks.getRevenueStats).toHaveBeenCalledWith(undefined);
      });

      it('should pass undefined year to getDashboardOverview when no year query is provided', async () => {
        mocks.getDashboardOverview.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getDashboardOverview();
        expect(mocks.getDashboardOverview).toHaveBeenCalledWith(undefined);
      });

      it('should pass undefined year to getSubscriptionStats when no year query is provided', async () => {
        mocks.getSubscriptionStats.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getSubscriptionStats();
        expect(mocks.getSubscriptionStats).toHaveBeenCalledWith(undefined);
      });
    });
  });

  describe('Input Validation & Sanitization', () => {
    it('should handle null/undefined parameters gracefully', async () => {
      mocks.getBudgets.mockResolvedValue({
        success: true,
        data: [],
      });

      await controller.getBudgets(undefined, undefined, undefined);
      const callArgs = asRecord(getSpyArg(mocks.getBudgets.mock.calls, 0, 0));
      expect(callArgs).toEqual({});
    });

    it('should convert string numbers to integers', async () => {
      mocks.getBudgets.mockResolvedValue({
        success: true,
        data: [],
      });

      await controller.getBudgets(undefined, '2026', undefined);
      const callArgs = asRecord(getSpyArg(mocks.getBudgets.mock.calls, 0, 0));
      expect(Number.isInteger(callArgs['year'])).toBe(true);
    });

    it('should only include provided options', async () => {
      mocks.getExpenses.mockResolvedValue({
        success: true,
        data: [],
      });

      await controller.getExpenses('Q1', undefined, undefined);
      const callArgs = asRecord(getSpyArg(mocks.getExpenses.mock.calls, 0, 0));
      expect(callArgs).toHaveProperty('period');
      expect(callArgs).not.toHaveProperty('year');
      expect(callArgs).not.toHaveProperty('category');
    });

    it('should parse subscription id to NaN when renew id is non numeric', async () => {
      mocks.renewSubscription.mockResolvedValue({
        success: true,
        data: { renewed: true },
      });

      await controller.renewSubscription('abc', { paymentMethod: 'cash' });
      const payload = asRecord(getSpyArg(mocks.renewSubscription.mock.calls, 0, 0));
      const subscriptionId = payload['subscriptionId'];
      expect(typeof subscriptionId === 'number' && Number.isNaN(subscriptionId)).toBe(true);
      expect(payload['paymentMethod']).toBe('cash');
    });
  });
});
