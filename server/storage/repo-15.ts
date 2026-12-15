// @rbw-module komuno:server/storage/repo-15
// @rbw-role Sous-module repository DatabaseStorage (lot 15/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type Result,
  eventSponsorships,
  financialBudgets,
  financialExpenses,
  financialForecasts,
  memberSubscriptions,
} from "../../shared/schema";
import { errMsg } from "./storage-helpers";
import { db } from "../db";
import { eq, or } from "drizzle-orm";

export async function getFinancialKPIsExtended(_period?: string, year?: number) : Promise<Result<{
  revenues: {
    actual: number;
    forecasted: number;
    variance: number;
    variancePercent: number;
  };
  expenses: {
    actual: number;
    budgeted: number;
    variance: number;
    variancePercent: number;
  };
  balance: {
    actual: number;
    forecasted: number;
    variance: number;
  };
  realizationRate: number; // (actual / forecasted) * 100
}>> {
  try {
    const currentYear = year || new Date().getFullYear();
    
    // Revenus réels (souscriptions + sponsorings)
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

    let actualRevenues = subscriptions.reduce((sum, s) => sum + s.amountInCents, 0) +
      sponsorships.reduce((sum, s) => sum + s.amount, 0);
    
    // Filtrer par année si nécessaire
    if (year) {
      const filteredSubs = subscriptions.filter(s => {
        const subDate = new Date(s.createdAt);
        return subDate.getFullYear() === year;
      });
      const filteredSponsorships = sponsorships.filter(s => {
        const spDate = new Date(s.createdAt);
        return spDate.getFullYear() === year;
      });
      actualRevenues = filteredSubs.reduce((sum, s) => sum + s.amountInCents, 0) +
        filteredSponsorships.reduce((sum, s) => sum + s.amount, 0);
    }
    
    // Revenus prévus (prévisions)
    const forecasts = await db.select().from(financialForecasts);
    const forecastedRevenues = forecasts
      .filter(f => f.year === currentYear)
      .reduce((sum, f) => sum + f.forecastedAmountInCents, 0);
    
    // Dépenses réelles
    const expenses = await db.select().from(financialExpenses);
    let actualExpenses = expenses.reduce((sum, e) => sum + e.amountInCents, 0);
    
    if (year) {
      const filteredExpenses = expenses.filter(e => {
        const expDate = new Date(e.expenseDate);
        return expDate.getFullYear() === year;
      });
      actualExpenses = filteredExpenses.reduce((sum, e) => sum + e.amountInCents, 0);
    }
    
    // Dépenses budgétées
    const budgets = await db.select().from(financialBudgets);
    const budgetedExpenses = budgets
      .filter(b => b.year === currentYear)
      .reduce((sum, b) => sum + b.amountInCents, 0);
    
    // Calculs
    const revenueVariance = actualRevenues - forecastedRevenues;
    const revenueVariancePercent = forecastedRevenues > 0 
      ? (revenueVariance / forecastedRevenues) * 100 
      : 0;
    
    const expenseVariance = actualExpenses - budgetedExpenses;
    const expenseVariancePercent = budgetedExpenses > 0 
      ? (expenseVariance / budgetedExpenses) * 100 
      : 0;
    
    const actualBalance = actualRevenues - actualExpenses;
    const forecastedBalance = forecastedRevenues - budgetedExpenses;
    const balanceVariance = actualBalance - forecastedBalance;
    
    const realizationRate = forecastedRevenues > 0 
      ? (actualRevenues / forecastedRevenues) * 100 
      : 0;
    
    return {
      success: true,
      data: {
        revenues: {
          actual: actualRevenues,
          forecasted: forecastedRevenues,
          variance: revenueVariance,
          variancePercent: Math.round(revenueVariancePercent * 100) / 100,
        },
        expenses: {
          actual: actualExpenses,
          budgeted: budgetedExpenses,
          variance: expenseVariance,
          variancePercent: Math.round(expenseVariancePercent * 100) / 100,
        },
        balance: {
          actual: actualBalance,
          forecasted: forecastedBalance,
          variance: balanceVariance,
        },
        realizationRate: Math.round(realizationRate * 100) / 100,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des KPIs financiers étendus: ${errMsg(error)}`) };
  }
}

export async function getFinancialComparison(period1: { period: string; year: number }, period2: { period: string; year: number }) : Promise<Result<{
  revenues: { period1: number; period2: number; change: number; changePercent: number };
  expenses: { period1: number; period2: number; change: number; changePercent: number };
  balance: { period1: number; period2: number; change: number; changePercent: number };
}>> {
  try {
    // Calculer les revenus et dépenses pour chaque période
    const calculatePeriodData = async (_period: string, year: number) => {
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
      const expenses = await db.select().from(financialExpenses);
      
      // Filtrer par année
      const filteredSubs = subscriptions.filter(s => {
        const subDate = new Date(s.createdAt);
        return subDate.getFullYear() === year;
      });
      const filteredSponsorships = sponsorships.filter(s => {
        const spDate = new Date(s.createdAt);
        return spDate.getFullYear() === year;
      });
      const filteredExpenses = expenses.filter(e => {
        const expDate = new Date(e.expenseDate);
        return expDate.getFullYear() === year;
      });
      
      const revenues = filteredSubs.reduce((sum, s) => sum + s.amountInCents, 0) +
        filteredSponsorships.reduce((sum, s) => sum + s.amount, 0);
      const expensesAmount = filteredExpenses.reduce((sum, e) => sum + e.amountInCents, 0);
      const balance = revenues - expensesAmount;
      
      return { revenues, expenses: expensesAmount, balance };
    };
    
    const data1 = await calculatePeriodData(period1.period, period1.year);
    const data2 = await calculatePeriodData(period2.period, period2.year);
    
    const revenueChange = data2.revenues - data1.revenues;
    const revenueChangePercent = data1.revenues > 0 
      ? (revenueChange / data1.revenues) * 100 
      : 0;
    
    const expenseChange = data2.expenses - data1.expenses;
    const expenseChangePercent = data1.expenses > 0 
      ? (expenseChange / data1.expenses) * 100 
      : 0;
    
    const balanceChange = data2.balance - data1.balance;
    const balanceChangePercent = data1.balance !== 0 
      ? (balanceChange / Math.abs(data1.balance)) * 100 
      : 0;
    
    return {
      success: true,
      data: {
        revenues: {
          period1: data1.revenues,
          period2: data2.revenues,
          change: revenueChange,
          changePercent: Math.round(revenueChangePercent * 100) / 100,
        },
        expenses: {
          period1: data1.expenses,
          period2: data2.expenses,
          change: expenseChange,
          changePercent: Math.round(expenseChangePercent * 100) / 100,
        },
        balance: {
          period1: data1.balance,
          period2: data2.balance,
          change: balanceChange,
          changePercent: Math.round(balanceChangePercent * 100) / 100,
        },
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la comparaison financière: ${errMsg(error)}`) };
  }
}
