import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  asRecord,
  expectArrayContaining,
  expectEqualUnknown,
  expectObjectContaining,
  expectRejection,
  getSpyArg,
  restorePatchedMethods,
} from '../../../test/utils/bun-test-compat';
import type { FinancialController } from './financial.controller';
import {
  createFinancialControllerHarness,
  defaultFinancialRequest,
  type FinancialServiceMocks,
} from './__tests__/financial-test-helpers';

describe('FinancialController (Part 1 - Budgets, Expenses, Categories, Forecasts)', () => {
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

  describe('Budgets - HTTP Routes', () => {
    describe('GET /budgets', () => {
      it('should retrieve budgets without filters', async () => {
        const mockBudgets = [
          {
            id: '1',
            name: 'Budget Q1',
            category: 'events',
            amountInCents: 100000,
          },
        ];

        mocks.getBudgets.mockResolvedValue({
          success: true,
          data: mockBudgets,
        });

        const result = await controller.getBudgets();
        expect(result.success).toBe(true);
        expectEqualUnknown(result.data, expectArrayContaining([expectObjectContaining({ id: '1' })]));
      });

      it('should retrieve budgets with period filter', async () => {
        mocks.getBudgets.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getBudgets('Q1', undefined, undefined);
        expect(mocks.getBudgets).toHaveBeenCalledWith({ period: 'Q1' });
      });

      it('should retrieve budgets with year filter', async () => {
        mocks.getBudgets.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getBudgets(undefined, '2026', undefined);
        expect(mocks.getBudgets).toHaveBeenCalledWith({ year: 2026 });
      });

      it('should parse year string to number', async () => {
        mocks.getBudgets.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getBudgets(undefined, '2026', undefined);
        const callArgs = asRecord(getSpyArg(mocks.getBudgets.mock.calls, 0, 0));
        expect(typeof callArgs['year']).toBe('number');
        expect(callArgs['year']).toBe(2026);
      });

      it('should combine multiple filters', async () => {
        mocks.getBudgets.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getBudgets('Q1', '2026', 'events');
        const callArgs = asRecord(getSpyArg(mocks.getBudgets.mock.calls, 0, 0));
        expect(callArgs).toEqual({ period: 'Q1', year: 2026, category: 'events' });
      });
    });

    describe('GET /budgets/:id', () => {
      it('should retrieve budget by ID', async () => {
        const mockBudget = { id: '1', name: 'Budget Q1', amountInCents: 100000 };

        mocks.getBudgetById.mockResolvedValue({
          success: true,
          data: mockBudget,
        });

        const result = await controller.getBudgetById('1');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)).toEqual(mockBudget);
        expect(mocks.getBudgetById).toHaveBeenCalledWith('1');
      });

      it('should handle 404 when budget not found', async () => {
        mocks.getBudgetById.mockRejectedValue(new NotFoundException());

        await expectRejection(controller.getBudgetById('invalid'), NotFoundException);
      });
    });

    describe('POST /budgets', () => {
      it('should create budget successfully', async () => {
        const budgetData = {
          name: 'Budget Q1',
          category: '550e8400-e29b-41d4-a716-446655440000',
          amountInCents: 100000,
          period: 'quarter',
          year: 2026,
          createdBy: 'admin@example.com',
        };

        const mockBudget = { id: '1', ...budgetData };
        mocks.createBudget.mockResolvedValue({
          success: true,
          data: mockBudget,
        });

        const result = await controller.createBudget(budgetData, defaultFinancialRequest);
        expect(result.success).toBe(true);
        expect(result.data.id).toBe('1');
        expect(mocks.createBudget).toHaveBeenCalledWith({
          ...budgetData,
          createdBy: 'admin@komuno.org',
          assignedBy: 'admin@komuno.org',
        });
      });

      it('should handle validation errors on create', async () => {
        const invalidData = { name: '' };

        mocks.createBudget.mockRejectedValue(new BadRequestException());

        await expectRejection(
          controller.createBudget(invalidData, defaultFinancialRequest),
          BadRequestException,
        );
      });

      it('should accept partial budget data', async () => {
        const budgetData = {
          name: 'Budget Q1',
          category: '550e8400-e29b-41d4-a716-446655440000',
          amountInCents: 100000,
          period: 'quarter',
          year: 2026,
          createdBy: 'admin@example.com',
        };

        mocks.createBudget.mockResolvedValue({
          success: true,
          data: { id: '1', ...budgetData },
        });

        await controller.createBudget(budgetData, defaultFinancialRequest);
        expect(mocks.createBudget).toHaveBeenCalled();
      });
    });

    describe('PUT /budgets/:id', () => {
      it('should update budget successfully', async () => {
        const updateData = { name: 'Updated Budget', amountInCents: 150000 };
        const mockBudget = { id: '1', ...updateData };

        mocks.updateBudget.mockResolvedValue({
          success: true,
          data: mockBudget,
        });

        const result = await controller.updateBudget('1', updateData);
        expect(result.success).toBe(true);
        expect(result.data.name).toBe('Updated Budget');
        expect(mocks.updateBudget).toHaveBeenCalledWith('1', updateData);
      });

      it('should handle 404 when budget not found', async () => {
        mocks.updateBudget.mockRejectedValue(new NotFoundException());

        await expectRejection(controller.updateBudget('invalid', {}), NotFoundException);
      });
    });

    describe('DELETE /budgets/:id', () => {
      it('should delete budget successfully', async () => {
        mocks.deleteBudget.mockResolvedValue({ success: true });

        const result = await controller.deleteBudget('1');
        expect(result.success).toBe(true);
        expect(mocks.deleteBudget).toHaveBeenCalledWith('1');
      });

      it('should handle 404 when budget not found', async () => {
        mocks.deleteBudget.mockRejectedValue(new NotFoundException());

        await expectRejection(controller.deleteBudget('invalid'), NotFoundException);
      });
    });

    describe('GET /budgets/stats', () => {
      it('should retrieve budget statistics', async () => {
        const mockStats = {
          totalBudget: 500000,
          totalSpent: 250000,
          remaining: 250000,
          utilizationRate: 50,
        };

        mocks.getBudgetStats.mockResolvedValue({
          success: true,
          data: mockStats,
        });

        const result = await controller.getBudgetStats('Q1', '2026');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)['utilizationRate']).toBe(50);
      });

      it('should parse year to number in stats', async () => {
        mocks.getBudgetStats.mockResolvedValue({
          success: true,
          data: {},
        });

        await controller.getBudgetStats('Q1', '2026');
        expect(typeof getSpyArg(mocks.getBudgetStats.mock.calls, 0, 1)).toBe('number');
      });
    });
  });

  describe('Expenses - HTTP Routes', () => {
    describe('GET /expenses', () => {
      it('should retrieve expenses without filters', async () => {
        const mockExpenses = [
          {
            id: '1',
            description: 'Expense 1',
            amountInCents: 50000,
          },
        ];

        mocks.getExpenses.mockResolvedValue({
          success: true,
          data: mockExpenses,
        });

        const result = await controller.getExpenses();
        expect(result.success).toBe(true);
        expectEqualUnknown(result.data, expectArrayContaining([expectObjectContaining({ id: '1' })]));
      });

      it('should filter expenses by date range', async () => {
        mocks.getExpenses.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getExpenses(
          undefined,
          undefined,
          undefined,
          undefined,
          '2026-01-01',
          '2026-03-31',
        );

        const callArgs = asRecord(getSpyArg(mocks.getExpenses.mock.calls, 0, 0));
        expect(callArgs['startDate']).toBe('2026-01-01');
        expect(callArgs['endDate']).toBe('2026-03-31');
      });

      it('should filter expenses by budget ID', async () => {
        mocks.getExpenses.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getExpenses(undefined, undefined, undefined, 'budget-123');
        const callArgs = asRecord(getSpyArg(mocks.getExpenses.mock.calls, 0, 0));
        expect(callArgs['budgetId']).toBe('budget-123');
      });

      it('should combine all filters', async () => {
        mocks.getExpenses.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getExpenses(
          'Q1',
          '2026',
          'events',
          'budget-123',
          '2026-01-01',
          '2026-03-31',
        );

        const callArgs = asRecord(getSpyArg(mocks.getExpenses.mock.calls, 0, 0));
        expect(callArgs['period']).toBe('Q1');
        expect(callArgs['year']).toBe(2026);
        expect(callArgs['category']).toBe('events');
        expect(callArgs['budgetId']).toBe('budget-123');
        expect(callArgs['startDate']).toBe('2026-01-01');
        expect(callArgs['endDate']).toBe('2026-03-31');
      });
    });

    describe('GET /expenses/:id', () => {
      it('should retrieve expense by ID', async () => {
        const mockExpense = { id: '1', description: 'Expense', amountInCents: 50000 };

        mocks.getExpenseById.mockResolvedValue({
          success: true,
          data: mockExpense,
        });

        const result = await controller.getExpenseById('1');
        expect(result.success).toBe(true);
        expect(asRecord(result.data)).toEqual(mockExpense);
      });
    });

    describe('POST /expenses', () => {
      it('should create expense successfully', async () => {
        const expenseData = {
          description: 'Conference room rental',
          amountInCents: 50000,
          category: '550e8400-e29b-41d4-a716-446655440000',
          expenseDate: '2026-01-15',
          createdBy: 'admin@example.com',
        };

        const mockExpense = { id: '1', ...expenseData };
        mocks.createExpense.mockResolvedValue({
          success: true,
          data: mockExpense,
        });

        const result = await controller.createExpense(expenseData, defaultFinancialRequest);
        expect(result.success).toBe(true);
        expect(result.data.id).toBe('1');
      });

      it('should handle validation errors on create', async () => {
        const invalidData = { description: '' };

        mocks.createExpense.mockRejectedValue(new BadRequestException());

        await expectRejection(
          controller.createExpense(invalidData, defaultFinancialRequest),
          BadRequestException,
        );
      });
    });

    describe('PUT /expenses/:id', () => {
      it('should update expense successfully', async () => {
        const updateData = { description: 'Updated', amountInCents: 60000 };
        const mockExpense = { id: '1', ...updateData };

        mocks.updateExpense.mockResolvedValue({
          success: true,
          data: mockExpense,
        });

        const result = await controller.updateExpense('1', updateData);
        expect(result.success).toBe(true);
      });
    });

    describe('DELETE /expenses/:id', () => {
      it('should delete expense successfully', async () => {
        mocks.deleteExpense.mockResolvedValue({ success: true });

        const result = await controller.deleteExpense('1');
        expect(result.success).toBe(true);
        expect(mocks.deleteExpense).toHaveBeenCalledWith('1');
      });
    });

    describe('GET /expenses/stats', () => {
      it('should retrieve expense statistics', async () => {
        const mockStats = {
          totalExpenses: 250000,
          expenseCount: 5,
          averageExpense: 50000,
        };

        mocks.getExpenseStats.mockResolvedValue({
          success: true,
          data: mockStats,
        });

        const result = await controller.getExpenseStats('Q1', '2026');
        expect(result.success).toBe(true);
        expect(result.data.totalExpenses).toBe(250000);
      });
    });
  });

  describe('Categories - HTTP Routes', () => {
    describe('GET /categories', () => {
      it('should retrieve all categories', async () => {
        const mockCategories = [
          { id: '1', name: 'Events', type: 'expense' },
          { id: '2', name: 'Marketing', type: 'expense' },
        ];

        mocks.getCategories.mockResolvedValue({
          success: true,
          data: mockCategories,
        });

        const result = await controller.getCategories();
        expect(result.success).toBe(true);
        expect(result.data.length).toBe(2);
      });

      it('should filter categories by type', async () => {
        mocks.getCategories.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getCategories('expense');
        expect(mocks.getCategories).toHaveBeenCalledWith('expense');
      });
    });

    describe('POST /categories', () => {
      it('should create category successfully', async () => {
        const categoryData = {
          name: 'Marketing',
          type: 'expense',
          description: 'Marketing expenses',
        };

        const mockCategory = { id: '1', ...categoryData };
        mocks.createCategory.mockResolvedValue({
          success: true,
          data: mockCategory,
        });

        const result = await controller.createCategory(categoryData);
        expect(result.success).toBe(true);
        expect(result.data.id).toBe('1');
      });
    });

    describe('PUT /categories/:id', () => {
      it('should update category successfully', async () => {
        const updateData = { name: 'Updated Category' };
        const mockCategory = { id: '1', ...updateData };

        mocks.updateCategory.mockResolvedValue({
          success: true,
          data: mockCategory,
        });

        const result = await controller.updateCategory('1', updateData);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('Forecasts - HTTP Routes', () => {
    describe('GET /forecasts', () => {
      it('should retrieve forecasts', async () => {
        const mockForecasts = [
          {
            id: '1',
            category: 'events',
            forecastedAmountInCents: 500000,
          },
        ];

        mocks.getForecasts.mockResolvedValue({
          success: true,
          data: mockForecasts,
        });

        const result = await controller.getForecasts();
        expect(result.success).toBe(true);
        expect(result.data.length).toBe(1);
      });

      it('should filter forecasts with options', async () => {
        mocks.getForecasts.mockResolvedValue({
          success: true,
          data: [],
        });

        await controller.getForecasts('Q2', '2026', 'events');
        const callArgs = asRecord(getSpyArg(mocks.getForecasts.mock.calls, 0, 0));
        expect(callArgs['year']).toBe(2026);
      });
    });

    describe('POST /forecasts', () => {
      it('should create forecast successfully', async () => {
        const forecastData = {
          category: '550e8400-e29b-41d4-a716-446655440000',
          period: 'quarter',
          year: 2026,
          expectedAmountInCents: 500000,
        };

        const mockForecast = { id: '1', ...forecastData };
        mocks.createForecast.mockResolvedValue({
          success: true,
          data: mockForecast,
        });

        const result = await controller.createForecast(forecastData, defaultFinancialRequest);
        expect(result.success).toBe(true);
      });
    });

    describe('PUT /forecasts/:id', () => {
      it('should update forecast successfully', async () => {
        const updateData = { expectedAmountInCents: 600000 };
        const mockForecast = { id: '1', ...updateData };

        mocks.updateForecast.mockResolvedValue({
          success: true,
          data: mockForecast,
        });

        const result = await controller.updateForecast('1', updateData);
        expect(result.success).toBe(true);
      });
    });

    describe('POST /forecasts/generate', () => {
      it('should generate forecasts successfully', async () => {
        const body = { period: 'Q2', year: 2026 };
        const mockForecasts = [
          { category: 'events', forecastedAmountInCents: 500000 },
        ];

        mocks.generateForecasts.mockResolvedValue({
          success: true,
          data: mockForecasts,
        });

        const result = await controller.generateForecasts(body);
        expect(result.success).toBe(true);
        expect(mocks.generateForecasts).toHaveBeenCalledWith('Q2', 2026);
      });

      it('should throw BadRequestException when period is missing', async () => {
        await expectRejection(
          controller.generateForecasts({ period: '', year: 2026 }),
          BadRequestException,
        );
      });

      it('should throw BadRequestException when year is missing', async () => {
        await expectRejection(
          controller.generateForecasts({ period: 'Q2', year: 0 }),
          BadRequestException,
        );
      });
    });
  });
});
