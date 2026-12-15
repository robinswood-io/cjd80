// @rbw-module komuno:server/storage/repo-12
// @rbw-role Sous-module repository DatabaseStorage (lot 12/16).
// @rbw-bounds Découpé depuis server/storage.ts ; préserve les signatures IStorage.
// @rbw-memory project:komuno
import {
  DatabaseError,
  type FinancialBudget,
  type FinancialCategory,
  type FinancialExpense,
  NotFoundError,
  type Result,
  events,
  financialBudgets,
  financialCategories,
  financialExpenses,
  ideas,
  insertFinancialBudgetSchema,
  insertFinancialExpenseSchema,
  members,
  patrons,
  updateFinancialBudgetSchema,
  updateFinancialExpenseSchema,
} from "../../shared/schema";
import { errMsg } from "./storage-helpers";
import { z } from "zod";
import { db } from "../db";
import { sql } from "drizzle-orm";

export async function getAdminStats() : Promise<Result<{
  members: { total: number; active: number; proposed: number; recentActivity: number };
  patrons: { total: number; active: number; proposed: number };
  ideas: { total: number; pending: number; approved: number };
  events: { total: number; upcoming: number };
}>> {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Requêtes SQL consolidées avec COUNT FILTER (12 → 4 requêtes)
    
    // Membres - 1 seule requête avec COUNT FILTER
    const [membersStats] = await db.select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) FILTER (WHERE ${members.status} = 'active')::int`,
      proposed: sql<number>`count(*) FILTER (WHERE ${members.status} = 'proposed')::int`,
      recentActivity: sql<number>`count(*) FILTER (WHERE ${members.lastActivityAt} >= ${thirtyDaysAgo.toISOString()})::int`,
    }).from(members);

    // Mécènes - 1 seule requête avec COUNT FILTER
    const [patronsStats] = await db.select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) FILTER (WHERE ${patrons.status} = 'active')::int`,
      proposed: sql<number>`count(*) FILTER (WHERE ${patrons.status} = 'proposed')::int`,
    }).from(patrons);

    // Idées - 1 seule requête avec COUNT FILTER
    const [ideasStats] = await db.select({
      total: sql<number>`count(*)::int`,
      pending: sql<number>`count(*) FILTER (WHERE ${ideas.status} = 'pending')::int`,
      approved: sql<number>`count(*) FILTER (WHERE ${ideas.status} = 'approved')::int`,
    }).from(ideas);

    // Événements - 1 seule requête avec COUNT FILTER
    const [eventsStats] = await db.select({
      total: sql<number>`count(*)::int`,
      upcoming: sql<number>`count(*) FILTER (WHERE ${events.status} = 'published' AND ${events.date} >= ${now.toISOString()})::int`,
    }).from(events);

    return {
      success: true,
      data: {
        members: {
          total: membersStats?.total ?? 0,
          active: membersStats?.active ?? 0,
          proposed: membersStats?.proposed ?? 0,
          recentActivity: membersStats?.recentActivity ?? 0,
        },
        patrons: {
          total: patronsStats?.total ?? 0,
          active: patronsStats?.active ?? 0,
          proposed: patronsStats?.proposed ?? 0,
        },
        ideas: {
          total: ideasStats?.total ?? 0,
          pending: ideasStats?.pending ?? 0,
          approved: ideasStats?.approved ?? 0,
        },
        events: {
          total: eventsStats?.total ?? 0,
          upcoming: eventsStats?.upcoming ?? 0,
        },
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des statistiques admin: ${errMsg(error)}`) };
  }
}

export async function createBudget(budget: z.infer<typeof insertFinancialBudgetSchema>) : Promise<Result<FinancialBudget>> {
  try {
    const [newBudget] = await db.insert(financialBudgets).values({
      ...budget,
      updatedAt: new Date(),
    }).returning();
    if (!newBudget) {
      return { success: false, error: new DatabaseError("Erreur lors de la création du budget: ligne non retournée") };
    }
    return { success: true, data: newBudget };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création du budget: ${errMsg(error)}`) };
  }
}

export async function getBudgets(options?: { period?: string; year?: number; category?: string }) : Promise<Result<FinancialBudget[]>> {
  try {
    const allBudgets = await db.select().from(financialBudgets);
    
    let filtered = allBudgets;
    if (options?.period) {
      filtered = filtered.filter(b => b.period === options.period);
    }
    if (options?.year) {
      filtered = filtered.filter(b => b.year === options.year);
    }
    if (options?.category) {
      filtered = filtered.filter(b => b.category === options.category);
    }
    
    filtered.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    
    return { success: true, data: filtered };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des budgets: ${errMsg(error)}`) };
  }
}

export async function getBudgetById(id: string) : Promise<Result<FinancialBudget | null>> {
  try {
    const budgets = await db.select().from(financialBudgets);
    const budget = budgets.find(b => b.id === id);
    return { success: true, data: budget || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération du budget: ${errMsg(error)}`) };
  }
}

export async function updateBudget(id: string, data: z.infer<typeof updateFinancialBudgetSchema>) : Promise<Result<FinancialBudget>> {
  try {
    const budgets = await db.select().from(financialBudgets);
    const budget = budgets.find(b => b.id === id);
    
    if (!budget) {
      return { success: false, error: new NotFoundError("Budget non trouvé") };
    }
    
    const [updated] = await db.update(financialBudgets)
      .set({ ...data, updatedAt: new Date() })
      .where(sql`${financialBudgets.id} = ${id}`)
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError("Budget non trouvé") };
    }
    
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour du budget: ${errMsg(error)}`) };
  }
}

export async function deleteBudget(id: string) : Promise<Result<void>> {
  try {
    await db.delete(financialBudgets).where(sql`${financialBudgets.id} = ${id}`);
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression du budget: ${errMsg(error)}`) };
  }
}

export async function getBudgetStats(period?: string, year?: number) : Promise<Result<{
  totalBudgets: number;
  totalAmount: number;
  byCategory: { category: string; count: number; totalAmount: number }[];
  byPeriod: { period: string; count: number; totalAmount: number }[];
}>> {
  try {
    const allBudgets = await db.select().from(financialBudgets);
    
    let budgets = allBudgets;
    if (period) {
      budgets = budgets.filter(b => b.period === period);
    }
    if (year) {
      budgets = budgets.filter(b => b.year === year);
    }
    
    const totalBudgets = budgets.length;
    const totalAmount = budgets.reduce((sum, b) => sum + b.amountInCents, 0);
    
    const byCategoryMap = new Map<string, { count: number; totalAmount: number }>();
    const byPeriodMap = new Map<string, { count: number; totalAmount: number }>();
    
    for (const budget of budgets) {
      // Par catégorie
      const catKey = budget.category;
      const catData = byCategoryMap.get(catKey) || { count: 0, totalAmount: 0 };
      catData.count++;
      catData.totalAmount += budget.amountInCents;
      byCategoryMap.set(catKey, catData);
      
      // Par période
      const periodKey = `${budget.period}-${budget.year}`;
      const periodData = byPeriodMap.get(periodKey) || { count: 0, totalAmount: 0 };
      periodData.count++;
      periodData.totalAmount += budget.amountInCents;
      byPeriodMap.set(periodKey, periodData);
    }
    
    const byCategory = Array.from(byCategoryMap.entries()).map(([category, data]) => ({
      category,
      count: data.count,
      totalAmount: data.totalAmount,
    }));
    
    const byPeriod = Array.from(byPeriodMap.entries()).map(([periodKey, data]) => ({
      period: periodKey,
      count: data.count,
      totalAmount: data.totalAmount,
    }));
    
    return {
      success: true,
      data: {
        totalBudgets,
        totalAmount,
        byCategory,
        byPeriod,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des statistiques de budgets: ${errMsg(error)}`) };
  }
}

export async function createExpense(expense: z.infer<typeof insertFinancialExpenseSchema>) : Promise<Result<FinancialExpense>> {
  try {
    const [newExpense] = await db.insert(financialExpenses).values({
      ...expense,
      updatedAt: new Date(),
    }).returning();
    if (!newExpense) {
      return { success: false, error: new DatabaseError("Erreur lors de la création de la dépense: ligne non retournée") };
    }
    return { success: true, data: newExpense };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la création de la dépense: ${errMsg(error)}`) };
  }
}

export async function getExpenses(options?: { period?: string; year?: number; category?: string; budgetId?: string; startDate?: string; endDate?: string }) : Promise<Result<FinancialExpense[]>> {
  try {
    const allExpenses = await db.select().from(financialExpenses);
    
    let filtered = allExpenses;
    
    const startDateFilter = options?.startDate;
    if (startDateFilter) {
      filtered = filtered.filter(e => e.expenseDate >= startDateFilter);
    }
    const endDateFilter = options?.endDate;
    if (endDateFilter) {
      filtered = filtered.filter(e => e.expenseDate <= endDateFilter);
    }
    if (options?.category) {
      filtered = filtered.filter(e => e.category === options.category);
    }
    if (options?.budgetId) {
      filtered = filtered.filter(e => e.budgetId === options.budgetId);
    }
    
    // Filtrage par période et année si spécifié
    if (options?.period || options?.year) {
      filtered = filtered.filter(e => {
        const expenseDate = new Date(e.expenseDate);
        const expenseYear = expenseDate.getFullYear();
        
        if (options.year && expenseYear !== options.year) {
          return false;
        }
        
        if (options.period === 'month') {
          // Pour month, on peut filtrer par mois si nécessaire
          return true;
        } else if (options.period === 'quarter') {
          // Pour quarter, on peut filtrer par trimestre si nécessaire
          return true;
        }
        
        return true;
      });
    }
    
    filtered.sort((a, b) => {
      const dateA = new Date(a.expenseDate).getTime();
      const dateB = new Date(b.expenseDate).getTime();
      return dateB - dateA; // Plus récent en premier
    });
    
    return { success: true, data: filtered };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des dépenses: ${errMsg(error)}`) };
  }
}

export async function getExpenseById(id: string) : Promise<Result<FinancialExpense | null>> {
  try {
    const expenses = await db.select().from(financialExpenses);
    const expense = expenses.find(e => e.id === id);
    return { success: true, data: expense || null };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération de la dépense: ${errMsg(error)}`) };
  }
}

export async function updateExpense(id: string, data: z.infer<typeof updateFinancialExpenseSchema>) : Promise<Result<FinancialExpense>> {
  try {
    const expenses = await db.select().from(financialExpenses);
    const expense = expenses.find(e => e.id === id);
    
    if (!expense) {
      return { success: false, error: new NotFoundError("Dépense non trouvée") };
    }
    
    const [updated] = await db.update(financialExpenses)
      .set({ ...data, updatedAt: new Date() })
      .where(sql`${financialExpenses.id} = ${id}`)
      .returning();
    
    if (!updated) {
      return { success: false, error: new NotFoundError("Dépense non trouvée") };
    }
    
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la mise à jour de la dépense: ${errMsg(error)}`) };
  }
}

export async function deleteExpense(id: string) : Promise<Result<void>> {
  try {
    await db.delete(financialExpenses).where(sql`${financialExpenses.id} = ${id}`);
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la suppression de la dépense: ${errMsg(error)}`) };
  }
}

export async function getExpenseStats(_period?: string, year?: number) : Promise<Result<{
  totalExpenses: number;
  totalAmount: number;
  byCategory: { category: string; count: number; totalAmount: number }[];
  byPeriod: { period: string; count: number; totalAmount: number }[];
}>> {
  try {
    const allExpenses = await db.select().from(financialExpenses);
    
    let expenses = allExpenses;
    
    // Filtrage par période et année
    if (year) {
      expenses = expenses.filter(e => {
        const expenseDate = new Date(e.expenseDate);
        return expenseDate.getFullYear() === year;
      });
    }
    
    const totalExpenses = expenses.length;
    const totalAmount = expenses.reduce((sum, e) => sum + e.amountInCents, 0);
    
    const byCategoryMap = new Map<string, { count: number; totalAmount: number }>();
    const byPeriodMap = new Map<string, { count: number; totalAmount: number }>();
    
    for (const expense of expenses) {
      // Par catégorie
      const catKey = expense.category;
      const catData = byCategoryMap.get(catKey) || { count: 0, totalAmount: 0 };
      catData.count++;
      catData.totalAmount += expense.amountInCents;
      byCategoryMap.set(catKey, catData);
      
      // Par période (mois)
      const expenseDate = new Date(expense.expenseDate);
      const periodKey = `${expenseDate.getFullYear()}-${String(expenseDate.getMonth() + 1).padStart(2, '0')}`;
      const periodData = byPeriodMap.get(periodKey) || { count: 0, totalAmount: 0 };
      periodData.count++;
      periodData.totalAmount += expense.amountInCents;
      byPeriodMap.set(periodKey, periodData);
    }
    
    const byCategory = Array.from(byCategoryMap.entries()).map(([category, data]) => ({
      category,
      count: data.count,
      totalAmount: data.totalAmount,
    }));
    
    const byPeriod = Array.from(byPeriodMap.entries()).map(([periodKey, data]) => ({
      period: periodKey,
      count: data.count,
      totalAmount: data.totalAmount,
    }));
    
    return {
      success: true,
      data: {
        totalExpenses,
        totalAmount,
        byCategory,
        byPeriod,
      },
    };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors du calcul des statistiques de dépenses: ${errMsg(error)}`) };
  }
}

export async function getFinancialCategories(type?: string) : Promise<Result<FinancialCategory[]>> {
  try {
    const allCategories = await db.select().from(financialCategories);
    
    let filtered = allCategories;
    if (type) {
      filtered = filtered.filter(c => c.type === type);
    }
    
    filtered.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type.localeCompare(b.type);
      }
      return a.name.localeCompare(b.name);
    });
    
    return { success: true, data: filtered };
  } catch (error) {
    return { success: false, error: new DatabaseError(`Erreur lors de la récupération des catégories: ${errMsg(error)}`) };
  }
}
