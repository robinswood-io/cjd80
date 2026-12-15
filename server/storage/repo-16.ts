// @rbw-module komuno:server/storage/repo-16
// @rbw-role Sous-module repository DatabaseStorage (lot 16/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type Result,
  eventSponsorships,
  financialBudgets,
  financialCategories,
  financialExpenses,
  financialForecasts,
  memberSubscriptions,
} from "../../shared/schema";
import { errMsg } from "./storage-helpers";
import { db } from "../db";
import { eq, or } from "drizzle-orm";

export async function getFinancialReport(type: 'monthly' | 'quarterly' | 'yearly', period: number, year: number) : Promise<Result<{
  period: string;
  revenues: {
    subscriptions: number;
    sponsorships: number;
    other: number;
    total: number;
  };
  expenses: {
    byCategory: { category: string; amount: number }[];
    total: number;
  };
  budgets: {
    byCategory: { category: string; amount: number }[];
    total: number;
  };
  variances: {
    revenues: number;
    expenses: number;
    balance: number;
  };
  forecasts: {
    nextPeriod: number;
    confidence: string;
  };
}>> {
  try {
    // Calculer les revenus
    const subscriptions = await db.select({
      amountInCents: memberSubscriptions.amountInCents,
      startDate: memberSubscriptions.startDate,
      endDate: memberSubscriptions.endDate,
      createdAt: memberSubscriptions.createdAt,
    }).from(memberSubscriptions);
    const sponsorships = await db.select().from(eventSponsorships)
      .where(or(
        eq(eventSponsorships.status, 'confirmed'),
        eq(eventSponsorships.status, 'completed')
      ));

    let periodSubscriptions = 0;
    let periodSponsorships = 0;
    
    if (type === 'monthly') {
      const filteredSubs = subscriptions.filter(s => {
        const subDate = new Date(s.createdAt);
        return subDate.getFullYear() === year && subDate.getMonth() + 1 === period;
      });
      const filteredSponsorships = sponsorships.filter(s => {
        const spDate = new Date(s.createdAt);
        return spDate.getFullYear() === year && spDate.getMonth() + 1 === period;
      });
      periodSubscriptions = filteredSubs.reduce((sum, s) => sum + s.amountInCents, 0);
      periodSponsorships = filteredSponsorships.reduce((sum, s) => sum + s.amount, 0);
    } else if (type === 'quarterly') {
      const startMonth = (period - 1) * 3 + 1;
      const endMonth = period * 3;
      const filteredSubs = subscriptions.filter(s => {
        const subDate = new Date(s.createdAt);
        const month = subDate.getMonth() + 1;
        return subDate.getFullYear() === year && month >= startMonth && month <= endMonth;
      });
      const filteredSponsorships = sponsorships.filter(s => {
        const spDate = new Date(s.createdAt);
        const month = spDate.getMonth() + 1;
        return spDate.getFullYear() === year && month >= startMonth && month <= endMonth;
      });
      periodSubscriptions = filteredSubs.reduce((sum, s) => sum + s.amountInCents, 0);
      periodSponsorships = filteredSponsorships.reduce((sum, s) => sum + s.amount, 0);
    } else {
      const filteredSubs = subscriptions.filter(s => {
        const subDate = new Date(s.createdAt);
        return subDate.getFullYear() === year;
      });
      const filteredSponsorships = sponsorships.filter(s => {
        const spDate = new Date(s.createdAt);
        return spDate.getFullYear() === year;
      });
      periodSubscriptions = filteredSubs.reduce((sum, s) => sum + s.amountInCents, 0);
      periodSponsorships = filteredSponsorships.reduce((sum, s) => sum + s.amount, 0);
    }
    
    const totalRevenues = periodSubscriptions + periodSponsorships;
    
    // Calculer les dépenses par catégorie
    const expenses = await db.select().from(financialExpenses);
    const categories = await db.select().from(financialCategories);
    
    let periodExpenses = expenses;
    if (type === 'monthly') {
      periodExpenses = expenses.filter(e => {
        const expDate = new Date(e.expenseDate);
        return expDate.getFullYear() === year && expDate.getMonth() + 1 === period;
      });
    } else if (type === 'quarterly') {
      const startMonth = (period - 1) * 3 + 1;
      const endMonth = period * 3;
      periodExpenses = expenses.filter(e => {
        const expDate = new Date(e.expenseDate);
        const month = expDate.getMonth() + 1;
        return expDate.getFullYear() === year && month >= startMonth && month <= endMonth;
      });
    } else {
      periodExpenses = expenses.filter(e => {
        const expDate = new Date(e.expenseDate);
        return expDate.getFullYear() === year;
      });
    }
    
    const expensesByCategoryMap = new Map<string, number>();
    for (const expense of periodExpenses) {
      const category = categories.find(c => c.id === expense.category);
      const categoryName = category?.name || 'Autre';
      const current = expensesByCategoryMap.get(categoryName) || 0;
      expensesByCategoryMap.set(categoryName, current + expense.amountInCents);
    }
    
    const expensesByCategory = Array.from(expensesByCategoryMap.entries()).map(([category, amount]) => ({
      category,
      amount,
    }));
    
    const totalExpenses = periodExpenses.reduce((sum, e) => sum + e.amountInCents, 0);
    
    // Calculer les budgets par catégorie
    const budgets = await db.select().from(financialBudgets);
    let periodBudgets = budgets.filter(b => b.year === year);
    
    if (type === 'monthly' && periodBudgets[0]?.month) {
      periodBudgets = periodBudgets.filter(b => b.month === period);
    } else if (type === 'quarterly' && periodBudgets[0]?.quarter) {
      periodBudgets = periodBudgets.filter(b => b.quarter === period);
    }
    
    const budgetsByCategoryMap = new Map<string, number>();
    for (const budget of periodBudgets) {
      const category = categories.find(c => c.id === budget.category);
      const categoryName = category?.name || 'Autre';
      const current = budgetsByCategoryMap.get(categoryName) || 0;
      budgetsByCategoryMap.set(categoryName, current + budget.amountInCents);
    }
    
    const budgetsByCategory = Array.from(budgetsByCategoryMap.entries()).map(([category, amount]) => ({
      category,
      amount,
    }));
    
    const totalBudgets = periodBudgets.reduce((sum, b) => sum + b.amountInCents, 0);
    
    // Récupérer les prévisions
    const forecasts = await db.select().from(financialForecasts);
    
    // Calculer les écarts
    const revenueForecast = forecasts
      .filter(f => f.year === year)
      .reduce((sum, f) => sum + f.forecastedAmountInCents, 0);
    const revenueVariance = totalRevenues - revenueForecast;
    const expenseVariance = totalExpenses - totalBudgets;
    const balanceVariance = (totalRevenues - totalExpenses) - (revenueForecast - totalBudgets);
    
    // Prévisions période suivante
    const nextPeriodForecasts = forecasts.filter(f => {
      if (type === 'monthly') {
        return f.year === year && f.month === (period === 12 ? 1 : period + 1);
      } else if (type === 'quarterly') {
        return f.year === year && f.quarter === (period === 4 ? 1 : period + 1);
      } else {
        return f.year === year + 1;
      }
    });
    
    const nextPeriodAmount = nextPeriodForecasts.reduce((sum, f) => sum + f.forecastedAmountInCents, 0);
    const avgConfidence = nextPeriodForecasts.length > 0
      ? nextPeriodForecasts.reduce((sum, f) => {
          const confValue = f.confidence === 'high' ? 3 : f.confidence === 'medium' ? 2 : 1;
          return sum + confValue;
        }, 0) / nextPeriodForecasts.length
      : 0;
    const confidence = avgConfidence >= 2.5 ? 'high' : avgConfidence >= 1.5 ? 'medium' : 'low';
    
    const periodLabel = type === 'monthly' 
      ? `${year}-${String(period).padStart(2, '0')}`
      : type === 'quarterly'
      ? `T${period} ${year}`
      : `${year}`;
    
    return {
      success: true,
      data: {
        period: periodLabel,
        revenues: {
          subscriptions: periodSubscriptions,
          sponsorships: periodSponsorships,
          other: 0, // À implémenter si d'autres sources de revenus
          total: totalRevenues,
        },
        expenses: {
          byCategory: expensesByCategory,
          total: totalExpenses,
        },
        budgets: {
          byCategory: budgetsByCategory,
          total: totalBudgets,
        },
        variances: {
          revenues: revenueVariance,
          expenses: expenseVariance,
          balance: balanceVariance,
        },
        forecasts: {
          nextPeriod: nextPeriodAmount,
          confidence,
        },
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la génération du rapport financier: ${errMsg(error)}`) };
  }
}
